import { describe, expect, test, vi } from "vitest";
import scenariosModule from "./app.showcase-groupings.cover.scenarios";

const { groupingCoverActionCases, groupingCoverCases } = scenariosModule;

vi.mock("../src/lib/api", async () => {
  const { default: apiMock } = await import("./app.showcase-groupings.api");
  return { default: apiMock };
});

vi.mock("../src/components/notes-table", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-groupings.component-mocks");
  return componentMocks.notesTable;
});

vi.mock("../src/components/collection-screen", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-groupings.component-mocks");
  return componentMocks.collectionScreen;
});

vi.mock("../src/components/import-screen", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-groupings.component-mocks");
  return componentMocks.importScreen;
});

vi.mock("../src/components/note-edit-form", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-groupings.component-mocks");
  return componentMocks.noteEditForm;
});

describe("grouping cover", () => {
  test.each(groupingCoverCases)(
    "$title",
    async ({ scenario }: { readonly scenario: () => Promise<void> }) => {
      expect.hasAssertions();

      await scenario();
    },
  );
});

describe("setting a grouping cover from the canvas", () => {
  test.each(groupingCoverActionCases)(
    "$title",
    async ({ scenario }: { readonly scenario: () => Promise<void> }) => {
      expect.hasAssertions();

      await scenario();
    },
  );
});
