import { act, fireEvent, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type { JSX } from "react";
import cardSupport from "./app.showcase-presentation.card.support";
import presentationSupport from "./app.showcase-presentation.support";
import runWithSetupModule from "./support/run-with-setup";
import userEvent from "@testing-library/user-event";

var {
    expectBlurReturnsFront,
    expectCardBack,
    expectCardFront,
    flipCardWithPointer,
    focusAndExpectFrontOnly,
    hoverAndAssertFlipControl,
  } = cardSupport,
  { openWithNote, setupTest } = presentationSupport;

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
  test("hovering reveals the flip control but keeps the front", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const card = await openWithNote();

      expect(card.querySelector(".showcase-card-flip")).toBeNull();

      await userEvent.hover(card);

      expect(card.querySelector(".showcase-card-flip")).not.toBeNull();
      expect(within(card).getByRole("img")).toHaveAttribute(
        "src",
        "/api/images/notes/100/front.jpg?v=rev-100",
      );

      await userEvent.unhover(card);

      expect(within(card).getByRole("img")).toHaveAttribute(
        "src",
        "/api/images/notes/100/front.jpg?v=rev-100",
      );
    });
  });

  test("clicking the flip control shows the back until focus leaves", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const card = await openWithNote();

      await hoverAndAssertFlipControl(card);

      expectCardBack(card);

      // Moving the pointer out returns to the front as well.
      await userEvent.unhover(card);

      expectCardFront(card);

      await flipCardWithPointer(card);

      expect(card).toHaveAttribute("aria-pressed", "true");

      act(() => {
        card.blur();
      });

      expectCardFront(card);
    });
  });

  test("focusing never flips; shift/ctrl + arrows flip and blur returns", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const card = await openWithNote();

      focusAndExpectFrontOnly(card);

      fireEvent.keyDown(card, { key: "ArrowRight", shiftKey: true });

      expectCardBack(card);

      // The chord flips instead of moving card focus to a neighbour.
      expect(card).toHaveFocus();

      fireEvent.keyDown(card, { ctrlKey: true, key: "ArrowLeft" });

      expect(card).toHaveAttribute("aria-pressed", "false");

      expectBlurReturnsFront(card);
    });
  });
});
