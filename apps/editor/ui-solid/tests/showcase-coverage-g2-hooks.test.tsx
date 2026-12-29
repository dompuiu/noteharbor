/* oxlint-disable eslint/arrow-body-style, eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-magic-numbers, eslint/one-var, eslint/sort-imports, typescript/explicit-function-return-type, typescript/no-confusing-void-expression, typescript/no-unsafe-type-assertion, typescript/no-unnecessary-type-assertion, typescript/prefer-readonly-parameter-types, typescript/strict-void-return, unicorn/consistent-function-scoping, unicorn/no-null, unicorn/no-useless-undefined, unicorn/prefer-global-this, unicorn-js/consistent-arrow-return-style, unicorn-js/name-replacements, unicorn-js/no-keyword-prefix, unicorn-js/no-unnecessary-parameters, vitest/no-conditional-in-test, vitest/padding-around-all -- Focused coverage cases group independent hooks and build minimal event doubles. */
import { useLocation } from "@solidjs/router";
import { describe, expect, test, vi } from "vitest";
import MemoryRouter from "./support/memory-router";
import act from "./support/solid-act";
import fakeResizeObserver from "./support/fake-resize-observer";
import fixturesModule from "./support/fixtures";
import { renderHook, waitFor } from "./support/solid-testing-library";
import showcaseNoteEditorModel from "../src/lib/showcase-note-editor-model";
import showcasePickerListModel from "../src/lib/showcase-picker-list-model";
import showcasePickerRowFocusModel from "../src/lib/showcase-picker-row-focus-model";
import showcasePickerModal from "../src/lib/use-showcase-picker-modal";
import showcasePickerSelection from "../src/lib/use-showcase-picker-selection";
import showcasePreferenceModule from "../src/lib/showcase-preference";
import showcasePreviewModule from "../src/lib/use-showcase-preview";
import showcasePreviewDataModule from "../src/lib/use-showcase-preview-data";
import showcaseReorder from "../src/lib/showcase-reorder";
import showcaseSiblingTrayKeyboard from "../src/lib/use-showcase-sibling-tray-keyboard";
import showcaseView from "../src/lib/use-showcase-view";
import showcaseDialogs from "../src/lib/use-showcase-dialogs";
import showcaseDialogStateModule from "../src/lib/use-showcase-dialog-state";
import useShowcaseDnd from "../src/lib/use-showcase-dnd";
import useShowcaseNameField from "../src/lib/showcase-name-field-model";

vi.mock("../src/lib/use-virtualizer", () => {
  return {
    default: (
      options: () => { readonly getScrollElement: () => Element | null },
    ) => {
      options().getScrollElement();
      return {
        getTotalSize: (): number => 0,
        getVirtualItems: (): never[] => [],
        measureElement: (): undefined => undefined,
        renderVersion: (): number => 0,
        scrollToIndex: (): undefined => undefined,
        scrollToOffset: (): undefined => undefined,
      };
    },
  };
});

const { makeNote, makeShowcase, makeShowcaseNode } = fixturesModule,
  category = function category(
    id: number,
  ): ReturnType<typeof makeShowcaseNode> {
    return makeShowcaseNode({
      category_id: 1,
      children: [],
      id,
      name: `Category ${id}`,
      node_type: "category",
    });
  },
  noteNode = function noteNode(
    id: number,
  ): ReturnType<typeof makeShowcaseNode> {
    return makeShowcaseNode({
      children: [],
      id,
      name: `Note ${id}`,
      node_type: "note",
      note: makeNote({ id: id + 100 }),
    });
  },
  routerWrapper = function routerWrapper(entry: string) {
    return function Wrapper(properties: {
      readonly children: ReadonlyContent;
    }) {
      return (
        <MemoryRouter initialEntries={[entry]}>
          {properties.children}
        </MemoryRouter>
      );
    };
  },
  keyEvent = function keyEvent(init: KeyboardEventInit): KeyboardEvent {
    return new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      ...init,
    });
  };

describe("useShowcaseDialogState guards", () => {
  test("ignores add and sibling tray requests without a valid target", () => {
    expect.hasAssertions();

    const { result } = renderHook(() =>
      showcaseDialogStateModule.useShowcaseDialogState(async () => {
        await Promise.resolve();
      }),
    );

    act(() => {
      result.current.openAdd(undefined);
      result.current.openSiblingTray(undefined);
      result.current.openSiblingTray(
        makeShowcaseNode({ id: 1, node_type: "note", note: undefined }),
      );
    });

    expect(result.current.addTarget).toBeUndefined();
    expect(result.current.siblingTrayNodeId).toBeUndefined();
  });

  test("opens add dialogs for real parents and closes them", () => {
    expect.hasAssertions();

    const { result } = renderHook(() =>
        showcaseDialogStateModule.useShowcaseDialogState(async () => {
          await Promise.resolve();
        }),
      ),
      parent = category(10);

    act(() => {
      result.current.openAdd(parent, 4, "grouping");
    });

    expect(result.current.addTarget).toStrictEqual({
      afterId: 4,
      mode: "grouping",
      parent,
    });
    act(() => {
      result.current.addAfter("notes")(parent, noteNode(2));
    });
    expect(result.current.addTarget?.afterId).toBe(2);
  });
});

