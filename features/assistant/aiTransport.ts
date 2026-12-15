import { normalizeProviderBaseUrl, type AiProviderProfile } from './aiProfiles';

/**
 * Lightweight, bounded OpenAI-compatible HTTP transport (M4).
 *
 * - Uses native `fetch` + `AbortController` (zero provider SDK zoo).
 * - Hard bounds: timeout 20s, max 4 turns/request, max 6 tool calls/turn,
 *   max 1 retry on transient 5xx/network BEFORE any mutation, max 12 context
 *   messages, max 8,192 bytes of context.
 * - Never logs or echoes API keys in error messages.
 * - Supports standard OpenAI `tools` AND safe structured-intent JSON fallback
 *   when a modest open-weight endpoint lacks function-calling support.
 */

export const AI_TIMEOUT_MS = 20_000;
export const AI_MAX_TURNS = 4;
export const AI_MAX_TOOL_CALLS = 6;
export const AI_MAX_RETRIES = 1;
export const AI_MAX_CONTEXT_MESSAGES = 12;
export const AI_MAX_CONTEXT_BYTES = 8_192;
export const AI_MAX_RESPONSE_BYTES = 2 * 1024 * 1024;

export type AiTransportErrorKind =
  | 'config'
  | 'auth'
  | 'rate_limit'
  | 'cors_or_network'
  | 'timeout'
  | 'cancelled'
  | 'capability_mismatch'
  | 'server'
  | 'invalid_response';

export type AiTransportError = {
  ok: false;
  kind: AiTransportErrorKind;
  status?: number;
  message: string;
};

export type OpenAiChatMessage =
  | { role: 'system' | 'user'; content: string }
  | {
      role: 'assistant';
      content: string | null;
      tool_calls?: OpenAiToolCall[];
    }
  | {
      role: 'tool';
      tool_call_id: string;
      name: string;
      content: string;
    };

export type OpenAiToolCall = {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string;
  };
};

export type OpenAiToolDefinition = {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
};

export type ChatCompletionResult =
  | {
      ok: true;
      content: string;
      toolCalls: OpenAiToolCall[];
      usedStructuredFallback: boolean;
      finishReason: string | null;
    }
  | AiTransportError;

export type FetchImpl = typeof fetch;

function scrubSecret(text: string, apiKey: string): string {
  const trimmed = apiKey.trim();
  if (!trimmed || trimmed.length < 4) return text;
  return text.split(trimmed).join('[redacted]');
}

function classifyHttpError(status: number, rawBody: string, apiKey: string): AiTransportError {
  const safeBody = scrubSecret(rawBody, apiKey).slice(0, 260);
  const lower = safeBody.toLowerCase();
  if (status === 401 || status === 403) {
    return {
      ok: false,
      kind: 'auth',
      status,
      message: 'Authentication failed (HTTP ' + status + '). Check your API key and permissions.',
    };
  }
  if (status === 429) {
    return {
      ok: false,
      kind: 'rate_limit',
      status,
      message: 'Rate limit reached (HTTP 429). Wait a moment and try again.',
    };
  }
  if (
    status === 400 ||
    status === 404 ||
    status === 422 ||
    lower.includes('tool') ||
    lower.includes('function') ||
    lower.includes('model')
  ) {
    if (
      lower.includes('tool') ||
      lower.includes('function') ||
      lower.includes('not supported') ||
      lower.includes('does not support') ||
      status === 404
    ) {
      return {
        ok: false,
        kind: 'capability_mismatch',
        status,
        message:
          status === 404
            ? 'Endpoint or model not found (HTTP 404). Verify the base URL and model ID.'
            : 'This model/endpoint rejected the requested capability (HTTP ' +
              status +
              '). Check model compatibility or try a model that supports tools.',
      };
    }
    return {
      ok: false,
      kind: 'invalid_response',
      status,
      message: 'Provider rejected the request (HTTP ' + status + ').',
    };
  }
  if (status >= 500) {
    return {
      ok: false,
      kind: 'server',
      status,
      message: 'Provider server error (HTTP ' + status + '). Please try again shortly.',
    };
  }
  return {
    ok: false,
    kind: 'invalid_response',
    status,
    message: 'Unexpected HTTP ' + status + ' from provider.',
  };
}

