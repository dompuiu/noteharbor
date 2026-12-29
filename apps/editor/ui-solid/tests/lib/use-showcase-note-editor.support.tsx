/* oxlint-disable eslint/sort-imports, typescript/prefer-readonly-parameter-types -- The use-showcase-note-editor support suite mirrors the React scenarios and shares their fixtures and assertions. */
import MemoryRouter from "../support/memory-router";
import { type Location, useLocation } from "@solidjs/router";
import { type Mock, expect, vi } from "vitest";
import act from "../support/solid-act";
import { renderHook } from "../support/solid-testing-library";
import type DomainTypes from "../../src/types/domain";
import type { EditingNote } from "../../src/lib/showcase-screen";
import type { JSX } from "@solidjs/web";
import type { SaveSuccessResult } from "../../src/lib/note-form";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import useShowcaseNoteEditor from "../../src/lib/showcase-note-editor-model";

interface EditorSaveResultView {
  readonly current: {
    readonly editor: {
      readonly handleNoteSaved: (result: SaveSuccessResult) => Promise<void>;
    };
  };
}

interface SetupArguments {
  readonly hash?: string;
  readonly nodes?: readonly DomainTypes.ShowcaseNode[];
  readonly overrides?: Readonly<Record<string, unknown>>;
}

interface ShowcaseEditorResult {
  current: {
    editor: {
      closeNoteEditor: () => void;
      editingNote: EditingNote | undefined;
      guardNoteEditorExit: (action: () => void) => void;
      handleNoteEditorDirtyChange: (isDirty: boolean) => void;
      handleNoteSaved: ({ intent }: SaveSuccessResult) => Promise<void>;
      noteEditorOverlayRef: LockedReferenceObject<LockedHTMLElement | null>;
      openNoteEditor: (note?: DomainTypes.Note, nodeId?: number) => void;
    };
    location: Location;
  };
}

interface EditorOptions {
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
  toastHost: { show: Mock };
}

interface RenderedEditorHook {
  readonly result: ShowcaseEditorResult;
  readonly unmount: () => void;
}

interface ShowcaseEditorSetupResult {
  options: EditorOptions;
  result: ShowcaseEditorResult;
  section: HTMLElement;
  toastShow: Mock;
  unmount: () => void;
}

interface EditorOptionsContext {
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly overrides: Readonly<Record<string, unknown>>;
  readonly section: HTMLElement;
  readonly toastShow: Mock;
}

interface GuardView {
  readonly current: {
    readonly editor: {
      readonly guardNoteEditorExit: (action: () => void) => void;
      readonly handleNoteEditorDirtyChange: (isDirty: boolean) => void;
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
  makeConfirmMock = function makeConfirmMock(): Mock<() => Promise<boolean>> {
    return vi.fn(async () => {
      await Promise.resolve();
      return true;
    });
  },
  defaultNodes = function defaultNodes(): readonly DomainTypes.ShowcaseNode[] {
    return [
      makeShowcaseNode({
        id: 5,
        node_type: "note",
        note: makeNote({ collection_id: 1, id: 30 }),
        note_id: 30,
      }),
    ];
  },
  makeEditorOptions = function makeEditorOptions(
    readContext: () => EditorOptionsContext,
  ): EditorOptions {
    const { nodes, overrides, section, toastShow } = readContext();
    return {
      confirm: makeConfirmMock(),
      confirmOpen: false,
      loadError: "",
      loading: false,
      nodes,
      onTreeLoaded: vi.fn(),
      refreshShowcases: vi.fn<() => Promise<void>>().mockResolvedValue(),
      reportActionError: vi.fn(),
      sectionRef: { current: section },
      showcaseId: 1,
      toastHost: { show: toastShow },
      ...overrides,
    };
  },
  makeEditorWrapper = function makeEditorWrapper(
    hash: string,
  ): (properties: { readonly children: ReadonlyContent }) => JSX.Element {
    return function wrapper(properties: {
      readonly children: ReadonlyContent;
    }): JSX.Element {
      return (
        <MemoryRouter initialEntries={[`/showcases/1${hash}`]}>
          {properties.children}
        </MemoryRouter>
      );
    };
  },
  renderEditorHook = function renderEditorHook(
    readOptions: () => EditorOptions,
    hash: string,
  ): RenderedEditorHook {
    const options = readOptions(),
      wrapper = makeEditorWrapper(hash),
      { result, unmount } = renderHook(
        () => {
          const returnValue = {
            editor: useShowcaseNoteEditor(options),
            location: useLocation(),
          };
          return returnValue;
        },
        { wrapper },
      );
    return { result, unmount };
  },
  setup = function setup({
    hash = "",
    nodes = defaultNodes(),
    overrides = {},
  }: SetupArguments = {}): ShowcaseEditorSetupResult {
    const section = document.createElement("section"),
      toastShow = vi.fn(),
      options = makeEditorOptions(() => {
        const returnValue = { nodes, overrides, section, toastShow };
        return returnValue;
      }),
      { result, unmount } = renderEditorHook(() => options, hash);
    return { options, result, section, toastShow, unmount };
  },
  guardEditorExit = async function guardEditorExit(
    view: GuardView,
    action: () => void,
  ): Promise<void> {
    await act(async () => {
      view.current.editor.guardNoteEditorExit(action);
      await Promise.resolve();
    });
  },
  expectDirtyGuardConfirms =
    async function expectDirtyGuardConfirms(): Promise<void> {
      const confirm = makeConfirmMock(),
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
      await guardEditorExit(result, action);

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
  createShowcaseCard = function createShowcaseCard(): HTMLDivElement {
    const card = document.createElement("div");
    card.setAttribute("class", "showcase-card");
    card.tabIndex = 0;
    return card;
  },
  expectCardFocusedAfterEditorClose =
    function expectCardFocusedAfterEditorClose(): void {
      const card = createShowcaseCard(),
        first = setup();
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