describe("useShowcasePickerSelection guards", () => {
  test("ignores added notes, deselects single picks, and reports partial selection", () => {
    expect.hasAssertions();

    const visible = [makeNote({ id: 1 }), makeNote({ id: 2 })],
      { result } = renderHook(() =>
        showcasePickerSelection({
          addedIds: new Set<number>([1]),
          selectAllRef: { current: null },
          singleSelect: true,
          visible,
        }),
      );

    act(() => {
      result.current.toggle(1);
    });
    expect(result.current.selectedIds.size).toBe(0);
    expect(result.current.someVisibleSelected).toBe(false);

    act(() => {
      result.current.toggle(2);
    });
    expect(result.current.someVisibleSelected).toBe(true);
    expect(result.current.allVisibleSelected).toBe(true);

    act(() => {
      result.current.toggle(2);
    });
    expect(result.current.selectedIds.size).toBe(0);
  });
});

describe("useShowcaseView hooks", () => {
  test("reads function options and ignores non-drillable open targets", () => {
    expect.hasAssertions();

    const setAnnouncement = vi.fn(),
      options = {
        cardFilter: (): "all" => "all",
        loading: (): boolean => false,
        nodes: () => [category(10), noteNode(20)],
        sectionRef: { current: null },
        setAnnouncement,
        showcaseId: (): number => 1,
        showcaseName: (): string => "Showcase",
      },
      { result } = renderHook(
        () => ({
          location: useLocation(),
          view: showcaseView(options),
        }),
        { wrapper: routerWrapper("/portfolio/showcases/1/view") },
      );

    expect(result.current.view.announcedCount).toBe(1);

    const initialSearch = result.current.location.search;

    act(() => {
      result.current.view.openNode(category(10));
      result.current.view.openNode(undefined);
    });
    expect(result.current.location.search).toBe(initialSearch);

    act(() => {
      result.current.view.openNode(noteNode(20));
    });
    expect(result.current.location.search).toBe("?node=20");
  });

  test("navigates away when the showcase id is not positive", () => {
    expect.hasAssertions();

    const { result } = renderHook(
      () => ({
        location: useLocation(),
        view: showcaseView({
          cardFilter: "all",
          loading: false,
          nodes: [],
          sectionRef: { current: null },
          setAnnouncement: vi.fn(),
          showcaseId: 0,
          showcaseName: "Showcase",
        }),
      }),
      { wrapper: routerWrapper("/portfolio/showcases/0/view") },
    );

    expect(result.current.view.activeFilter).toBeDefined();
    expect(result.current.location.pathname).toBe("/portfolio/showcases");
  });
});

describe("useShowcasePreview function options", () => {
  test("accepts accessor options and literal preview data options", () => {
    expect.hasAssertions();

    const { result } = renderHook(
      () =>
        showcasePreviewModule({
          loading: () => false,
          nodes: () => [],
          sectionRef: { current: null },
          siblingTrayNodeId: () => undefined,
        }),
      { wrapper: routerWrapper("/showcases/1") },
    );

    expect(result.current.previewItems).toStrictEqual([]);
    expect(result.current.previewOpen).toBe(false);

    const { result: dataResult } = renderHook(() =>
      showcasePreviewDataModule.useShowcasePreviewData([], undefined),
    );

    expect(dataResult.current.previewItems).toStrictEqual([]);
    expect(dataResult.current.previewOpen).toBe(false);
  });
});

describe("showcase preference storage and bridge", () => {
  const STORAGE_KEY = "showcase-coverage-g2",
    normalize = function normalize(value?: unknown): "grid" | "list" {
      if (value === "list" || value === "grid") {
        return value;
      }
      return "grid";
    };

  test("ignores undefined hydration values and missing bridges later", async () => {
    expect.hasAssertions();

    localStorage.removeItem(STORAGE_KEY);

    const bridgeRead = vi.fn<() => Promise<string | undefined>>(),
      bridgeWrite = vi.fn<(value: "grid" | "list") => Promise<void>>(),
      bridge = { read: bridgeRead, write: bridgeWrite };
    let hasBridge = true;

    bridgeRead.mockResolvedValue(undefined);
    bridgeWrite.mockResolvedValue();

    const { result } = renderHook(() =>
      showcasePreferenceModule.useShowcasePreference({
        defaultValue: "grid",
        normalize,
        resolveBridge: () => {
          if (hasBridge) {
            return bridge;
          }
          return undefined;
        },
        storageKey: STORAGE_KEY,
      }),
    );

    await waitFor(() => {
      expect(bridgeRead).toHaveBeenCalledTimes(1);
    });
    await act(async () => {
      await Promise.resolve();
    });
    hasBridge = false;
    act(() => {
      result.current[1]("list");
    });

    expect(result.current[0]()).toBe("list");
    expect(localStorage.getItem(STORAGE_KEY)).toBe("list");
    expect(bridgeWrite).not.toHaveBeenCalled();
  });
});

