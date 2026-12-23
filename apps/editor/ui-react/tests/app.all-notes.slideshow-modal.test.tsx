import { describe, expect, test, vi } from "vitest";
import fixturesModule from "./app.all-notes.fixtures";
import renderSupportModule from "./app.all-notes.render";
import runWithSetupModule from "./support/run-with-setup";
import { screen } from "@testing-library/react";
import slideshowSupportModule from "./app.all-notes.slideshow-support";

vi.mock("../src/lib/api", () => {
  const returnValue = {
    default: {
      deleteCategory: vi.fn(),
      getAllNotes: vi.fn(),
      getCollections: vi.fn(),
      getHealth: vi.fn(),
      getNote: vi.fn(),
      getNotes: vi.fn(),
      getShowcases: vi.fn(),
    },
  };
  return returnValue;
});

// The All notes table is virtualized now, so the app test needs the same
// Windowing stand-in the Table screen's tests use; the real virtualizer sees
// No layout in `jsdom` and would render no rows.
vi.mock("../src/lib/use-virtualizer", async () => {
  const {
    default: { makeWindowedVirtualizer },
  } = await import("./support/windowed-virtualizer");

  return { default: makeWindowedVirtualizer({ rowHeight: 45 }) };
});

vi.mock("../src/components/note-edit-form", async () => {
  const { default: componentMocks } =
    await import("./app.all-notes.component-mocks");
  return componentMocks.noteEditForm;
});

const { setupTest } = fixturesModule,
  { renderReadyWithUser } = renderSupportModule,
  { assertSlideshowDialogModal } = slideshowSupportModule;

describe("all notes slideshow modal", () => {
  test("is a named dialog that focuses itself and makes the table inert", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await renderReadyWithUser("Fr. 2300");

      await user.click(screen.getByText("1 Leu"));

      await assertSlideshowDialogModal(user);
    });
  });
});
