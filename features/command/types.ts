export const COMMAND_EXPERIMENT_ENABLED = true;

/** Ask and Auto remain hidden in ordinary builds until owner-approved rollout. */
export const AI_ASK_EXPERIMENT_ENABLED = process.env.EXPO_PUBLIC_AI_ASK_INTERNAL_ROLLOUT === 'true';

export type DraftStatus = 'ready' | 'needs_input' | 'unsupported';
export type DraftParserKind = 'mock_rules' | 'model_proxy' | 'model_proxy_fallback';
export type DraftKind =
  | 'create_todo'
  | 'complete_todo'
  | 'create_habit'
  | 'log_habit'
  | 'log_calorie_entry'
  | 'log_workout_routine'
  | 'start_focus_session'
  | 'create_project'
  | 'update_goal_progress'
  | 'add_todo_to_daily_plan';
export type ParsePath = 'mock' | 'remote' | 'remote_with_fallback' | 'preflight';
export type ParseLatencyBucket = 'fast' | 'noticeable' | 'frustrating';
export type ParseUnsupportedReasonCode = 'unsupported';
export type ParseUnavailableReasonCode =
  | 'rollout_disabled'
  | 'remote_not_configured'
  | 'auth_session_unavailable'
  | 'request_timed_out'
  | 'request_failed'
  | 'http_error'
  | 'malformed_json'
  | 'response_validation_failed';
export type ParseReasonCode = ParseUnsupportedReasonCode | ParseUnavailableReasonCode;

export type DraftWarning = {
  code:
    | 'todo_time_not_supported'
    | 'unsupported_recurrence'
    | 'ambiguous_date'
    | 'defaulted_field'
    | 'partial_parse'
    | 'ambiguous_entity'
    | 'missing_nutrition'
    | 'active_timer_conflict'
    | 'already_satisfied'
    | 'off_day'
    | 'percent_clamped';
  message: string;
};

export type DraftMissingField = {
  field: string;
  message: string;
};

export type DraftBase<K extends DraftKind = DraftKind> = {
  kind: K;
  rawText: string;
  parserKind: DraftParserKind;
  parserVersion: string;
  confidence: number | null;
  status: DraftStatus;
  warnings: DraftWarning[];
  missingFields: DraftMissingField[];
  /** Local-only review token. Remote parsers never provide or control it. */
  executionToken?: string;
  /**
   * Local-only review provenance: the local day this draft was reviewed on
   * (`toDateKey(now)` at review time). Remote parsers never provide or control
   * it. Implicit-date commands take "today" from it, and the executor refuses
   * to commit a review whose day has ended (see `staleDayMissingField` in
   * command.review.ts) instead of silently writing to a day nobody saw.
   */
  reviewedOnDateKey?: string;
};

export type DraftCreateTodo = DraftBase & {
  kind: 'create_todo';
  fields: {
    title: string | null;
    notes: string | null;
    dueDate: string | null;
    priority: 'urgent' | 'normal' | 'low';
    recurrence: null;
  };
};

export type DraftCreateHabit = DraftBase & {
  kind: 'create_habit';
  fields: {
    name: string | null;
    targetPerDay: number;
    category: 'anytime' | 'morning' | 'afternoon' | 'evening';
    icon: string | null;
    color: string | null;
  };
};

export type DraftCompleteTodo = DraftBase<'complete_todo'> & {
  kind: 'complete_todo';
  fields: {
    todoTitle: string | null;
  };
};

export type DraftLogHabit = DraftBase<'log_habit'> & {
  kind: 'log_habit';
  fields: {
    habitName: string | null;
    dateKey: string | null;
  };
};

export type DraftLogCalorieEntry = DraftBase<'log_calorie_entry'> & {
  kind: 'log_calorie_entry';
  fields: {
    foodName: string | null;
    calories: number | null;
    protein: number | null;
    carbs: number | null;
    fats: number | null;
    fiber: number | null;
    mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack' | null;
    consumedOn: string | null;
  };
};

export type DraftLogWorkoutRoutine = DraftBase<'log_workout_routine'> & {
  kind: 'log_workout_routine';
  fields: {
    routineName: string | null;
    completedOn: string | null;
  };
};

export type DraftStartFocusSession = DraftBase<'start_focus_session'> & {
  kind: 'start_focus_session';
  fields: {
    durationMinutes: number | null;
  };
};

export type DraftCreateProject = DraftBase<'create_project'> & {
  kind: 'create_project';
  fields: {
    name: string | null;
    color: string | null;
    targetDate: string | null;
  };
};

export type DraftUpdateGoalProgress = DraftBase<'update_goal_progress'> & {
  kind: 'update_goal_progress';
  fields: {
    goalTitle: string | null;
    percent: number | null;
  };
};

export type DraftAddTodoToDailyPlan = DraftBase<'add_todo_to_daily_plan'> & {
  kind: 'add_todo_to_daily_plan';
  fields: {
    todoTitle: string | null;
    dateKey: string | null;
  };
};

export type DraftAiAction =
  | DraftCreateTodo
  | DraftCompleteTodo
  | DraftCreateHabit
  | DraftLogHabit
  | DraftLogCalorieEntry
  | DraftLogWorkoutRoutine
  | DraftStartFocusSession
  | DraftCreateProject
  | DraftUpdateGoalProgress
  | DraftAddTodoToDailyPlan;

export type ParseCommandInput = {
  rawText: string;
  now: Date;
  locale: string;
  timeZone: string;
  todayDateKey: string;
  tomorrowDateKey: string;
};

export type ParseCommandResult =
  | { outcome: 'draft'; draft: DraftAiAction }
  | {
      outcome: 'unsupported';
      rawText: string;
      reason: string;
      reasonCode?: ParseUnsupportedReasonCode;
    }
  | {
      outcome: 'unavailable';
      rawText: string;
      message: string;
      reasonCode: ParseUnavailableReasonCode;
    };

export interface AiCommandParser {
  parse(input: ParseCommandInput): Promise<ParseCommandResult>;
}

export type CommandParseObservation = {
  effectivePath: ParsePath;
  outcome: ParseCommandResult['outcome'];
  draftStatus: DraftStatus | null;
  warningCodes: DraftWarning['code'][];
  missingFieldNames: string[];
  latencyMs: number;
  latencyBucket: ParseLatencyBucket;
  reasonCode: ParseReasonCode | null;
};

export type CommandParseExecution = {
  result: ParseCommandResult;
  observation: CommandParseObservation;
};

export type CommandExecutionResult =
  | {
      outcome: 'success';
      kind: DraftAiAction['kind'];
      entityId: string | null;
      message: string;
    }
  | {
      outcome: 'duplicate' | 'conflict';
      message: string;
    }
  | {
      outcome: 'validation_error';
      message: string;
    }
  | {
      outcome: 'error';
      message: string;
    };