describe("useShowcaseSiblingTrayKeyboard guards", () => {
  test("handles arrows without a panel, with an empty panel, and ignores modifiers", () => {
    expect.hasAssertions();

    const { unmount } = renderHook(() =>
        showcaseSiblingTrayKeyboard({
          loading: false,
          onClose: vi.fn(),
          panelRef: { current: null },
          previewIndex: undefined,
          previewOpen: false,
          siblings: [],
        }),
      ),
      right = keyEvent({ key: "ArrowRight" });

    window.dispatchEvent(right);
    expect(right.defaultPrevented).toBe(true);

    const panel = document.createElement("div"),
      panelRef = { current: panel as LockedHTMLElement };

    unmount();

    const { unmount: unmountPanel } = renderHook(() =>
      showcaseSiblingTrayKeyboard({
        loading: false,
        onClose: vi.fn(),
        panelRef,
        previewIndex: undefined,
        previewOpen: false,
        siblings: [],
      }),
    );

    const home = keyEvent({ key: "Home" });

    window.dispatchEvent(home);
    expect(home.defaultPrevented).toBe(true);

    const shifted = keyEvent({ key: "ArrowRight", shiftKey: true });

    window.dispatchEvent(shifted);
    expect(shifted.defaultPrevented).toBe(false);
    unmountPanel();
  });

  test("walks from a missing active stop to the selected tray stop", () => {
    expect.hasAssertions();

    const panel = document.createElement("section"),
      list = document.createElement("div"),
      card = document.createElement("div"),
      stop = document.createElement("button");

    list.className = "showcase-tray-list";
    card.className = "showcase-tray-card is-selected";
    stop.dataset.showcaseTrayStop = "true";
    card.append(stop);
    list.append(card);
    panel.append(list);
    document.body.append(panel);

    const panelRef = { current: panel as LockedHTMLElement },
      { unmount } = renderHook(() =>
        showcaseSiblingTrayKeyboard({
          loading: false,
          onClose: vi.fn(),
          panelRef,
          previewIndex: undefined,
          previewOpen: false,
          siblings: [],
        }),
      ),
      activeElementSpy = vi
        .spyOn(document, "activeElement", "get")
        .mockReturnValue(null as unknown as Element),
      next = keyEvent({ key: "ArrowRight" });

    window.dispatchEvent(next);
    activeElementSpy.mockRestore();

    expect(next.defaultPrevented).toBe(true);
    expect(stop).toHaveFocus();
    unmount();
    panel.remove();
  });
});

describe("useShowcaseReorder clear action", () => {
  test("clears an active drag through the public action wrapper", () => {
    expect.hasAssertions();

    const nodes = [noteNode(1), noteNode(2)],
      { result } = renderHook(() => showcaseReorder({ nodes: () => nodes })),
      dataTransfer = {
        effectAllowed: "",
        setData: vi.fn(),
      },
      dragStartEvent = {
        dataTransfer,
        stopPropagation: vi.fn(),
      } as unknown as LockedShowcaseDragEvent;

    act(() => {
      result.current.handleDragStart(dragStartEvent, 1);
    });
    expect(result.current.draggedId).toBe(1);

    act(() => {
      result.current.clear();
    });
    expect(result.current.draggedId).toBeUndefined();
    expect(result.current.dropTarget).toBeUndefined();
  });
});

describe("useShowcaseDnd empty drops", () => {
  test("ignores drops without an active drag state", () => {
    expect.hasAssertions();

    const onMoveNode = vi.fn(),
      { result } = renderHook(() =>
        useShowcaseDnd({ nodesRef: { current: [] }, onMoveNode }),
      );

    act(() => {
      result.current.handleDropAtLevel();
    });

    expect(onMoveNode).not.toHaveBeenCalled();
  });
});

