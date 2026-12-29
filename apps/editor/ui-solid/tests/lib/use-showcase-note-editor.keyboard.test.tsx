/* oxlint-disable eslint/sort-imports -- The use-showcase-note-editor keyboard test suite mirrors the React scenarios and shares their fixtures and assertions. */
import act from "../support/solid-act";
import { waitFor } from "../support/solid-testing-library";
import { describe, expect, test, vi } from "vitest";
import editorSupport from "./use-showcase-note-editor.support";
import runWithSetupModule from "../support/run-with-setup";

var {
    expectCardFocusedAfterEditorClose,
    expectEscapeBlursField,
    setup,
    setupTest,
  } = editorSupport,
  makeConfirmMock = function makeConfirmMock(): () => Promise<boolean> {
    return vi.fn(async () => {
      await Promise.resolve();
      return true;
    });
  },
  exerciseDirtyEscapeConfirm =
    async function exerciseDirtyEscapeConfirm(): Promise<void> {
      const confirm = makeConfirmMock(),
        { result } = setup({
          hash: "#edit/30",
          overrides: { confirm },
        });

      expectEscapeBlursField(result.current.editor.noteEditorOverlayRef);

      act(() => {
        result.current.editor.handleNoteEditorDirtyChange(true);
      });
      await act(async () => {
        dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
        await Promise.resolve();
      });

      expect(confirm).toHaveBeenCalled();
      expect(result.current.location.hash).toBe("");
    },
  exerciseEscapeWhileConfirmOpen =
    function exerciseEscapeWhileConfirmOpen(): void {
      const confirm = makeConfirmMock();
      setup({
        hash: "#edit/30",
        overrides: { confirm, confirmOpen: true },
      });

      act(() => {
        dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      });

      expect(confirm).not.toHaveBeenCalled();
    },
  registerFocusReturnTest = function registerFocusReturnTest(): void {
    test("returns focus to the card when the editor closes", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        const frame = vi
          .spyOn(globalThis, "requestAnimationFrame")
          .mockImplementation((callback) => {
            callback(0);
            return 1;
          });

        expectCardFocusedAfterEditorClose();

        frame.mockRestore();
      });
    });
  },
  registerDirtyEscapeTest = function registerDirtyEscapeTest(): void {
    test("handles Escape by blurring a field, then asking to close", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, exerciseDirtyEscapeConfirm);
    });
  },
  registerConfirmOpenEscapeTest =
    function registerConfirmOpenEscapeTest(): void {
      test("ignores Escape while confirm is open", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, () => {
          exerciseEscapeWhileConfirmOpen();
        });
      });
    },
  registerStaleHashTest = function registerStaleHashTest(): void {
    test("clears a stale edit hash after loading", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { result } = setup({
          hash: "#edit/999",
          nodes: [],
        });

        await waitFor(() => {
          expect(result.current.location.hash).toBe("");
        });
      });
    });
  };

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
  registerFocusReturnTest();
  registerDirtyEscapeTest();
  registerConfirmOpenEscapeTest();
  registerStaleHashTest();
});
