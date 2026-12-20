import type { ReactNode } from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { makeNote, makeShowcaseNode } from "../test/fixtures";
import type { Note, ShowcaseNode } from "../types/domain";

const { api, SHOWCASE_NODE_ID } = vi.hoisted(() => ({
  api: {
    getShowcaseTree: vi.fn(),
  },
  SHOWCASE_NODE_ID: 5,
}));

vi.mock("./api", () => api);

import { useShowcaseNoteEditor } from "./useShowcaseNoteEditor";

{
  const setup = function setup({
    hash = "",
    nodes = [
      makeShowcaseNode({
        id: 5,
        node_type: "note",
        note_id: 30,
        note: makeNote({ id: 30, collection_id: 1 }),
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
          nodes,
          sectionRef: { current: section },
          confirmOpen: false,
          confirm: vi.fn(async () => true),
          showcaseId: 1,
          loading: false,
          loadError: "",
          onTreeLoaded: vi.fn(),
          refreshShowcases: vi.fn(async () => {}),
          toastHost: { current: { show: toastShow } },
          reportActionError: vi.fn(),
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
            return { result, options, toastShow, section, unmount };
          }
        }
      }
    }
  };

  beforeEach(() => {
    vi.clearAllMocks();
    api.getShowcaseTree.mockResolvedValue({ showcase_id: 1, nodes: [] });
  });

  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  describe("useShowcaseNoteEditor", () => {
    test("opens only real notes and reports dirty state", () => {
      expect.hasAssertions();

      const { result } = setup();

      act(() => result.current.editor.openNoteEditor(null));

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

      const confirm = vi.fn(async () => true);
      {
        const { result } = setup({
          overrides: { confirm },
        });
        {
          const action = vi.fn();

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
        }
      }

      {
        const blocked = setup({
          overrides: { confirmOpen: true, confirm: vi.fn() },
        });
        {
          const blockedAction = vi.fn();
          act(() =>
            blocked.result.current.editor.guardNoteEditorExit(blockedAction),
          );

          expect(blockedAction).not.toHaveBeenCalled();
        }

        expect(blocked.options.confirm).not.toHaveBeenCalled();
      }
    });

    test("saves return and refreshes the tree, reporting failures", async () => {
      expect.hasAssertions();

      const { result, options, toastShow } = setup();
      {
        const saved: Note = makeNote({ id: 30 });

        await act(async () => {
          await result.current.editor.handleNoteSaved(
            saved,
            null,
            null,
            "stay",
          );
        });

        expect(toastShow).not.toHaveBeenCalled();
        expect(options.onTreeLoaded).toHaveBeenCalledWith([]);
        expect(options.refreshShowcases).toHaveBeenCalled();

        api.getShowcaseTree.mockRejectedValueOnce(new Error("refresh failed"));
        await act(async () => {
          await result.current.editor.handleNoteSaved(
            saved,
            null,
            null,
            "return",
          );
        });
      }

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
      {
        const card = document.createElement("div");
        card.className = "showcase-card";
        card.tabIndex = 0;
        {
          const first = setup();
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
        }
      }
      frame.mockRestore();
    });

    test("handles Escape by blurring a field, then asking to close", async () => {
      expect.hasAssertions();

      const confirm = vi.fn(async () => true);
      {
        const { result } = setup({
          hash: "#edit/30",
          overrides: { confirm },
        });
        {
          const overlay = document.createElement("div");
          {
            const input = document.createElement("input");
            overlay.append(input);
            document.body.append(overlay);
            result.current.editor.noteEditorOverlayRef.current = overlay;
            input.focus();

            act(() => {
              window.dispatchEvent(
                new KeyboardEvent("keydown", { key: "Escape" }),
              );
            });

            expect(input).not.toHaveFocus();
          }
        }

        act(() => {
          result.current.editor.handleNoteEditorDirtyChange(true);
        });
        await act(async () => {
          window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
          await Promise.resolve();
        });

        expect(confirm).toHaveBeenCalled();
        expect(result.current.location.hash).toBe("");
      }
    });

    test("ignores Escape while confirm is open", () => {
      expect.hasAssertions();

      const confirm = vi.fn(async () => true);
      setup({
        hash: "#edit/30",
        overrides: { confirmOpen: true, confirm },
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
