import { describe, expect, test, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import type { JSX } from "react";
import apiModule from "../src/lib/api";
import presentationSupport from "./app.showcase-presentation.support";
import routesModule from "../src/lib/routes";
import runWithSetupModule from "./support/run-with-setup";

var {
    FRONT_ONLY_NODE_ID,
    NOTE_FRONT_ONLY,
    categoryNode,
    currentSearch,
    noteNode,
    openWithNote,
    renderAt,
    setupTest,
  } = presentationSupport,
  { SHOWCASE_ROUTES } = routesModule,
  { getShowcaseTree } = apiModule;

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
  test("a tap opens the showcase-wide image preview at the front", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const card = await openWithNote();

      fireEvent.click(card);

      await waitFor(() => {
        expect(currentSearch()).toContain("preview=400%3Afront");
      });

      // The popover names the note; the side lives in the Front | Back toggle.
      expect(
        screen.getByRole("heading", { name: "1 leu, 1917" }),
      ).toBeInTheDocument();
      // The showcase is not a collection, so the popover names the note's own.
      expect(
        screen
          .getByRole("dialog", { name: "1 leu, 1917" })
          .querySelector(".image-popover-collection-name"),
      ).toHaveTextContent("Default");
      expect(screen.getByRole("button", { name: "Front" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    });
  });

  test("a reload with ?preview= opens the popover", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(`${SHOWCASE_ROUTES.showcase(1)}?preview=400%3Afront`);

      await expect(
        screen.findByRole("heading", { name: "1 leu, 1917" }),
      ).resolves.toBeInTheDocument();
      expect(currentSearch()).toBe("?preview=400%3Afront");
    });
  });

  test("the side toggle switches faces inside the note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const card = await openWithNote();
      fireEvent.click(card);

      await screen.findByRole("heading", { name: "1 leu, 1917" });

      fireEvent.click(screen.getByRole("button", { name: "Back" }));

      await waitFor(() => {
        expect(currentSearch()).toBe("?preview=400%3Aback");
      });

      expect(screen.getByRole("button", { name: "Back" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    });
  });

  test("a note without a back offers no back side", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getShowcaseTree).mockResolvedValue({
        nodes: [
          categoryNode({
            children: [noteNode(FRONT_ONLY_NODE_ID, NOTE_FRONT_ONLY)],
            id: 12,
            name: "Solo",
          }),
        ],
        showcase_id: 1,
      });
      renderAt(SHOWCASE_ROUTES.showcase(1));

      fireEvent.click(
        await screen.findByRole("button", { name: "1920 · 5 lei" }),
      );
      await screen.findByRole("heading", { name: "5 lei, 1920" });

      const back = screen.getByRole("button", { name: "Back" });

      expect(back).toHaveAttribute("aria-disabled", "true");
      expect(back).toHaveAttribute("aria-pressed", "false");

      fireEvent.click(back);

      // The side is inert, so the address stays on the front.
      await waitFor(() => {
        expect(currentSearch()).toBe("?preview=420%3Afront");
      });
    });
  });
});
