/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-magic-numbers, eslint/one-var, eslint/sort-imports, eslint/sort-keys, typescript/explicit-function-return-type, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, typescript/promise-function-async, typescript/require-await, typescript/strict-void-return, unicorn/consistent-function-scoping, unicorn/no-null, unicorn/no-useless-undefined, unicorn-js/consistent-arrow-return-style, unicorn-js/consistent-boolean-name, unicorn-js/name-replacements, unicorn-js/prefer-scoped-selector, vitest/max-expects, vitest/no-conditional-in-test, vitest/padding-around-all -- Focused render coverage tests drive dialog, overlay, canvas, and grid components through their real DOM behavior. */
import type { ComponentProps } from "solid-js";
import { describe, expect, test, vi } from "vitest";
import ShowcaseCanvas from "../src/components/showcase-canvas";
import ShowcaseCatalogCard from "../src/components/showcase-catalog-card";
import ShowcaseDuplicateDialog from "../src/components/showcase-duplicate-dialog";
import ShowcaseItemsGrid from "../src/components/showcase-items-grid";
import ShowcaseMoveDialog from "../src/components/showcase-move-dialog";
import MemoryRouter from "./support/memory-router";
import ToastProvider from "../src/components/toast";
import act from "./support/solid-act";
import deferred from "./support/deferred";
import fixturesModule from "./support/fixtures";
import showcaseItemsGridCardsModule from "../src/components/showcase-items-grid-cards";
import showcaseScreenOverlaysPartsModule from "../src/components/showcase-screen-overlays-parts";
import solidHarness from "./support/solid-harness";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "./support/solid-testing-library";
import type DomainTypes from "../src/types/domain";
import type ShowcaseScreenOverlaysTypes from "../src/components/showcase-screen-overlays-types";

type OverlayProperties =
  ShowcaseScreenOverlaysTypes["ShowcaseScreenOverlaysProperties"];

const { makeCatalogEntry, makeImage, makeNote, makeShowcaseNode } =
    fixturesModule,
  { flushStagedWrites } = solidHarness,
  { PreviewImageSlot, ShortcutsHelpSlot, SlideshowSlot } =
    showcaseScreenOverlaysPartsModule,
  { ToastProvider: ToastProviderComponent } = ToastProvider,
  rect = function rect(): DOMRect {
    return {
      bottom: 100,
      height: 100,
      left: 0,
      right: 100,
      toJSON: (): Record<string, never> => ({}),
      top: 0,
      width: 100,
      x: 0,
      y: 0,
    };
  },
  dragEvent = function dragEvent(
    type: string,
    properties: Readonly<Record<string, unknown>>,
  ): Event {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(event, properties);
    return event;
  },
  makeDataTransfer = function makeDataTransfer(): {
    readonly dropEffect: string;
    readonly effectAllowed: string;
    readonly getData: () => string;
    readonly setData: () => void;
    readonly setDragImage: () => void;
  } {
    return {
      dropEffect: "",
      effectAllowed: "",
      getData: vi.fn(() => ""),
      setData: vi.fn<() => void>(),
      setDragImage: vi.fn<() => void>(),
    };
  },
  requireElement = function requireElement<E extends Element>(
    element: E | null | undefined,
  ): E {
    if (element === null || element === undefined) {
      throw new Error("Expected element to exist");
    }
    return element;
  },
  overlayProperties = function overlayProperties(
    overrides: Readonly<Partial<OverlayProperties>> = {},
  ): OverlayProperties {
    const returnValue: OverlayProperties = {
      activePreviewItem: undefined,
      collectionNames: {},
      collections: [],
      confirmDialog: undefined,
      confirmOpen: false,
      editingNote: undefined,
      noteEditorOverlayRef: { current: null },
      onBrowseAllSiblings: vi.fn<(node: DomainTypes.ShowcaseNode) => void>(),
      onCloseNoteEditor: vi.fn<() => void>(),
      onClosePresentation: vi.fn<() => void>(),
      onClosePreview: vi.fn<() => void>(),
      onCloseSiblingTray: vi.fn<() => void>(),
      onGuardNoteEditorExit: vi.fn<(action: () => void) => void>(),
      onJumpPreview: vi.fn<(position: number) => boolean>(() => true),
      onMovePreview: vi.fn<(offset: number) => void>(),
      onNoteDirtyChange: vi.fn<(isDirty: boolean) => void>(),
      onNoteSaved: vi.fn<OverlayProperties["onNoteSaved"]>(),
      onOpenCurrentImage: vi.fn<(node: DomainTypes.ShowcaseNode) => void>(),
      onPreviewEnd: vi.fn<() => boolean>(() => false),
      onPreviewStart: vi.fn<() => boolean>(() => true),
      onReplaceSibling: vi.fn<(note: DomainTypes.Note) => Promise<void>>(
        async () => undefined,
      ),
      onSelectPreviewSide: vi.fn<(kind: string) => void>(),
      onSetPresentIndex: vi.fn<OverlayProperties["onSetPresentIndex"]>(),
      onShowShortcutsHelp: vi.fn<(isShow: boolean) => void>(),
      presentationNotes: [],
      presentIndex: undefined,
      previewIndex: 0,
      previewItems: [],
      previewOpen: false,
      showcaseName: "Summer",
      showcaseNoteIds: [],
      showShortcutsHelp: false,
      siblingTrayNode: undefined,
      ...overrides,
    };
    return returnValue;
  };

