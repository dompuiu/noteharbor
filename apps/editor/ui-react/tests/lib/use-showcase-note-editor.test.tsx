import { describe, expect, test, vi } from "vitest";
import type DomainTypes from "../../src/types/domain";
import { act } from "@testing-library/react";
import editorSupport from "./use-showcase-note-editor.support";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";

var {
    SHOWCASE_NODE_ID,
    callHandleNoteSaved,
    expectDirtyGuardConfirms,
    expectOpenConfirmBlocks,
    setup,
    setupTest,
  } = editorSupport,
  { makeNote } = fixturesModule;

interface NoteEditorView {
  readonly current: {
    readonly editor: {
      readonly closeNoteEditor: () => void;
      readonly handleNoteEditorDirtyChange: (isDirty: boolean) => void;
      readonly openNoteEditor: (
        note?: DomainTypes.Note,
        nodeId?: number,
      ) => void;
    };
    readonly location: { readonly hash: string };
  };
}

const { api } = vi.hoisted(() => {
    const returnValue = {
      api: {
        getShowcaseTree: vi.fn(),
      },
    };
    return returnValue;
  }),
  expectEmptyOpenKeepsHash = function expectEmptyOpenKeepsHash(
    view: NoteEditorView,
  ): void {
    act(() => {
      view.current.editor.openNoteEditor();
    });

    expect(view.current.location.hash).toBe("");
  },
  expectNoteOpenSetsHash = function expectNoteOpenSetsHash(
    view: NoteEditorView,
  ): void {
    act(() => {
      view.current.editor.openNoteEditor(
        makeNote({ id: 30 }),
        SHOWCASE_NODE_ID,
      );
    });

    expect(view.current.location.hash).toBe("#edit/30");
  },
  expectDirtyCloseClearsHash = function expectDirtyCloseClearsHash(
    view: NoteEditorView,
  ): void {
    act(() => {
      view.current.editor.handleNoteEditorDirtyChange(true);
    });
    act(() => {
      view.current.editor.closeNoteEditor();
    });

    expect(view.current.location.hash).toBe("");
  },
  exerciseNoteEditorOpen = function exerciseNoteEditorOpen(
    view: NoteEditorView,
  ): void {
    expectEmptyOpenKeepsHash(view);
    expectNoteOpenSetsHash(view);
    expectDirtyCloseClearsHash(view);
  },
  exerciseSavedTreeRefresh =
    async function exerciseSavedTreeRefresh(): Promise<void> {
      const { result, options, toastShow } = setup(),
        saved: DomainTypes.Note = makeNote({ id: 30 });

      await callHandleNoteSaved(result, saved, "stay");

      expect(toastShow).not.toHaveBeenCalled();
      expect(options.onTreeLoaded).toHaveBeenCalledWith([]);
      expect(options.refreshShowcases).toHaveBeenCalled();

      api.getShowcaseTree.mockRejectedValueOnce(new Error("refresh failed"));
      await callHandleNoteSaved(result, saved, "return");

      expect(toastShow).toHaveBeenCalledWith("Note saved", "success");
      expect(options.reportActionError).toHaveBeenCalledWith(
        expect.any(Error),
        "Could not refresh the showcase.",
      );
    },
  registerNoteEditorOpenTest = function registerNoteEditorOpenTest(): void {
    test("opens only real notes and reports dirty state", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        const { result } = setup();

        exerciseNoteEditorOpen(result);
      });
    });
  },
  registerDirtyGuardTest = function registerDirtyGuardTest(): void {
    test("asks before discarding dirty edits and respects confirmOpen", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await expectDirtyGuardConfirms();
        expectOpenConfirmBlocks();
      });
    });
  },
  registerSavedRefreshTest = function registerSavedRefreshTest(): void {
    test("saves return and refreshes the tree, reporting failures", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseSavedTreeRefresh);
    });
  };

vi.mock("../../src/lib/api", () => ({ default: api }));

describe("useShowcaseNoteEditor", () => {
  registerNoteEditorOpenTest();
  registerDirtyGuardTest();
  registerSavedRefreshTest();
});
