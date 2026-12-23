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
} = useBulkNoteEditingSupport;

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
  test("guards move dialog opening and slices the selection in table order", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      expectMoveDialogRejectsBlockedOpening();
      expectMoveRequestSlicesSelectedIds();
    });
  });

  test("toggles tag and ownership panels closed", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { result } = setup();

      act(() => {
        result.current.toggleTagsPanel();
      });

      expect(result.current.tagsOpen).toBe(true);

      act(() => {
        result.current.toggleTagsPanel();
      });

      expect(result.current.tagsOpen).toBe(false);

      act(() => {
        result.current.toggleOwnershipPanel();
      });

      expect(result.current.ownershipOpen).toBe(true);

      act(() => {
        result.current.toggleOwnershipPanel();
      });

      expect(result.current.ownershipOpen).toBe(false);
    });
  });

  test("loads tag vocabulary and clears panel state when selection changes", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { options, result } = await openTagsPanelWithVocabulary();

      act(() => {
        result.current.openOwnershipPanel();
      });

      expect(result.current.tagsOpen).toBe(false);
      expect(result.current.ownershipOpen).toBe(true);

      Reflect.set(options, "selectedIds", [1]);
      act(() => {
        result.current.openTagsPanel();
      });
      act(() => {
        result.current.closeOwnershipPanel();
      });

      expect(result.current.tagsOpen).toBe(false);
    });
  });
});
