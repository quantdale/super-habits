import { act, createElement, type FunctionComponent, type ReactNode } from 'react';
import { vi } from 'vitest';
import type { RebootDataContextValue } from '@/reboot/store/useRebootData';
import type { RebootSessionContextValue } from '@/reboot/store/useRebootSession';

/**
 * Mounts the live V2 store (`RebootDataProvider` + `RebootSessionProvider`) with
 * real React over the test's real SQLite database.
 *
 * The providers render no host elements, so React DOM only needs a container it
 * can attach listeners to; no DOM library is involved. The importing test file
 * mocks the surrounding app providers.
 */
export type RebootStoreHost = {
  data: () => RebootDataContextValue;
  session: () => RebootSessionContextValue;
  /** Runs an action and lets the state updates it caused settle. */
  run: <T>(action: () => T | Promise<T>) => Promise<T>;
  waitFor: (ready: () => boolean) => Promise<void>;
  /** Tells the store that the local day has changed, as the app does at midnight. */
  newDay: () => Promise<void>;
  unmount: () => Promise<void>;
};

/** The repo does not install `@types/react-dom`. */
export type ReactDomClient = {
  createRoot: (container: unknown) => { render: (node: ReactNode) => void; unmount: () => void };
};

export function fakeContainer() {
  const listeners = { addEventListener: () => {}, removeEventListener: () => {} };
  const ownerDocument = { nodeType: 9, activeElement: null, defaultView: null, ...listeners };
  return {
    nodeType: 1,
    nodeName: 'DIV',
    tagName: 'DIV',
    namespaceURI: 'http://www.w3.org/1999/xhtml',
    ownerDocument,
    textContent: '',
    ...listeners,
  };
}

export async function mountRebootStore({
  untilLoaded = true,
  use,
}: {
  untilLoaded?: boolean;
  /** Runs in every render of the store's child, so it may call hooks. */
  use?: (data: RebootDataContextValue) => void;
} = {}): Promise<RebootStoreHost> {
  vi.stubGlobal('window', { event: undefined, HTMLIFrameElement: class {} });
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  // Imported here, after `freshDatabase()` has reset the module registry.
  const { RebootDataProvider, useRebootData } = await import('@/reboot/store/useRebootData');
  const { RebootSessionProvider, useRebootSession } =
    await import('@/reboot/store/useRebootSession');

  const { DayRolloverContext } = await import('@/core/providers/dayRolloverContext');
  const { createRoot } = await vi.importActual<ReactDomClient>('react-dom/client');
  const seen: { data?: RebootDataContextValue; session?: RebootSessionContextValue } = {};
  function Probe() {
    const data = useRebootData();
    const session = useRebootSession();
    use?.(data);
    Object.assign(seen, { data, session });
    return null;
  }
  const root = createRoot(fakeContainer());
  const render = (day: number) =>
    act(async () => {
      root.render(
        createElement(
          DayRolloverContext.Provider,
          { value: day },
          createElement(
            RebootDataProvider as FunctionComponent,
            null,
            createElement(RebootSessionProvider as FunctionComponent, null, createElement(Probe)),
          ),
        ),
      );
    });
  let day = 0;
  await render(day);

  const host: RebootStoreHost = {
    data: () => seen.data!,
    session: () => seen.session!,
    run: async <T>(action: () => T | Promise<T>) => {
      let outcome: Promise<T>;
      // `act` drops pending updates when its callback throws, so a rejection waits outside.
      await act(async () => {
        outcome = Promise.resolve().then(action);
        await outcome.catch(() => undefined);
      });
      return outcome!;
    },
    waitFor: async (ready) => {
      for (let i = 0; i < 200 && !ready(); i += 1) {
        await act(async () => {
          await new Promise((resolve) => setTimeout(resolve, 5));
        });
      }
      if (!ready()) throw new Error('The store did not reach the expected state.');
    },
    newDay: async () => {
      day += 1;
      await render(day);
    },
    unmount: async () => {
      await act(async () => root.unmount());
      vi.unstubAllGlobals();
    },
  };
  if (untilLoaded) await host.waitFor(() => !host.data().loading);
  return host;
}
