declare module 'node:test' {
  export type TestFn = () => void | Promise<void>;
  export function describe(name: string, fn: TestFn): void;
  export function it(name: string, fn: TestFn): void;
  export function test(name: string, fn: TestFn): void;
  export function beforeEach(fn: TestFn): void;
  export function afterEach(fn: TestFn): void;
}

declare module 'node:assert/strict' {
  type ErrorMatcher = RegExp | (new (...args: never[]) => Error) | ((err: unknown) => boolean);

  interface StrictAssert {
    ok(value: unknown, message?: string): asserts value;
    equal<T>(actual: unknown, expected: T, message?: string): asserts actual is T;
    notEqual(actual: unknown, expected: unknown, message?: string): void;
    deepEqual<T>(actual: unknown, expected: T, message?: string): asserts actual is T;
    notDeepEqual(actual: unknown, expected: unknown, message?: string): void;
    match(value: string, regExp: RegExp, message?: string): void;
    throws(fn: () => unknown, error?: ErrorMatcher, message?: string): void;
    doesNotThrow(fn: () => unknown, message?: string): void;
    rejects(
      asyncFn: (() => Promise<unknown>) | Promise<unknown>,
      error?: ErrorMatcher,
      message?: string,
    ): Promise<void>;
    doesNotReject(
      asyncFn: (() => Promise<unknown>) | Promise<unknown>,
      message?: string,
    ): Promise<void>;
    fail(message?: string): never;
  }

  const assert: StrictAssert;
  export default assert;
}
