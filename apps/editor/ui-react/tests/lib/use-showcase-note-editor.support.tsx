import type { JSX, RefObject } from "react";
import { type Location, MemoryRouter, useLocation } from "react-router-dom";
import { type Mock, expect, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import type { EditingNote } from "../../src/lib/showcase-screen";
import type { SaveSuccessResult } from "../../src/lib/note-form";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import useShowcaseNoteEditor from "../../src/lib/use-showcase-note-editor";

interface EditorSaveResultView {
  readonly current: {
    readonly editor: {
      readonly handleNoteSaved: (result: SaveSuccessResult) => Promise<void>;
    };
  };
}

const { getShowcaseTree } = apiModule,
  { makeNote, makeShowcaseNode } = fixturesModule,
  SHOWCASE_NODE_ID = 5,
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
  },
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
    vi.mocked(getShowcaseTree).mockResolvedValue({ nodes: [], showcase_id: 1 });
  },
  editorSupport = {
    SHOWCASE_NODE_ID,
    callHandleNoteSaved,
    expectCardFocusedAfterEditorClose,
    expectDirtyGuardConfirms,
    expectEscapeBlursField,
    expectOpenConfirmBlocks,
    setup,
    setupTest,
  };

export default editorSupport;