async function fetchTextWithTimeout(
  url: string,
  init: RequestInit,
  options: {
    timeoutMs?: number;
    signal?: AbortSignal;
    fetchImpl?: FetchImpl;
    apiKey: string;
  },
): Promise<{ ok: true; status: number; responseOk: boolean; text: string } | AiTransportError> {
  const timeoutMs = options.timeoutMs ?? AI_TIMEOUT_MS;
  const fetchFn = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  let timedOut = false;
  let externallyAborted = false;

  const onExternalAbort = () => {
    externallyAborted = true;
    controller.abort();
  };
  if (options.signal) {
    if (options.signal.aborted) {
      return { ok: false, kind: 'cancelled', message: 'Request cancelled.' };
    }
    options.signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  let onInternalAbort: (() => void) | null = null;
  const abortPromise = new Promise<never>((_resolve, reject) => {
    const createAbortError = () => {
      const abortErr = new Error('Request cancelled.');
      abortErr.name = 'AbortError';
      return abortErr;
    };
    if (controller.signal.aborted) {
      reject(createAbortError());
      return;
    }
    onInternalAbort = () => {
      reject(createAbortError());
    };
    controller.signal.addEventListener('abort', onInternalAbort, { once: true });
  });
  abortPromise.catch(() => undefined);

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const fetchPromise = fetchFn(url, {
      ...init,
      signal: controller.signal,
    });
    fetchPromise.catch(() => undefined);
    const response = await Promise.race([fetchPromise, abortPromise]);

    const contentLengthHeader = response.headers?.get?.('content-length');
    const declaredBytes = contentLengthHeader ? Number(contentLengthHeader) : NaN;
    if (Number.isFinite(declaredBytes) && declaredBytes > AI_MAX_RESPONSE_BYTES) {
      controller.abort();
      return {
        ok: false,
        kind: 'invalid_response',
        status: response.status,
        message: 'Provider response exceeded the maximum allowed size.',
      };
    }

    const readBoundedText = async (): Promise<string> => {
      const reader = response.body?.getReader?.();
      if (!reader) {
        const raw = await response.text();
        if (raw.length > AI_MAX_RESPONSE_BYTES) {
          throw new Error('RESPONSE_TOO_LARGE');
        }
        return raw;
      }
      const chunks: Uint8Array[] = [];
      let total = 0;
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            total += value.byteLength;
            if (total > AI_MAX_RESPONSE_BYTES) {
              void reader.cancel().catch(() => undefined);
              throw new Error('RESPONSE_TOO_LARGE');
            }
            chunks.push(value);
          }
        }
      } finally {
        reader.releaseLock();
      }
      const merged = new Uint8Array(total);
      let offset = 0;
      for (const chunk of chunks) {
        merged.set(chunk, offset);
        offset += chunk.byteLength;
      }
      return new TextDecoder('utf-8').decode(merged);
    };

    const textPromise = readBoundedText();
    textPromise.catch(() => undefined);
    let text = '';
    try {
      text = await Promise.race([textPromise, abortPromise]);
    } catch (readErr) {
      if (readErr instanceof Error && readErr.message === 'RESPONSE_TOO_LARGE') {
        return {
          ok: false,
          kind: 'invalid_response',
          status: response.status,
          message: 'Provider response exceeded the maximum allowed size.',
        };
      }
      if (timedOut || externallyAborted || options.signal?.aborted || controller.signal.aborted) {
        throw readErr;
      }
      if (response.ok) {
        throw readErr;
      }
      text = '';
    }

    return {
      ok: true,
      status: response.status,
      responseOk: response.ok,
      text,
    };
  } catch (err) {
    if (timedOut) {
      return {
        ok: false,
        kind: 'timeout',
        message: `Provider request timed out after ${Math.round(timeoutMs / 1000)}s.`,
      };
    }
    if (
      externallyAborted ||
      options.signal?.aborted ||
      (err instanceof Error && err.name === 'AbortError')
    ) {
      return { ok: false, kind: 'cancelled', message: 'Request cancelled.' };
    }
    const rawMsg =
      err instanceof Error ? scrubSecret(err.message, options.apiKey) : 'Network error';
    return {
      ok: false,
      kind: 'cors_or_network',
      message:
        'Could not reach the provider from this browser (network or CORS blocked). Use an HTTPS OpenAI-compatible endpoint that allows browser CORS requests. (' +
        rawMsg.slice(0, 120) +
        ')',
    };
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', onExternalAbort);
    if (onInternalAbort) {
      controller.signal.removeEventListener('abort', onInternalAbort);
    }
  }
}

