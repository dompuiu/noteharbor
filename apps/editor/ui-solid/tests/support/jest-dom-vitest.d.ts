// Jest-dom ships a Vitest augmentation for a one-parameter Assertion.
// Vitest 5 uses two parameters, so a DOM matcher returns the asserted value.
// That makes `.resolves` look synchronous to typescript/await-thenable.
// The setup file imports the matchers module directly instead of the augmentation.
// This declaration gives every matcher the assertion result type.
import "vitest";
import type { TestingLibraryMatchers } from "@testing-library/jest-dom/matchers";

declare module "vitest" {
  // eslint-disable-next-line eslint/id-length -- Vitest's Assertion parameter names.
  interface Assertion<R = void, T = unknown> extends TestingLibraryMatchers<
    unknown,
    R
  > {
    readonly toBeInTheDocument: () => R;
  }
}
