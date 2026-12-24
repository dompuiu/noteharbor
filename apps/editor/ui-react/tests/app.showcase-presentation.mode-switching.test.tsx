import { describe, expect, test, vi } from "vitest";
import scenariosModule from "./app.showcase-presentation.mode-switching.scenarios";

const { enterCases, switchCases } = scenariosModule;

vi.mock("../src/lib/api", async () => {
  const { default: apiMock } = await import("./app.showcase-pages.api");
  return { default: apiMock };
});

vi.mock("../src/components/notes-table", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-presentation.component-mocks");
  return componentMocks.notesTable;
});

vi.mock("../src/components/collection-screen", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-presentation.component-mocks");
  return componentMocks.collectionScreen;
});

vi.mock("../src/components/import-screen", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-presentation.component-mocks");
  return componentMocks.importScreen;
});

vi.mock("../src/components/note-edit-form", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-presentation.component-mocks");
  return componentMocks.noteEditForm;
});

describe("view/edit mode switching", () => {
  test.each(switchCases)(
    "$title",
    async ({ scenario }: { readonly scenario: () => Promise<void> }) => {
      expect.hasAssertions();

      await scenario();
    },
  );
});

describe("entering a node", () => {
  test.each(enterCases)(
    "$title",
    async ({ scenario }: { readonly scenario: () => Promise<void> }) => {
      expect.hasAssertions();

      await scenario();
    },
  );
});