describe("useShowcasePickerModal dismissal", () => {
  test("closes the standalone picker on Escape", () => {
    expect.hasAssertions();

    const onClose = vi.fn(),
      panel = document.createElement("div");

    renderHook(() =>
      showcasePickerModal({
        embedded: false,
        filterBarRef: { current: null },
        onClose,
        panelRef: { current: panel },
      }),
    );

    const escape = keyEvent({ key: "Escape" });

    window.dispatchEvent(escape);

    expect(escape.defaultPrevented).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("useShowcasePickerList missing list and resize observer", () => {
  test("resolves the fallback scroll element without a list", () => {
    expect.hasAssertions();

    const { result } = renderHook(() =>
      showcasePickerListModel({
        addedIds: new Set<number>(),
        filterBarRef: { current: null },
        listRef: { current: null },
        resetKey: "coverage",
        visible: [],
      }),
    );

    expect(result.current.totalSize).toBe(0);
    expect(result.current.scrollbarWidth).toBe(0);
  });

  test("observes scrollbar width while a list element is mounted", () => {
    expect.hasAssertions();

    vi.stubGlobal("ResizeObserver", fakeResizeObserver);

    const list = document.createElement("div");

    Object.defineProperties(list, {
      clientWidth: { configurable: true, value: 100 },
      offsetWidth: { configurable: true, value: 120 },
    });

    const { result, unmount } = renderHook(() =>
      showcasePickerListModel({
        addedIds: new Set<number>(),
        filterBarRef: { current: null },
        listRef: { current: list as LockedHTMLDivElement },
        resetKey: "coverage",
        visible: [],
      }),
    );

    expect(result.current.scrollbarWidth).toBe(20);
    expect(fakeResizeObserver.instances.length).toBeGreaterThan(0);

    unmount();
    expect(fakeResizeObserver.instances.at(-1)?.disconnected).toBe(true);
  });
});

describe("useShowcaseNoteEditorModel function options", () => {
  test("reads accessor nodes and returns the editing note state", () => {
    expect.hasAssertions();

    const nodes = [noteNode(5)],
      options = {
        confirm: vi.fn<() => Promise<boolean>>().mockResolvedValue(true),
        confirmOpen: () => false,
        loadError: () => "",
        loading: () => false,
        nodes: () => nodes,
        onTreeLoaded: vi.fn(),
        refreshShowcases: undefined,
        reportActionError: vi.fn(),
        sectionRef: { current: null },
        showcaseId: () => 1,
        toastHost: undefined,
      },
      { result } = renderHook(() => showcaseNoteEditorModel(options), {
        wrapper: routerWrapper("/showcases/1/edit"),
      });

    expect(result.current.editingNote).toBeUndefined();
    expect(result.current.noteEditorOverlayRef.current).toBeNull();
  });
});

describe("useShowcaseNameField state getters", () => {
  test("exposes initial error and renaming state", () => {
    expect.hasAssertions();

    const { result } = renderHook(() =>
      useShowcaseNameField({
        renameShowcase: vi
          .fn<() => Promise<ReturnType<typeof makeShowcase>>>()
          .mockResolvedValue(makeShowcase()),
        showcase: makeShowcase({ id: 1, name: "Summer" }),
        showcaseName: "Summer",
      }),
    );

    expect(result.current.nameError).toBe("");
    expect(result.current.renamingName).toBe(false);

    act(() => {
      result.current.setNameError("Bad name");
    });
    expect(result.current.nameError).toBe("Bad name");

    act(() => {
      result.current.startRename();
    });
    expect(result.current.renamingName).toBe(true);
  });
});

describe("useShowcasePickerRowFocus missing notes", () => {
  test("ignores a focus request for a note outside the visible list", () => {
    expect.hasAssertions();

    const scrollToIndex = vi.fn(),
      scrollToOffset = vi.fn(),
      { result } = renderHook(() =>
        showcasePickerRowFocusModel({
          activeNoteIdRef: { current: undefined },
          addedIds: new Set<number>(),
          listRef: { current: null },
          resetKey: "coverage",
          rowVirtualizer: { scrollToIndex, scrollToOffset },
          visible: [makeNote({ id: 1 })],
        }),
      );

    act(() => {
      result.current.focusRow(999);
    });

    expect(scrollToIndex).not.toHaveBeenCalled();
    expect(scrollToOffset).toHaveBeenCalledWith(0);
  });
});

describe("useShowcaseDialogs state accessors", () => {
  test("exposes the move target id state", () => {
    expect.hasAssertions();

    const { result } = renderHook(() =>
      showcaseDialogs({
        categories: [],
        nodes: [],
        onDeleteSuggestion: async () => {
          await Promise.resolve();
        },
        sectionRef: { current: null },
        showcaseId: 1,
        showcases: [],
      }),
    );

    expect(result.current.moveTargetId).toBeUndefined();
    expect(result.current.addTarget).toBeUndefined();
  });
});