export async function fetchAvailableModels(
  profile: Pick<AiProviderProfile, 'baseUrl'>,
  apiKey: string,
  options?: {
    signal?: AbortSignal;
    timeoutMs?: number;
    fetchImpl?: FetchImpl;
    allowLoopbackForTest?: boolean;
  },
): Promise<{ ok: true; models: string[] } | AiTransportError> {
  const urlCheck = normalizeProviderBaseUrl(profile.baseUrl, {
    allowLoopbackForTest: options?.allowLoopbackForTest,
  });
  if (!urlCheck.ok) {
    return { ok: false, kind: 'config', message: urlCheck.error };
  }
  if (!apiKey.trim()) {
    return { ok: false, kind: 'auth', message: 'Enter an API key first.' };
  }

  const fetched = await fetchTextWithTimeout(
    `${urlCheck.url}/models`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey.trim()}`,
        Accept: 'application/json',
      },
    },
    {
      timeoutMs: options?.timeoutMs,
      signal: options?.signal,
      fetchImpl: options?.fetchImpl,
      apiKey,
    },
  );
  if (!fetched.ok) return fetched;

  if (!fetched.responseOk) {
    return classifyHttpError(fetched.status, fetched.text, apiKey);
  }
  try {
    const parsed = JSON.parse(fetched.text) as { data?: { id?: unknown }[] };
    if (!Array.isArray(parsed.data)) {
      return {
        ok: false,
        kind: 'invalid_response',
        message: 'Provider /models response did not contain a model list.',
      };
    }
    const models = parsed.data
      .map((item) => (typeof item?.id === 'string' ? item.id.trim() : ''))
      .filter((id) => id.length > 0)
      .sort((a, b) => a.localeCompare(b));
    return { ok: true, models };
  } catch {
    return {
      ok: false,
      kind: 'invalid_response',
      message: 'Provider returned invalid JSON from /models.',
    };
  }
}

export async function testProviderConnection(
  profile: Pick<AiProviderProfile, 'baseUrl' | 'modelId' | 'supportsTools'>,
  apiKey: string,
  options?: {
    signal?: AbortSignal;
    timeoutMs?: number;
    fetchImpl?: FetchImpl;
    allowLoopbackForTest?: boolean;
  },
): Promise<
  | {
      ok: true;
      latencyMs: number;
      supportsTools: boolean;
      replyPreview: string;
    }
  | AiTransportError
> {
  const started = Date.now();
  const result = await requestChatCompletion({
    profile,
    apiKey,
    messages: [
      { role: 'system', content: 'Reply with OK.' },
      { role: 'user', content: 'Connection check.' },
    ],
    tools: [],
    allowRetry: false,
    signal: options?.signal,
    timeoutMs: options?.timeoutMs,
    fetchImpl: options?.fetchImpl,
    allowLoopbackForTest: options?.allowLoopbackForTest,
  });
  if (!result.ok) return result;
  return {
    ok: true,
    latencyMs: Math.max(1, Date.now() - started),
    supportsTools: !result.usedStructuredFallback && profile.supportsTools,
    replyPreview: result.content.slice(0, 80) || 'OK',
  };
}

/**
 * Parses a bounded structured-intent JSON object returned by a model when
 * OpenAI tool calling is unavailable:
 *   `{ "reply": "...", "tool_calls": [{ "name": "...", "arguments": { ... } }] }`
 */
export function parseStructuredIntentFallback(
  rawText: string,
): { content: string; toolCalls: OpenAiToolCall[] } | null {
  const trimmed = rawText.trim();
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  if (!candidate.startsWith('{') || !candidate.endsWith('}')) return null;
  try {
    const parsed = JSON.parse(candidate) as Record<string, unknown>;
    const reply = typeof parsed.reply === 'string' ? parsed.reply : '';
    const callsRaw: unknown[] = Array.isArray(parsed.tool_calls)
      ? (parsed.tool_calls as unknown[])
      : [];
    const toolCalls: OpenAiToolCall[] = [];
    for (let i = 0; i < Math.min(callsRaw.length, AI_MAX_TOOL_CALLS); i += 1) {
      const item = callsRaw[i];
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const obj = item as Record<string, unknown>;
      if (typeof obj.name !== 'string' || !obj.name.trim()) continue;
      const argsStr =
        typeof obj.arguments === 'string' ? obj.arguments : JSON.stringify(obj.arguments ?? {});
      toolCalls.push({
        id: `fallback_call_${i + 1}`,
        type: 'function',
        function: {
          name: obj.name.trim(),
          arguments: argsStr,
        },
      });
    }
    if (!reply && toolCalls.length === 0) return null;
    return { content: reply, toolCalls };
  } catch {
    return null;
  }
}

export function formatToolsForStructuredFallback(tools: readonly OpenAiToolDefinition[]): string {
  const definitions = tools.map((tool) => ({
    name: tool.function.name,
    description: tool.function.description,
    parameters: tool.function.parameters,
  }));
  return (
    'Your endpoint does not support native tools. Reply ONLY with a JSON object: ' +
    '{"reply":"short text","tool_calls":[{"name":"<tool_name>","arguments":{...}}]}. ' +
    'Use only these allowlisted tools and follow their exact parameter schemas: ' +
    JSON.stringify(definitions)
  );
}

function serializeMessagesForTextFallback(
  messages: OpenAiChatMessage[],
): { role: 'system' | 'user' | 'assistant'; content: string }[] {
  const result: { role: 'system' | 'user' | 'assistant'; content: string }[] = [];
  for (const msg of messages) {
    if (msg.role === 'tool') {
      const toolName = msg.name ?? 'tool';
      const callId = msg.tool_call_id ? ` (${msg.tool_call_id})` : '';
      const entryText = `Tool result for ${toolName}${callId}:\n${msg.content ?? ''}`;
      const prev = result[result.length - 1];
      if (prev && prev.role === 'user' && prev.content.startsWith('Tool result for ')) {
        prev.content = `${prev.content}\n\n${entryText}`;
      } else {
        result.push({ role: 'user', content: entryText });
      }
      continue;
    }
    if (msg.role === 'assistant' && msg.tool_calls && msg.tool_calls.length > 0) {
      const serializedCalls = msg.tool_calls.map((tc) => {
        let parsedArgs: unknown = tc.function.arguments;
        try {
          parsedArgs = JSON.parse(tc.function.arguments);
        } catch {
          // Keep raw string when arguments are not valid JSON.
        }
        return { name: tc.function.name, arguments: parsedArgs };
      });
      result.push({
        role: 'assistant',
        content: JSON.stringify({
          reply: msg.content ?? '',
          tool_calls: serializedCalls,
        }),
      });
      continue;
    }
    result.push({
      role: msg.role,
      content: msg.content ?? '',
    });
  }
  return result;
}

function buildFallbackMessages(
  messages: OpenAiChatMessage[],
  tools: readonly OpenAiToolDefinition[],
): { role: 'system' | 'user' | 'assistant'; content: string }[] {
  const serialized = serializeMessagesForTextFallback(messages);
  if (tools.length === 0) return serialized;
  const fallbackContent = formatToolsForStructuredFallback(tools);
  if (serialized[0]?.role === 'system') {
    const mergedFirst = {
      role: 'system' as const,
      content: serialized[0].content
        ? `${serialized[0].content}\n\n${fallbackContent}`
        : fallbackContent,
    };
    return [mergedFirst, ...serialized.slice(1)];
  }
  return [{ role: 'system' as const, content: fallbackContent }, ...serialized];
}

export async function requestChatCompletion(input: {
  profile: Pick<AiProviderProfile, 'baseUrl' | 'modelId' | 'supportsTools'>;
  apiKey: string;
  messages: OpenAiChatMessage[];
  tools: OpenAiToolDefinition[];
  allowRetry?: boolean;
  signal?: AbortSignal;
  timeoutMs?: number;
  fetchImpl?: FetchImpl;
  allowLoopbackForTest?: boolean;
}): Promise<ChatCompletionResult> {
  const urlCheck = normalizeProviderBaseUrl(input.profile.baseUrl, {
    allowLoopbackForTest: input.allowLoopbackForTest,
  });
  if (!urlCheck.ok) {
    return { ok: false, kind: 'config', message: urlCheck.error };
  }
  if (!input.apiKey.trim()) {
    return { ok: false, kind: 'auth', message: 'API key is missing for the active profile.' };
  }
  if (!input.profile.modelId.trim()) {
    return { ok: false, kind: 'config', message: 'Model ID is missing for the active profile.' };
  }

  const sendOnce = async (useTools: boolean): Promise<ChatCompletionResult> => {
    const bodyPayload: Record<string, unknown> = {
      model: input.profile.modelId.trim(),
      messages: useTools ? input.messages : buildFallbackMessages(input.messages, input.tools),
      temperature: 0.2,
      max_tokens: 900,
    };
    if (useTools && input.tools.length > 0) {
      bodyPayload.tools = input.tools;
      bodyPayload.tool_choice = 'auto';
    }

    const fetched = await fetchTextWithTimeout(
      `${urlCheck.url}/chat/completions`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${input.apiKey.trim()}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(bodyPayload),
      },
      {
        timeoutMs: input.timeoutMs,
        signal: input.signal,
        fetchImpl: input.fetchImpl,
        apiKey: input.apiKey,
      },
    );
    if (!fetched.ok) return fetched;

    if (!fetched.responseOk) {
      return classifyHttpError(fetched.status, fetched.text, input.apiKey);
    }
    try {
      const parsed: unknown = JSON.parse(fetched.text);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return {
          ok: false,
          kind: 'invalid_response',
          message: 'Provider returned a malformed completion response.',
        };
      }
      const choices = (parsed as { choices?: unknown }).choices;
      if (!Array.isArray(choices) || choices.length === 0) {
        return {
          ok: false,
          kind: 'invalid_response',
          message: 'Provider returned an empty completion response.',
        };
      }
      const firstChoice: unknown = choices[0];
      if (!firstChoice || typeof firstChoice !== 'object' || Array.isArray(firstChoice)) {
        return {
          ok: false,
          kind: 'invalid_response',
          message: 'Provider returned a malformed completion choice.',
        };
      }
      const choiceObj = firstChoice as { finish_reason?: unknown; message?: unknown };
      if (
        !choiceObj.message ||
        typeof choiceObj.message !== 'object' ||
        Array.isArray(choiceObj.message)
      ) {
        return {
          ok: false,
          kind: 'invalid_response',
          message: 'Provider returned an empty completion response.',
        };
      }
      const messageObj = choiceObj.message as { content?: unknown; tool_calls?: unknown };
      const content = typeof messageObj.content === 'string' ? messageObj.content : '';
      const rawCalls: OpenAiToolCall[] = [];
      if (messageObj.tool_calls !== undefined && messageObj.tool_calls !== null) {
        if (!Array.isArray(messageObj.tool_calls)) {
          return {
            ok: false,
            kind: 'invalid_response',
            message: 'Provider returned malformed tool_calls in /chat/completions.',
          };
        }
        for (const rawCall of messageObj.tool_calls) {
          if (!rawCall || typeof rawCall !== 'object' || Array.isArray(rawCall)) {
            return {
              ok: false,
              kind: 'invalid_response',
              message: 'Provider returned a malformed tool call in /chat/completions.',
            };
          }
          const callObj = rawCall as { id?: unknown; type?: unknown; function?: unknown };
          const fnObj =
            callObj.function &&
            typeof callObj.function === 'object' &&
            !Array.isArray(callObj.function)
              ? (callObj.function as { name?: unknown; arguments?: unknown })
              : null;
          if (
            typeof callObj.id !== 'string' ||
            !callObj.id.trim() ||
            (callObj.type !== undefined && callObj.type !== 'function') ||
            !fnObj ||
            typeof fnObj.name !== 'string' ||
            !fnObj.name.trim() ||
            typeof fnObj.arguments !== 'string'
          ) {
            return {
              ok: false,
              kind: 'invalid_response',
              message: 'Provider returned a malformed tool call in /chat/completions.',
            };
          }
          if (rawCalls.length < AI_MAX_TOOL_CALLS) {
            rawCalls.push({
              id: callObj.id.trim(),
              type: 'function',
              function: {
                name: fnObj.name.trim(),
                arguments: fnObj.arguments,
              },
            });
          }
        }
      }
      const finishReason =
        typeof choiceObj.finish_reason === 'string' ? choiceObj.finish_reason : null;
      if (!useTools && rawCalls.length === 0 && input.tools.length > 0) {
        const fallback = parseStructuredIntentFallback(content);
        if (fallback) {
          return {
            ok: true,
            content: fallback.content,
            toolCalls: fallback.toolCalls,
            usedStructuredFallback: true,
            finishReason,
          };
        }
      }
      return {
        ok: true,
        content,
        toolCalls: rawCalls,
        usedStructuredFallback: !useTools,
        finishReason,
      };
    } catch {
      return {
        ok: false,
        kind: 'invalid_response',
        message: 'Provider returned malformed JSON from /chat/completions.',
      };
    }
  };

  const maxAttempts = input.allowRetry === false ? 1 : 1 + AI_MAX_RETRIES;
  let lastResult: ChatCompletionResult = {
    ok: false,
    kind: 'invalid_response',
    message: 'Request did not run.',
  };

  const wantTools = input.profile.supportsTools && input.tools.length > 0;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    lastResult = await sendOnce(wantTools);
    if (lastResult.ok) return lastResult;
    // Automatic bounded fallback to structured-intent JSON when tools are unsupported.
    if (wantTools && lastResult.kind === 'capability_mismatch') {
      const fallbackResult = await sendOnce(false);
      if (fallbackResult.ok) return fallbackResult;
      return {
        ok: false,
        kind: 'capability_mismatch',
        status: lastResult.status,
        message:
          'This model does not support OpenAI tool calling and did not return valid structured JSON. Choose a tool-capable model in Settings -> Assistant.',
      };
    }
    const retryable = lastResult.kind === 'server' || lastResult.kind === 'cors_or_network';
    if (!retryable || attempt + 1 >= maxAttempts) {
      return lastResult;
    }
  }
  return lastResult;
}
