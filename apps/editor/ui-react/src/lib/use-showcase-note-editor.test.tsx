import { MemoryRouter, useLocation } from "react-router-dom";
import type { Note, ShowcaseNode } from "../types/domain";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { ReactNode } from "react";
import fixturesModule from "../test/fixtures";

let { makeNote, makeShowcaseNode } = fixturesModule;

const { api, SHOWCASE_NODE_ID } = vi.hoisted(() => ({
  SHOWCASE_NODE_ID: 5,
  api: {
    getShowcaseTree: vi.fn(),
  },
}));

vi.mock("./api", () => ({ default: api }));

import useShowcaseNoteEditor from "./use-showcase-note-editor";

{
  const setup = function setup({
      hash = "",
      nodes = [
        makeShowcaseNode({
          id: 5,
          node_type: "note",
          note: makeNote({ collection_id: 1, id: 30 }),
          note_id: 30,
        }),
      ],
      overrides = {},
    }: {
      hash?: string;
      nodes?: ShowcaseNode[];
      overrides?: Record<string, unknown>;
    } = {}) {
      const section = document.createElement("section");
      {
        const toastShow = vi.fn();
        {
          const options = {
            confirm: vi.fn(async () => true),
            confirmOpen: false,
            loadError: "",
            loading: false,
            nodes,
            onTreeLoaded: vi.fn(),
            refreshShowcases: vi.fn(async () => {}),
            reportActionError: vi.fn(),
            sectionRef: { current: section },
            showcaseId: 1,
            toastHost: { current: { show: toastShow } },
            ...overrides,
          };
          {
            const wrapper = ({ children }: { children: ReactNode }) => (
              <MemoryRouter initialEntries={[`/showcases/1${hash}`]}>
                {children}
              </MemoryRouter>
            );
            {
              const { result, unmount } = renderHook(
                () => ({
                  editor: useShowcaseNoteEditor(options as never),
                  location: useLocation(),
                }),
                { wrapper },
              );
              return { options, result, section, toastShow, unmount };
            }
          }
        }
      }
    },
    expectDirtyGuardConfirms =
      async function expectDirtyGuardConfirms(): Promise<void> {
        const confirm = vi.fn(async () => true),
          { result } = setup({ overrides: { confirm } }),
          action = vi.fn();

        act(() => result.current.editor.guardNoteEditorExit(action));

        expect(action).toHaveBeenCalledTimes(1);

        await act(async () => {
          result.current.editor.handleNoteEditorDirtyChange(true);
        });
        action.mockClear();
        await act(async () => {
          result.current.editor.guardNoteEditorExit(action);
          await Promise.resolve();
        });

        expect(confirm).toHaveBeenCalled();
        expect(action).toHaveBeenCalledTimes(1);
      },
    expectOpenConfirmBlocks = function expectOpenConfirmBlocks(): void {
      const blocked = setup({
          overrides: { confirm: vi.fn(), confirmOpen: true },
        }),
        blockedAction = vi.fn();

      act(() =>
        blocked.result.current.editor.guardNoteEditorExit(blockedAction),
      );

      expect(blockedAction).not.toHaveBeenCalled();
      expect(blocked.options.confirm).not.toHaveBeenCalled();
    },
    callHandleNoteSaved = async function callHandleNoteSaved(
      result: ReturnType<typeof setup>["result"],
      saved: Note,
      destination: string,
    ): Promise<void> {
      await act(async () => {
        await result.current.editor.handleNoteSaved(
          saved,
          undefined,
          undefined,
          destination,
        );
      });
    },
    expectCardFocusedAfterEditorClose =
      function expectCardFocusedAfterEditorClose(): void {
        const card = document.createElement("div"),
          first = setup();
        card.className = "showcase-card";
        card.tabIndex = 0;
        first.section.append(card);
        document.body.append(first.section);
        act(() =>
          first.result.current.editor.openNoteEditor(
            makeNote({ id: 30 }),
            SHOWCASE_NODE_ID,
          ),
        );
        act(() => first.result.current.editor.closeNoteEditor());

        expect(card).toHaveFocus();

        first.section.remove();
      },
    expectEscapeBlursField = function expectEscapeBlursField(
      result: ReturnType<typeof setup>["result"],
    ): void {
      const overlay = document.createElement("div"),
        input = document.createElement("input");
      overlay.append(input);
      document.body.append(overlay);
      result.current.editor.noteEditorOverlayRef.current = overlay;
      input.focus();

      act(() => {
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      });

      expect(input).not.toHaveFocus();
    };

  beforeEach(() => {
    vi.clearAllMocks();
    api.getShowcaseTree.mockResolvedValue({ nodes: [], showcase_id: 1 });
  });

  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  describe("useShowcaseNoteEditor", () => {
    test("opens only real notes and reports dirty state", () => {
      expect.hasAssertions();

      const { result } = setup();

      act(() => result.current.editor.openNoteEditor(undefined));

      expect(result.current.location.hash).toBe("");

      act(() =>
        result.current.editor.openNoteEditor(
          makeNote({ id: 30 }),
          SHOWCASE_NODE_ID,
        ),
      );

      expect(result.current.location.hash).toBe("#edit/30");

      act(() => result.current.editor.handleNoteEditorDirtyChange(true));
      act(() => result.current.editor.closeNoteEditor());

      expect(result.current.location.hash).toBe("");
    });

    test("asks before discarding dirty edits and respects confirmOpen", async () => {
      expect.hasAssertions();

      await expectDirtyGuardConfirms();
      expectOpenConfirmBlocks();
    });

    test("saves return and refreshes the tree, reporting failures", async () => {
      expect.hasAssertions();

      const { result, options, toastShow } = setup(),
        saved: Note = makeNote({ id: 30 });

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

    test("returns focus to the card when the editor closes", async () => {
      expect.hasAssertions();

      const frame = vi
        .spyOn(window, "requestAnimationFrame")
        .mockImplementation((callback) => {
          callback(0);
          return 1;
        });

      expectCardFocusedAfterEditorClose();

      frame.mockRestore();
    });

    test("handles Escape by blurring a field, then asking to close", async () => {
      expect.hasAssertions();

      const confirm = vi.fn(async () => true),
        { result } = setup({
          hash: "#edit/30",
          overrides: { confirm },
        });

      expectEscapeBlursField(result);

      act(() => {
        result.current.editor.handleNoteEditorDirtyChange(true);
      });
      await act(async () => {
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
        await Promise.resolve();
      });

      expect(confirm).toHaveBeenCalled();
      expect(result.current.location.hash).toBe("");
    });

    test("ignores Escape while confirm is open", () => {
      expect.hasAssertions();

      const confirm = vi.fn(async () => true);
      setup({
        hash: "#edit/30",
        overrides: { confirm, confirmOpen: true },
      });

      act(() => {
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      });

      expect(confirm).not.toHaveBeenCalled();
    });

    test("clears a stale edit hash after loading", async () => {
      expect.hasAssertions();

      const { result } = setup({
        hash: "#edit/999",
        nodes: [],
      });

      await waitFor(() => {
        expect(result.current.location.hash).toBe("");
      });
    });
  });
}
