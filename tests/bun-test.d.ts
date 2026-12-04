// A small typing for the parts of Bun's test runner these tests use. It avoids installing Bun's global
// types, which clash with the fetch typing used by the app.
declare module 'bun:test' {
  interface Matchers {
    not: Matchers
    toBe(expected: unknown): void
    toEqual(expected: unknown): void
    toBeNull(): void
    toHaveLength(expected: number): void
    toContain(expected: unknown): void
    toBeCloseTo(expected: number, digits?: number): void
    toBeLessThan(expected: number): void
    toBeGreaterThan(expected: number): void
    toBeGreaterThanOrEqual(expected: number): void
  }
  export function describe(name: string, run: () => void): void
  export function test(name: string, run: () => void | Promise<void>): void
  export function expect(actual: unknown): Matchers
}