describe("showcase coverage render: duplicate dialog", () => {
  test("selecting a target updates choices and cancel closes", () => {
    expect.hasAssertions();

    const onClose = vi.fn<() => void>(),
      onDuplicate = vi.fn<() => Promise<void>>(async () => undefined);
    render(() => (
      <ShowcaseDuplicateDialog
        onClose={onClose}
        onDuplicate={onDuplicate}
        showcases={[
          fixturesModule.makeShowcase({ id: 2, name: "First" }),
          fixturesModule.makeShowcase({ id: 3, name: "Second" }),
        ]}
        source={fixturesModule.makeShowcaseNode({
          category_id: 1,
          id: 5,
          name: "Category",
          node_type: "category",
        })}
      />
    ));

    fireEvent.click(screen.getByRole("radio", { name: /Second/ }));
    expect(screen.getByRole("radio", { name: /Second/ })).toBeChecked();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onDuplicate).not.toHaveBeenCalled();
  });
});

describe("showcase coverage render: move dialog", () => {
  const categoryNode = function categoryNode(): DomainTypes.ShowcaseNode {
      return makeShowcaseNode({
        children: [
          makeShowcaseNode({
            id: 2,
            name: "Group",
            node_type: "grouping",
          }),
          makeShowcaseNode({
            id: 10,
            node_type: "note",
            note: makeNote({ denomination: "1 leu", id: 10 }),
            note_id: 10,
          }),
        ],
        id: 1,
        name: "Category",
        node_type: "category",
      });
    },
    sourceNoteNode = function sourceNoteNode(): DomainTypes.ShowcaseNode {
      return makeShowcaseNode({
        id: 10,
        node_type: "note",
        note: makeNote({ denomination: "1 leu", id: 10 }),
        note_id: 10,
      });
    };

  test("sources under non-container parents fall back to the root destination", () => {
    expect.hasAssertions();

    const child = makeShowcaseNode({
        id: 31,
        node_type: "note",
        note: makeNote({ denomination: "1 leu", id: 31 }),
        note_id: 31,
      }),
      parent = makeShowcaseNode({
        children: [child],
        id: 30,
        node_type: "note",
        note: makeNote({ denomination: "Parent", id: 30 }),
        note_id: 30,
      });
    render(() => (
      <ShowcaseMoveDialog
        nodes={[parent]}
        onClose={vi.fn<() => void>()}
        onMove={vi.fn<() => boolean>(() => true)}
        source={child}
      />
    ));

    expect(screen.getByRole("dialog", { name: /Move/ })).toBeInTheDocument();
    expect(screen.getByRole("radio")).toBeChecked();
    expect(screen.getByRole("button", { name: "Move" })).toBeDisabled();
  });

  test("failed moves keep the dialog open and show an error alert", async () => {
    expect.hasAssertions();

    const onClose = vi.fn<() => void>(),
      onMove = vi.fn<
        (
          sourceId: number,
          parentId: number | undefined,
          position: number,
        ) => Promise<boolean>
      >(async () => false);
    render(() => (
      <ShowcaseMoveDialog
        nodes={[categoryNode()]}
        onClose={onClose}
        onMove={onMove}
        source={sourceNoteNode()}
      />
    ));

    fireEvent.submit(
      requireElement(document.querySelector(".showcase-move-form")),
    );

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Could not move the item. The card stayed where it was.",
      );
    });
    expect(onMove).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  test("submitting while a move is saving is ignored", async () => {
    expect.hasAssertions();

    const gate = deferred<boolean>(),
      onMove = vi.fn<
        (
          sourceId: number,
          parentId: number | undefined,
          position: number,
        ) => Promise<boolean>
      >(() => gate.promise),
      onClose = vi.fn<() => void>();
    render(() => (
      <ShowcaseMoveDialog
        nodes={[categoryNode()]}
        onClose={onClose}
        onMove={onMove}
        source={sourceNoteNode()}
      />
    ));

    const form = requireElement(document.querySelector(".showcase-move-form"));
    fireEvent.submit(form);
    fireEvent.submit(form);

    expect(onMove).toHaveBeenCalledTimes(1);

    await act(async () => {
      gate.resolve(true);
      await Promise.resolve();
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("showcase coverage render: overlay slots", () => {
  test("slideshow slot jumps through the topbar counter", () => {
    expect.hasAssertions();

    const firstNote = makeNote({
        catalog_number: "22a",
        denomination: "1 leu",
        id: 101,
        images: [],
        issue_date: "1917",
        updated_at: "rev-101",
      }),
      secondNote = makeNote({
        catalog_number: "23",
        denomination: "2 lei",
        id: 102,
        images: [],
        issue_date: "1918",
        updated_at: "rev-102",
      }),
      onSetPresentIndex = vi.fn<OverlayProperties["onSetPresentIndex"]>(),
      properties = overlayProperties({
        onSetPresentIndex,
        presentIndex: 0,
        presentationNotes: [
          { nodeId: 10, note: firstNote },
          { nodeId: 11, note: secondNote },
        ],
      });

    render(() => (
      <ToastProviderComponent>
        <SlideshowSlot properties={properties} />
      </ToastProviderComponent>
    ));
    flushStagedWrites();

    fireEvent.click(screen.getByRole("textbox", { name: "Note position" }));
    const input = screen.getByRole("textbox", { name: "Note position" });
    fireEvent.input(input, { target: { value: "2" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onSetPresentIndex).toHaveBeenCalledWith(1);
  });

  test("shortcuts slot closes the help sheet", () => {
    expect.hasAssertions();

    const onShowShortcutsHelp = vi.fn<(isShow: boolean) => void>(),
      properties = overlayProperties({
        onShowShortcutsHelp,
        showShortcutsHelp: true,
      });
    render(() => <ShortcutsHelpSlot properties={properties} />);

    expect(
      screen.getByRole("dialog", { name: "Keyboard shortcuts" }),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Close keyboard shortcuts" }),
    );

    expect(onShowShortcutsHelp).toHaveBeenCalledWith(false);
  });

  test("preview slot jumps through the image counter", () => {
    expect.hasAssertions();

    const note = makeNote({
        collection_id: 1,
        collection_name: "",
        denomination: "1 leu",
        id: 100,
      }),
      item = {
        alt: "1 leu, front",
        kind: "front" as const,
        label: "Front",
        nodeId: 10,
        note,
        noteId: 100,
        noteLabel: "1 leu",
        src: "",
        thumb: "",
      },
      onJumpPreview = vi.fn<(position: number) => boolean>(() => true),
      properties = overlayProperties({
        activePreviewItem: item,
        collectionNames: { 1: "Default" },
        onJumpPreview,
        previewIndex: 0,
        previewItems: [item],
        previewOpen: true,
      });

    render(() => <PreviewImageSlot properties={properties} />);
    flushStagedWrites();

    fireEvent.click(screen.getByRole("spinbutton", { name: "Image position" }));
    const input = screen.getByRole("textbox", { name: "Image position" });
    fireEvent.input(input, { target: { value: "1" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onJumpPreview).toHaveBeenCalledWith(1);
  });
});

describe("showcase coverage render: canvas", () => {
  const baseGridProperties = function baseGridProperties(): Readonly<
      Record<string, unknown>
    > {
      return {
        canDuplicate: false,
        catalogLayout: "labels",
        onAdd: vi.fn<() => void>(),
        onAddGroupingAfter: vi.fn<() => void>(),
        onAddNoteAfter: vi.fn<() => void>(),
        onAddShellAfter: vi.fn<() => void>(),
        onClearCover: vi.fn<() => void>(),
        onDragState: vi.fn<() => void>(),
        onDuplicate: vi.fn<() => void>(),
        onEditNote: vi.fn<() => void>(),
        onEditShell: vi.fn<() => void>(),
        onMove: vi.fn<() => boolean>(() => true),
        onMoveInto: vi.fn<() => void>(),
        onMoveOut: vi.fn<() => void>(),
        onOpenGrouping: vi.fn<() => void>(),
        onOpenNote: vi.fn<() => void>(),
        onOpenShell: vi.fn<() => void>(),
        onOpenSiblings: vi.fn<() => void>(),
        onOwnershipToggle: vi.fn<() => void>(),
        onPresent: vi.fn<() => void>(),
        onRemove: vi.fn<() => void>(),
        onReorder: vi.fn<() => void>(),
        onReplaceNote: vi.fn<() => void>(),
        onSetCover: vi.fn<() => void>(),
        photoSize: "medium",
        reorderEnabled: true,
      };
    },
    canvasProperties = function canvasProperties(
      overrides: Readonly<Record<string, unknown>> = {},
    ): ComponentProps<typeof ShowcaseCanvas> {
      const returnValue = {
        activeFilter: {
          emptyText: "No matches",
          emptyTitle: "No cards",
          label: "All",
          value: "all",
        },
        displayNode: undefined,
        displayPath: [],
        filterEmpty: false,
        filteredDisplayChildren: [],
        gridProps: baseGridProperties(),
        isRootExpanded: false,
        nodes: [],
        onMoveCategory: vi.fn<() => void>(),
        onNavigate: vi.fn<() => void>(),
        onOpenAddCategory: vi.fn<() => void>(),
        onRename: vi.fn<() => void>(),
        onShowAllCards: vi.fn<() => void>(),
        showEmpty: false,
        showcaseName: "Summer",
        ...overrides,
      };
      return returnValue as unknown as ComponentProps<typeof ShowcaseCanvas>;
    };

  test("empty showcase invites adding a category", () => {
    expect.hasAssertions();

    const onOpenAddCategory = vi.fn<() => void>(),
      properties = canvasProperties({
        onOpenAddCategory,
        showEmpty: true,
      });
    render(() => <ShowcaseCanvas {...properties} />);

    expect(screen.getByText("This showcase is empty.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "New category" }));

    expect(onOpenAddCategory).toHaveBeenCalledTimes(1);
  });

  test("root category sections move up and read their present callback", () => {
    expect.hasAssertions();

    const firstCategory = makeShowcaseNode({
        id: 1,
        name: "Alpha",
        node_type: "category",
      }),
      secondCategory = makeShowcaseNode({
        id: 2,
        name: "Beta",
        node_type: "category",
      }),
      onMoveCategory =
        vi.fn<(node: DomainTypes.ShowcaseNode, direction: number) => void>(),
      onPresent = vi.fn<() => void>(),
      gridProperties = {
        ...baseGridProperties(),
        get onPresent(): () => void {
          return onPresent;
        },
      },
      properties = canvasProperties({
        filteredDisplayChildren: [firstCategory, secondCategory],
        gridProps: gridProperties,
        isRootExpanded: true,
        nodes: [firstCategory, secondCategory],
        onMoveCategory,
      });

    render(() => (
      <MemoryRouter>
        <ShowcaseCanvas {...properties} />
      </MemoryRouter>
    ));

    expect(
      screen.getByRole("region", { name: "Category Alpha" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Actions for Beta" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Move up" }));

    expect(onMoveCategory).toHaveBeenCalledWith(secondCategory, -1);
    expect(onPresent).toBeDefined();
  });
});

describe("showcase coverage render: items grid", () => {
  type GridProperties = ComponentProps<typeof ShowcaseItemsGrid>;

  const makeGridProperties = function makeGridProperties(
      overrides: Readonly<Partial<GridProperties>> = {},
    ): GridProperties {
      const returnValue: GridProperties = {
        canDuplicate: false,
        catalogLayout: "labels",
        items: [],
        onAdd: vi.fn<() => void>(),
        onAddGroupingAfter: vi.fn<() => void>(),
        onAddNoteAfter: vi.fn<() => void>(),
        onAddShellAfter: vi.fn<() => void>(),
        onClearCover: vi.fn<() => void>(),
        onDragState: vi.fn<() => void>(),
        onDuplicate: vi.fn<() => void>(),
        onEditNote: vi.fn<() => void>(),
        onEditShell: vi.fn<() => void>(),
        onMove: vi.fn<() => boolean>(() => true),
        onMoveInto: vi.fn<() => void>(),
        onMoveOut: vi.fn<() => void>(),
        onOpenGrouping: vi.fn<() => void>(),
        onOpenNote: vi.fn<() => void>(),
        onOpenShell: vi.fn<() => void>(),
        onOpenSiblings: vi.fn<() => void>(),
        onOwnershipToggle: vi.fn<() => void>(),
        onPresent: vi.fn<() => void>(),
        onRemove: vi.fn<() => void>(),
        onRenameGrouping: vi.fn<() => void>(),
        onReorder: vi.fn<() => void>(),
        onReplaceNote: vi.fn<() => void>(),
        onSetCover: vi.fn<() => void>(),
        parent: undefined,
        photoSize: "small",
        reorderEnabled: true,
        ...overrides,
      };
      return returnValue;
    },
    noteNode = function noteNode(
      id: number,
      noteId: number,
      denomination: string,
    ): DomainTypes.ShowcaseNode {
      return makeShowcaseNode({
        id,
        node_type: "note",
        note: makeNote({
          catalog_number: `C${noteId}`,
          denomination,
          id: noteId,
          images: [
            makeImage({
              localPath: `/api/images/notes/${noteId}/front.jpg`,
              type: "front",
              variant: "thumbnail",
            }),
          ],
          issue_date: "1917",
          updated_at: `rev-${noteId}`,
        }),
        note_id: noteId,
      });
    },
    entryNode = function entryNode(): DomainTypes.ShowcaseNode {
      return makeShowcaseNode({
        entry: makeCatalogEntry({
          catalog_number: "22a",
          denomination: "1 leu",
          issue_date: "1917",
        }),
        id: 20,
        node_type: "catalog_entry",
      });
    },
    renderGrid = function renderGrid(
      properties: GridProperties,
    ): ReturnType<typeof render> {
      return render(() => (
        <MemoryRouter>
          <div class="screen-body" style={{ "overflow-y": "auto" }}>
            <ShowcaseItemsGrid {...properties} />
          </div>
        </MemoryRouter>
      ));
    };

  test("entry cards open the catalog finder through the grid callback", () => {
    expect.hasAssertions();

    const onOpenShell = vi.fn<() => void>(),
      entry = entryNode(),
      view = renderGrid(makeGridProperties({ items: [entry], onOpenShell }));

    fireEvent.click(screen.getByRole("button", { name: /^Pick 22a/ }));

    expect(onOpenShell).toHaveBeenCalledWith(entry);
    view.unmount();
  });

  test("note card renderer forwards the grid open-note callback", () => {
    expect.hasAssertions();

    const onOpenNote = vi.fn<() => void>(),
      note = noteNode(11, 101, "1 leu"),
      grid = makeGridProperties({ onOpenNote }),
      renderNote = showcaseItemsGridCardsModule.renderNoteCard(
        () => grid as never,
        () => note,
      );

    render(() => (
      <MemoryRouter>{renderNote({ grip: "Grip", menu: "Menu" })}</MemoryRouter>
    ));
    fireEvent.click(
      screen.getByRole("button", { name: "Pick C101 · 1917 · 1 leu" }),
    );

    expect(onOpenNote).toHaveBeenCalledWith(note, "front");
  });

  test("moving a note up reorders through the grid callback", () => {
    expect.hasAssertions();

    const onReorder =
        vi.fn<
          (parentId: number | undefined, orderedIds: readonly number[]) => void
        >(),
      first = noteNode(11, 101, "1 leu"),
      second = noteNode(12, 102, "2 lei"),
      parent = makeShowcaseNode({
        id: 5,
        name: "Category",
        node_type: "category",
      }),
      view = renderGrid(
        makeGridProperties({
          items: [first, second],
          onReorder,
          parent,
        }),
      );

    fireEvent.click(
      screen.getAllByRole("button", { name: /^Actions for / })[1],
    );
    fireEvent.click(screen.getByRole("menuitem", { name: "Move up" }));

    expect(onReorder).toHaveBeenCalledWith(5, [12, 11]);

    view.unmount();
  });

  test("drag drops reorder grid notes", () => {
    expect.hasAssertions();

    const onReorder =
        vi.fn<
          (parentId: number | undefined, orderedIds: readonly number[]) => void
        >(),
      first = noteNode(11, 101, "1 leu"),
      second = noteNode(12, 102, "2 lei"),
      view = renderGrid(
        makeGridProperties({
          items: [first, second],
          onReorder,
          parent: undefined,
        }),
      ),
      source = requireElement(
        view.container.querySelector('[data-reorder-node-id="11"]'),
      ),
      target = requireElement(
        view.container.querySelector('[data-reorder-node-id="12"]'),
      ),
      dataTransfer = makeDataTransfer();

    Reflect.set(target, "getBoundingClientRect", () => rect());
    act(() => {
      source.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
    });
    act(() => {
      target.dispatchEvent(
        dragEvent("dragover", {
          clientX: 90,
          clientY: 10,
          dataTransfer,
        }),
      );
    });
    act(() => {
      target.dispatchEvent(
        dragEvent("drop", {
          clientX: 90,
          clientY: 10,
          dataTransfer,
        }),
      );
    });

    expect(onReorder).toHaveBeenCalledWith(undefined, [12, 11]);
    view.unmount();
  });

  test("dragging a note into a grouping calls the grid move callback", () => {
    expect.hasAssertions();

    const onMove = vi.fn<
        (
          sourceId: number,
          parentId: number | undefined,
          position: number,
        ) => Promise<boolean>
      >(async () => true),
      note = noteNode(11, 101, "1 leu"),
      grouping = makeShowcaseNode({
        children: [],
        id: 20,
        name: "Group",
        node_type: "grouping",
      }),
      view = renderGrid(
        makeGridProperties({
          items: [note, grouping],
          onMove,
        }),
      ),
      source = requireElement(
        view.container.querySelector('[data-reorder-node-id="11"]'),
      ),
      target = requireElement(
        view.container.querySelector('[data-reorder-node-id="20"]'),
      ),
      dataTransfer = makeDataTransfer();

    Reflect.set(target, "getBoundingClientRect", () => rect());
    act(() => {
      source.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
    });
    act(() => {
      target.dispatchEvent(
        dragEvent("dragover", {
          clientX: 50,
          clientY: 10,
          dataTransfer,
        }),
      );
    });
    act(() => {
      target.dispatchEvent(
        dragEvent("drop", {
          clientX: 50,
          clientY: 10,
          dataTransfer,
        }),
      );
    });

    expect(onMove).toHaveBeenCalledWith(11, 20, 0);
    view.unmount();
  });

  test("a catalog card on its own opens the finder when clicked", () => {
    expect.hasAssertions();

    const onOpenFinder = vi.fn<() => void>(),
      entry = entryNode();
    render(() => (
      <ShowcaseCatalogCard node={entry} onOpenFinder={onOpenFinder} />
    ));

    fireEvent.click(screen.getByRole("button", { name: /^Pick 22a/ }));

    expect(onOpenFinder).toHaveBeenCalledWith(entry);
  });
});
