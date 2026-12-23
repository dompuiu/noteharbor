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

const { api } = vi.hoisted(() => {
  const returnValue = {
    api: {
      getShowcaseTree: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/api", () => ({ default: api }));

describe("useShowcaseNoteEditor", () => {
  test("opens only real notes and reports dirty state", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { result } = setup();

      act(() => {
        result.current.editor.openNoteEditor();
      });

      expect(result.current.location.hash).toBe("");

      act(() => {
        result.current.editor.openNoteEditor(
          makeNote({ id: 30 }),
          SHOWCASE_NODE_ID,
        );
      });

      expect(result.current.location.hash).toBe("#edit/30");

      act(() => {
        result.current.editor.handleNoteEditorDirtyChange(true);
      });
      act(() => {
        result.current.editor.closeNoteEditor();
      });

      expect(result.current.location.hash).toBe("");
    });
  });

  test("asks before discarding dirty edits and respects confirmOpen", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      await expectDirtyGuardConfirms();
      expectOpenConfirmBlocks();
    });
  });

  test("saves return and refreshes the tree, reporting failures", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
    });
  });
});
