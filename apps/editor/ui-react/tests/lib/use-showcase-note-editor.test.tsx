import type { JSX, RefObject } from "react";
import { type Location, MemoryRouter, useLocation } from "react-router-dom";
import { type Mock, describe, expect, test, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import type { EditingNote } from "../../src/lib/showcase-screen";
import type { SaveSuccessResult } from "../../src/lib/note-form";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import useShowcaseNoteEditor from "../../src/lib/use-showcase-note-editor";

const { api, SHOWCASE_NODE_ID } = vi.hoisted(() => {
    const returnValue = {
      SHOWCASE_NODE_ID: 5,
      api: {
        getShowcaseTree: vi.fn(),
      },
    };
    return returnValue;
  }),
  expectEscapeBlursField = function expectEscapeBlursField(
    overlayReference: LockedReferenceObject<LockedHTMLElement | null>,
  ): void {
    const overlay = document.createElement("div"),
      input = document.createElement("input");
    overlay.append(input);
    document.body.append(overlay);
    Reflect.set(overlayReference, "current", overlay);
    input.focus();

    act(() => {
      dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });

    expect(input).not.toHaveFocus();
  };

vi.mock("../../src/lib/api", () => ({ default: api }));

interface EditorSaveResultView {
  readonly current: {
    readonly editor: {
      readonly handleNoteSaved: (result: SaveSuccessResult) => Promise<void>;
    };
  };
}

{
  const { makeNote, makeShowcaseNode } = fixturesModule,
    setup = function setup({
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
      readonly hash?: string;
      readonly nodes?: readonly DomainTypes.ShowcaseNode[];
      readonly overrides?: Readonly<Record<string, unknown>>;
    } = {}): {
      options: {
        confirm: Mock<() => Promise<boolean>>;
        confirmOpen: boolean;
        loadError: string;
        loading: boolean;
        nodes: readonly DomainTypes.ShowcaseNode[];
        onTreeLoaded: Mock;
        refreshShowcases: Mock<() => Promise<void>>;
        reportActionError: Mock;
        sectionRef: { current: HTMLElement };
        showcaseId: number;
        toastHost: { current: { show: Mock } };
      };
      result: {
        current: {
          editor: {
            closeNoteEditor: () => void;
            editingNote: EditingNote | undefined;
            guardNoteEditorExit: (action: () => void) => void;
            handleNoteEditorDirtyChange: (isDirty: boolean) => void;
            handleNoteSaved: ({ intent }: SaveSuccessResult) => Promise<void>;
            noteEditorOverlayRef: RefObject<HTMLElement | null>;
            openNoteEditor: (note?: DomainTypes.Note, nodeId?: number) => void;
          };
          location: Location;
        };
      };
      section: HTMLElement;
      toastShow: Mock;
      unmount: () => void;
    } {
      const section = document.createElement("section");
      {
        const toastShow = vi.fn();
        {
          const options = {
            confirm: vi.fn(async () => {
              await Promise.resolve();
              return true;
            }),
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
            const wrapper = ({
              children,
            }: {
              readonly children: LockedReactNode;
            }): JSX.Element => {
              const returnValue = (
                <MemoryRouter initialEntries={[`/showcases/1${hash}`]}>
                  {children}
                </MemoryRouter>
              );
              return returnValue;
            };
            {
              const { result, unmount } = renderHook(
                () => {
                  const returnValue = {
                    editor: useShowcaseNoteEditor(options),
                    location: useLocation(),
                  };
                  return returnValue;
                },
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
        const confirm = vi.fn(async () => {
            await Promise.resolve();
            return true;
          }),
          { result } = setup({ overrides: { confirm } }),
          action = vi.fn<() => void>();

        act(() => {
          result.current.editor.guardNoteEditorExit(action);
        });

        expect(action).toHaveBeenCalledTimes(1);

        act(() => {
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
        blockedAction = vi.fn<() => void>();

      act(() => {
        blocked.result.current.editor.guardNoteEditorExit(blockedAction);
      });

      expect(blockedAction).not.toHaveBeenCalled();
      expect(blocked.options.confirm).not.toHaveBeenCalled();
    },
    callHandleNoteSaved = async function callHandleNoteSaved(
      result: EditorSaveResultView,
      saved: DomainTypes.Note,
      intent: "return" | "stay",
    ): Promise<void> {
      await act(async () => {
        await result.current.editor.handleNoteSaved({
          intent,
          note: saved,
        });
      });
    },
    expectCardFocusedAfterEditorClose =
      function expectCardFocusedAfterEditorClose(): void {
        const card = document.createElement("div"),
          first = setup();
        card.setAttribute("class", "showcase-card");
        card.tabIndex = 0;
        first.section.append(card);
        document.body.append(first.section);
        act(() => {
          first.result.current.editor.openNoteEditor(
            makeNote({ id: 30 }),
            SHOWCASE_NODE_ID,
          );
        });
        act(() => {
          first.result.current.editor.closeNoteEditor();
        });

        expect(card).toHaveFocus();

        first.section.remove();
      },
    setupTest = function setupTest(
      registerCleanup: (cleanup: () => void) => void,
    ): void {
      registerCleanup(() => {
        document.body.replaceChildren();
      });
      vi.clearAllMocks();
      api.getShowcaseTree.mockResolvedValue({ nodes: [], showcase_id: 1 });
    };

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

    test("handles Escape by blurring a field, then asking to close", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const confirm = vi.fn(async () => {
            await Promise.resolve();
            return true;
          }),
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
      });
    });

    test("ignores Escape while confirm is open", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        const confirm = vi.fn(async () => {
          await Promise.resolve();
          return true;
        });
        setup({
          hash: "#edit/30",
          overrides: { confirm, confirmOpen: true },
        });

        act(() => {
          dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
        });

        expect(confirm).not.toHaveBeenCalled();
      });
    });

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
  });
}
