import { describe, expect, test, vi } from "vitest";
import type { JSX } from "@solidjs/web";
import scenariosModule from "./app.showcases.actions.scenarios";

const { deleteCases, renameCases, retiredCases } = scenariosModule;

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

describe("renaming a showcase", () => {
  test.each(renameCases)(
    "$title",
    async ({ scenario }: { readonly scenario: () => Promise<void> }) => {
      expect.hasAssertions();

      await scenario();
    },
  );
});

describe("deleting a showcase", () => {
  test.each(deleteCases)(
    "$title",
    async ({ scenario }: { readonly scenario: () => Promise<void> }) => {
      expect.hasAssertions();

      await scenario();
    },
  );
});

describe("retired routes", () => {
  test.each(retiredCases)(
    "$title",
    async ({ scenario }: { readonly scenario: () => Promise<void> }) => {
      expect.hasAssertions();

      await scenario();
    },
  );
});
