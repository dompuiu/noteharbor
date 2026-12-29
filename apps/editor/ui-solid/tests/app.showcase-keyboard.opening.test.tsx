import { describe, expect, test, vi } from "vitest";
import type { JSX } from "@solidjs/web";
import scenariosModule from "./app.showcase-keyboard.opening.scenarios";

// The keyboard tests drive the real shell (sidebar + routes) with the web API
// Mocked. A showcase is one editable view now, so the shortcuts only move focus,
// Open cards, and open the same merged Add dialog a click would.
vi.mock("../src/lib/api", async () => {
  const { default: apiMock } = await import("./app.showcase-pages.api");
  return { default: apiMock };
});

vi.mock("../src/components/notes-table", (): { default: () => JSX.Element } => {
  const returnValue = {
    default: (): JSX.Element => <div>Banknotes screen</div>,
  };
  return returnValue;
});

vi.mock(
  "../src/components/collection-screen",
  (): { default: () => JSX.Element } => {
    const returnValue = {
      default: (): JSX.Element => <div>Collection screen</div>,
    };
    return returnValue;
  },
);

vi.mock(
  "../src/components/import-screen",
  (): { default: () => JSX.Element } => {
    const returnValue = {
      default: (): JSX.Element => <div>Import and export screen</div>,
    };
    return returnValue;
  },
);

vi.mock(
  "../src/components/note-edit-form",
  (): { default: () => JSX.Element } => {
    const returnValue = {
      default: (): JSX.Element => <div>Note editor screen</div>,
    };
    return returnValue;
  },
);

const { escapeCases, headerFocusCases, openingCases } = scenariosModule,
  registerCases = function registerCases(
    cases: readonly {
      readonly scenario: () => Promise<void>;
      readonly title: string;
    }[],
  ): void {
    test.each(cases)(
      "$title",
      async ({ scenario }: { readonly scenario: () => Promise<void> }) => {
        expect.hasAssertions();

        await scenario();
      },
    );
  };

describe("opening the focused card", () => {
  registerCases(openingCases);
});

describe("escape and focus restoration", () => {
  registerCases(escapeCases);
});

describe("header focus", () => {
  registerCases(headerFocusCases);
});
