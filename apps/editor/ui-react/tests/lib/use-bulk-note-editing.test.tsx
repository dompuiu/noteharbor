import { describe, expect, test, vi } from "vitest";
import { act } from "@testing-library/react";
import runWithSetupModule from "../support/run-with-setup";
import useBulkNoteEditingSupport from "./use-bulk-note-editing.support";

var {
    expectMoveDialogRejectsBlockedOpening,
    expectMoveRequestSlicesSelectedIds,
    openTagsPanelWithVocabulary,
    setup,
    setupTest,
  } = useBulkNoteEditingSupport,
  expectTagsPanelToggle = function expectTagsPanelToggle(
    result: PanelResult,
  ): void {
    act(() => {
      result.current.toggleTagsPanel();
    });

    expect(result.current.tagsOpen).toBe(true);

    act(() => {
      result.current.toggleTagsPanel();
    });

    expect(result.current.tagsOpen).toBe(false);
  },
  expectOwnershipPanelToggle = function expectOwnershipPanelToggle(
    result: PanelResult,
  ): void {
    act(() => {
      result.current.toggleOwnershipPanel();
    });

    expect(result.current.ownershipOpen).toBe(true);

    act(() => {
      result.current.toggleOwnershipPanel();
    });

    expect(result.current.ownershipOpen).toBe(false);
  },
  openOwnershipAndExpectTagsClosed = function openOwnershipAndExpectTagsClosed(
    result: PanelResult,
  ): void {
    act(() => {
      result.current.openOwnershipPanel();
    });

    expect(result.current.tagsOpen).toBe(false);
    expect(result.current.ownershipOpen).toBe(true);
  },
  updateSelectionAndExpectTagsClosed =
    function updateSelectionAndExpectTagsClosed(
      options: { readonly selectedIds: readonly number[] },
      result: PanelResult,
    ): void {
      Reflect.set(options, "selectedIds", [1]);
      act(() => {
        result.current.openTagsPanel();
      });
      act(() => {
        result.current.closeOwnershipPanel();
      });

      expect(result.current.tagsOpen).toBe(false);
    },
  registerMoveDialogTest = function registerMoveDialogTest(): void {
    test("guards move dialog opening and slices the selection in table order", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        expectMoveDialogRejectsBlockedOpening();
        expectMoveRequestSlicesSelectedIds();
      });
    });
  },
  registerPanelToggleTest = function registerPanelToggleTest(): void {
    test("toggles tag and ownership panels closed", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        const { result } = setup();

        expectTagsPanelToggle(result);
        expectOwnershipPanelToggle(result);
      });
    });
  },
  registerVocabularyPanelTest = function registerVocabularyPanelTest(): void {
    test("loads tag vocabulary and clears panel state when selection changes", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { options, result } = await openTagsPanelWithVocabulary();

        openOwnershipAndExpectTagsClosed(result);
        updateSelectionAndExpectTagsClosed(options, result);
      });
    });
  };

interface PanelResult {
  readonly current: {
    readonly closeOwnershipPanel: () => void;
    readonly openOwnershipPanel: () => void;
    readonly openTagsPanel: () => void;
    readonly ownershipOpen: boolean;
    readonly tagsOpen: boolean;
    readonly toggleOwnershipPanel: () => void;
    readonly toggleTagsPanel: () => void;
  };
}

const { api } = vi.hoisted(() => {
  const returnValue = {
    api: {
      getTags: vi.fn(),
      updateNotesOwned: vi.fn(),
      updateNotesTags: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/api", () => ({ default: api }));

describe("useBulkNoteEditing panels and move dialog", () => {
  registerMoveDialogTest();
  registerPanelToggleTest();
  registerVocabularyPanelTest();
});
