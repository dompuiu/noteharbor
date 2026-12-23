import { describe, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import type { JSX } from "react";
import apiModule from "../src/lib/api";
import presentationSupport from "./app.showcase-presentation.support";
import routesModule from "../src/lib/routes";
import runWithSetupModule from "./support/run-with-setup";
import userEvent from "@testing-library/user-event";

var { currentHash, openWithNote, renderAt, setupTest } = presentationSupport,
  { SHOWCASE_ROUTES } = routesModule,
  { getShowcases } = apiModule;

// The read-only presentation tests drive the real shell (sidebar + routes) with
// The web API mocked. The other screens are stubbed so the assertions land on
// The browse canvas, not on their unrelated data loads.
vi.mock("../src/lib/api", () => {
  const returnValue = {
    default: {
      createCatalogEntry: vi.fn(),
      createCategory: vi.fn(),
      createCollection: vi.fn(),
      createShowcase: vi.fn(),
      createShowcaseNode: vi.fn(),
      deleteCategory: vi.fn(),
      deleteCollection: vi.fn(),
      deleteNode: vi.fn(),
      deleteShowcase: vi.fn(),
      getCategories: vi.fn(),
      getCollections: vi.fn(),
      getHealth: vi.fn(),
      getShowcaseTree: vi.fn(),
      getShowcases: vi.fn(),
      renameCategory: vi.fn(),
      renameCollection: vi.fn(),
      renameShowcase: vi.fn(),
      reorderCollections: vi.fn(),
      reorderNodes: vi.fn(),
      reorderShowcases: vi.fn(),
      updateCatalogEntry: vi.fn(),
      updateNode: vi.fn(),
    },
  };
  return returnValue;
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
  (): {
    default: ({
      noteId,
      selectedCollectionId,
      onCancel,
      onSaveSuccess,
    }: {
      readonly noteId?: number;
      readonly selectedCollectionId?: number;
      readonly onCancel?: () => void;
      readonly onSaveSuccess?: (...arguments_: readonly unknown[]) => void;
    }) => JSX.Element;
  } => {
    const returnValue = {
      default: ({
        noteId,
        selectedCollectionId,
        onCancel,
        onSaveSuccess,
      }: {
        readonly noteId?: number;
        readonly selectedCollectionId?: number;
        readonly onCancel?: () => void;
        readonly onSaveSuccess?: (...arguments_: readonly unknown[]) => void;
      }): JSX.Element => {
        const returnValue = (
          <div data-collection-id={selectedCollectionId} data-note-id={noteId}>
            Note editor screen
            <button type="button" onClick={onCancel}>
              Close
            </button>
            <button
              type="button"
              onClick={() => onSaveSuccess?.({ intent: "return", note: {} })}
            >
              Save and return
            </button>
          </div>
        );
        return returnValue;
      },
    };
    return returnValue;
  },
);

describe("the note card in view mode", () => {
  test("a card is focusable and reports its label and pressed state", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const card = await openWithNote();

      expect(card.tagName).toBe("BUTTON");
      expect(card).toHaveAttribute("aria-label", "1917 · 1 leu");
      expect(card).toHaveAttribute("aria-pressed", "false");
    });
  });

  test("the item menu edits the note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      await openWithNote();

      await userEvent.click(
        screen.getByRole("button", { name: "Actions for 1 leu 1917" }),
      );
      const menu = screen.getByRole("menu", {
        name: "Actions for 1 leu 1917",
      });
      await userEvent.click(
        within(menu).getByRole("menuitem", { name: "Edit note…" }),
      );

      await expect(
        screen.findByText("Note editor screen"),
      ).resolves.toBeInTheDocument();
      expect(screen.getByText("Note editor screen")).toHaveAttribute(
        "data-note-id",
        "100",
      );
      expect(screen.getByText("Note editor screen")).toHaveAttribute(
        "data-collection-id",
        "1",
      );
      expect(currentHash()).toBe("#edit/100");
    });
  });

  test("a reload lands back in the note editor, and closing clears it", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(`${SHOWCASE_ROUTES.showcase(1)}#edit/100`);

      await expect(
        screen.findByText("Note editor screen"),
      ).resolves.toHaveAttribute("data-note-id", "100");
      expect(currentHash()).toBe("#edit/100");

      await userEvent.click(screen.getByRole("button", { name: "Close" }));

      await waitFor(() => {
        expect(currentHash()).toBe("");
      });

      expect(screen.queryByText("Note editor screen")).not.toBeInTheDocument();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "1917 · 1 leu" }),
        ).toHaveFocus();
      });
    });
  });

  test("saving and returning clears the #edit hash", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(`${SHOWCASE_ROUTES.showcase(1)}#edit/100`);
      await screen.findByText("Note editor screen");

      await userEvent.click(
        screen.getByRole("button", { name: "Save and return" }),
      );

      await waitFor(() => {
        expect(currentHash()).toBe("");
      });

      expect(screen.queryByText("Note editor screen")).not.toBeInTheDocument();
    });
  });

  test("saving the note refreshes the showcase row behind the rail count", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(`${SHOWCASE_ROUTES.showcase(1)}#edit/100`);
      await screen.findByText("Note editor screen");

      const loadsBefore = vi.mocked(getShowcases).mock.calls.length;
      await userEvent.click(
        screen.getByRole("button", { name: "Save and return" }),
      );

      await waitFor(() => {
        expect(vi.mocked(getShowcases).mock.calls.length).toBeGreaterThan(
          loadsBefore,
        );
      });
    });
  });
});
