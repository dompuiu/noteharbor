/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-magic-numbers, eslint/one-var, eslint/sort-imports, eslint/sort-keys, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style, unicorn-js/name-replacements, unicorn-js/prefer-smaller-scope, unicorn/no-null, unicorn/no-useless-undefined, vitest/max-expects, vitest/padding-around-all -- Focused render coverage composes minimal props for showcase subcomponents and uses literal fixture ids. */
import { createSignal, type ComponentProps } from "solid-js";
import { describe, expect, test, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "../support/solid-testing-library";
import MemoryRouter from "../support/memory-router";
import ShowcaseCategorySection from "../../src/components/showcase-category-section";
import ShowcaseCatalogCard from "../../src/components/showcase-catalog-card";
import ShowcaseFilterRail from "../../src/components/showcase-filter-rail";
import ShowcaseGhostAdd from "../../src/components/showcase-ghost-add";
import ShowcaseGrid from "../../src/components/showcase-grid";
import ShowcaseNotePickerFrame from "../../src/components/showcase-note-picker-frame";
import ShowcaseNameField from "../../src/components/showcase-name-field";
import ShowcaseNotePickerList from "../../src/components/showcase-note-picker-list";
import ShowcasePhotoSizeControl from "../../src/components/showcase-photo-size-control";
import ShowcaseReorderableCell from "../../src/components/showcase-reorderable-cell";
import ShowcaseSiblingTrayBody from "../../src/components/showcase-sibling-tray-body";
import ShowcaseTrayNoteCard from "../../src/components/showcase-tray-note-card";
import bodyParts from "../../src/components/showcase-note-picker-body-parts";
import catalogShellFields from "../../src/components/showcase-catalog-shell-fields";
import catalogShellPreview from "../../src/components/showcase-catalog-shell-preview";
import fixturesModule from "../support/fixtures";
import itemsGridCell from "../../src/components/showcase-items-grid-cell";
import itemsGridMenu from "../../src/components/showcase-items-grid-menu";
import listRows from "../../src/components/showcase-note-picker-list-rows";
import moveDialogParts from "../../src/components/showcase-move-dialog-parts";
import siblingTrayPreview from "../../src/components/showcase-sibling-tray-preview";
import showcasePreviewModule from "../../src/lib/showcase-preview";
import solidHarness from "../support/solid-harness";

type GridActionProperties = ComponentProps<typeof ShowcaseCategorySection>;
type SiblingModel = ComponentProps<typeof siblingTrayPreview>["model"];
const { flushStagedWrites } = solidHarness;

const {
    makeCatalogEntry,
    makeCategory,
    makeCollection,
    makeImage,
    makeNote,
    makeShowcaseNode,
  } = fixturesModule,
  noop = function noop(): void {
    return undefined;
  },
  fakeDecode = async function fakeDecode(): Promise<void> {
    await Promise.resolve();
  },
  makeGridActions = function makeGridActions(): Pick<
    GridActionProperties,
    | "onAdd"
    | "onAddGroupingAfter"
    | "onAddNoteAfter"
    | "onAddShellAfter"
    | "onClearCover"
    | "onEditShell"
    | "onMove"
    | "onOpenGrouping"
    | "onOpenNote"
    | "onOpenShell"
    | "onRemove"
    | "onReorder"
    | "onRename"
    | "onSetCover"
  > {
    return {
      onAdd: vi.fn<() => void>(),
      onAddGroupingAfter: vi.fn<() => void>(),
      onAddNoteAfter: vi.fn<() => void>(),
      onAddShellAfter: vi.fn<() => void>(),
      onClearCover: vi.fn<() => void>(),
      onEditShell: vi.fn<() => void>(),
      onMove: vi.fn<() => boolean>(() => true),
      onOpenGrouping: vi.fn<() => void>(),
      onOpenNote: vi.fn<() => void>(),
      onOpenShell: vi.fn<() => void>(),
      onRemove: vi.fn<() => void>(),
      onRename: vi.fn<() => void>(),
      onReorder: vi.fn<() => void>(),
      onSetCover: vi.fn<() => void>(),
    };
  },
  makePickerList = function makePickerList(
    overrides: Readonly<Record<string, unknown>> = {},
  ): Readonly<Record<string, unknown>> {
    return {
      handleListKeyDown: noop,
      registerRowElement: noop,
      registerThumbElement: noop,
      rowVirtualizer: { measureElement: noop },
      thumbPreview: undefined,
      totalSize: 0,
      useVirtualList: false,
      virtualRows: [],
      ...overrides,
    };
  },
  makePickListProperties = function makePickListProperties(
    overrides: Readonly<Record<string, unknown>> = {},
  ): Parameters<typeof listRows.rowsPickerContentFor>[0] {
    return {
      addedIds: new Set<number>(),
      availableCount: 1,
      catalogFinder: false,
      list: makePickerList(),
      listRef: { current: null },
      loading: false,
      loadError: "",
      notesCount: 1,
      onHidePreview: vi.fn<() => void>(),
      onSetActiveRow: vi.fn<() => void>(),
      onShowPreview: vi.fn<() => void>(),
      onToggle: vi.fn<() => void>(),
      selectedIds: new Set<number>(),
      visible: [makeNote({ id: 1 })],
      ...overrides,
    } as unknown as Parameters<typeof listRows.rowsPickerContentFor>[0];
  },
  pickerModeScenario = async function pickerModeScenario(): Promise<void> {
    const onModeChange = vi.fn<(mode: string) => void>();

    render(() => (
      <bodyParts.PickerModeToggle mode="notes" onModeChange={onModeChange} />
    ));

    const group = screen.getByRole("group", { name: "Add notes as" });

    expect(screen.getByRole("button", { name: "Notes" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    fireEvent.click(screen.getByRole("button", { name: "Catalog entries" }));
    fireEvent.click(screen.getByRole("button", { name: "Notes" }));

    await waitFor(() => {
      expect(onModeChange).toHaveBeenNthCalledWith(1, "catalog");
    });
    expect(onModeChange).toHaveBeenNthCalledWith(2, "notes");
    expect(group).toBeInTheDocument();
  },
  pickerNoticeScenario = function pickerNoticeScenario(): void {
    render(() => <bodyParts.PickerNotice notice="Added two notes." />);

    expect(screen.getByRole("status")).toHaveTextContent("Added two notes.");
  },
  pickerListErrorScenario = function pickerListErrorScenario(): void {
    const onClose = vi.fn<() => void>();

    render(() => (
      <ShowcaseNotePickerList
        addedIds={new Set<number>()}
        availableCount={0}
        catalogFinder={false}
        list={makePickerList() as never}
        listRef={{ current: null }}
        loadError="Could not load notes."
        loading={false}
        notesCount={0}
        onHidePreview={noop}
        onSetActiveRow={noop}
        onShowPreview={noop}
        onToggle={noop}
        selectedIds={new Set<number>()}
        visible={[]}
      />
    ));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Could not load notes.",
    );
    expect(onClose).not.toHaveBeenCalled();
  },
  pickerListRowsPreviewScenario =
    function pickerListRowsPreviewScenario(): void {
      const properties = makePickListProperties({
          list: makePickerList({
            thumbPreview: { noteId: 1, offsetY: 12 },
          }),
        }),
        row = listRows.createNoteRow(properties),
        { container } = render(() =>
          listRows.rowsPickerContentFor(properties, row),
        ),
        wrapper = container.querySelector(".showcase-note-row")?.parentElement;

      expect(container.querySelector(".showcase-note-row")).not.toBeNull();
      expect(wrapper).toHaveStyle({ position: "relative", "z-index": "10" });
    },
  pickerFrameScenario = function pickerFrameScenario(): void {
    render(() => (
      <ShowcaseNotePickerFrame
        ariaLabel="Add notes"
        embedded={false}
        onClose={noop}
        panelRef={{ current: null }}
        subtitle="Pick library notes"
        title="Add notes"
      >
        <p>Body content</p>
      </ShowcaseNotePickerFrame>
    ));

    expect(
      screen.getByRole("dialog", { name: "Add notes" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Body content")).toBeInTheDocument();
  },
  moveDialogPartsScenario = function moveDialogPartsScenario(): void {
    const onClose = vi.fn<() => void>();

    render(() => (
      <moveDialogParts.MoveDialogActions
        onClose={onClose}
        saving={false}
        selected={{
          depth: 0,
          disabled: false,
          id: 1,
          kind: "Category",
          name: "Summer",
          why: "",
        }}
      />
    ));

    expect(screen.getByRole("button", { name: "Move" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  },
  ghostAddScenario = function ghostAddScenario(): void {
    const onClick = vi.fn<() => void>();

    render(() => (
      <ShowcaseGhostAdd
        ariaLabel="Add note"
        label="Add a note"
        onClick={onClick}
      />
    ));

    const button = screen.getByRole("button", { name: "Add note" });

    expect(button).not.toHaveAttribute("aria-describedby");
    expect(button).toHaveTextContent("Add a note");
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  },
  photoSizeScenario = function photoSizeScenario(): void {
    const onChange = vi.fn<(value: string) => void>(),
      onArrowDown = vi.fn<() => void>();

    render(() => (
      <ShowcasePhotoSizeControl
        onChange={onChange}
        onArrowDown={onArrowDown}
        value="small"
      />
    ));

    fireEvent.click(screen.getByRole("radio", { name: "Large" }));
    fireEvent.keyDown(screen.getByRole("group", { name: "Photo size" }), {
      key: "ArrowDown",
    });

    expect(onChange).toHaveBeenCalledWith("large");
    expect(onArrowDown).toHaveBeenCalledTimes(1);
  },
  gridDefaultScenario = function gridDefaultScenario(): void {
    const gridReference = vi.fn<(element: LockedHTMLElement | null) => void>();

    render(() => (
      <ShowcaseGrid gridRef={gridReference}>
        <span>Card</span>
      </ShowcaseGrid>
    ));

    const grid = screen.getByTestId("showcase-grid");

    expect(grid).toHaveClass("showcase-grid");
    expect(grid).not.toHaveAttribute("data-catalog-layout");
    expect(grid).toHaveAttribute("data-photo-size", "small");
    expect(grid).toHaveStyle({ "--showcase-card-min": "200px" });
    expect(gridReference).toHaveBeenCalledWith(grid);
  },
  gridCustomScenario = function gridCustomScenario(): void {
    render(() => (
      <ShowcaseGrid
        catalogLayout="rail"
        elementClass="custom-grid"
        size="large"
        virtualized
      >
        <span>Card</span>
      </ShowcaseGrid>
    ));

    const grid = screen.getByTestId("showcase-grid");

    expect(grid).toHaveClass("showcase-grid", "custom-grid");
    expect(grid).toHaveAttribute("data-catalog-layout", "rail");
    expect(grid).toHaveAttribute("data-photo-size", "large");
    expect(grid).toHaveAttribute("data-showcase-virtual-grid", "true");
  },
  filterRailScenario = function filterRailScenario(): void {
    const onFocusFirstCard = vi.fn<() => void>();

    render(() => (
      <ShowcaseFilterRail
        cardFilter="all"
        catalogLayout="labels"
        levelTotals={{
          complete: false,
          owned: 2,
          seen: 1,
          total: 4,
          unseen: 1,
        }}
        meterAria={{ "aria-label": "Owned cards", role: "progressbar" }}
        onChangeCardFilter={noop}
        onChangeCatalogLayout={noop}
        onChangePhotoSize={noop}
        onFocusFirstCard={onFocusFirstCard}
        onOpenPresentation={noop}
        ownedPercent={50}
        photoSize="small"
        slideshowReady={false}
        slideshowTitle="Open slideshow"
      />
    ));

    fireEvent.keyDown(screen.getByRole("group", { name: "Card layout" }), {
      key: "ArrowDown",
    });
    fireEvent.keyDown(screen.getByRole("group", { name: "Photo size" }), {
      key: "ArrowDown",
    });

    expect(screen.getByText("2 of 4 owned")).toBeInTheDocument();
    expect(onFocusFirstCard).toHaveBeenCalledTimes(2);
  },
  catalogShellFieldsScenario = function catalogShellFieldsScenario(): void {
    const onIssueDateChange = vi.fn<(value: string) => void>(),
      firstFieldRef = { current: null as HTMLInputElement | null };

    render(() => (
      <catalogShellFields.CatalogFieldsColumn
        catalogs="22a"
        denomination="1 leu"
        editing={false}
        firstFieldRef={firstFieldRef}
        issueDate="1917"
        notes=""
        onCatalogsChange={noop}
        onDenominationChange={noop}
        onIssueDateChange={onIssueDateChange}
        onNotesChange={noop}
        onSourceChange={noop}
        source=""
      />
    ));

    fireEvent.input(screen.getByLabelText("Issue date"), {
      target: { value: "1918" },
    });

    expect(onIssueDateChange).toHaveBeenCalledWith("1918");
    expect(firstFieldRef.current).toBe(
      screen.getByLabelText("Catalog numbers"),
    );
  },
  categorySectionScenario =
    async function categorySectionScenario(): Promise<void> {
      const onMoveUp = vi.fn<(node: unknown) => void>(),
        actions = makeGridActions(),
        category = makeShowcaseNode({
          children: [],
          id: 10,
          name: "Summer",
          node_type: "category",
        });

      render(() => (
        <MemoryRouter>
          <ShowcaseCategorySection
            {...actions}
            canMoveUp
            category={category}
            onMoveUp={onMoveUp}
            photoSize="small"
          />
        </MemoryRouter>
      ));

      fireEvent.click(
        screen.getByRole("button", { name: "Actions for Summer" }),
      );
      fireEvent.click(await screen.findByRole("menuitem", { name: "Move up" }));

      expect(onMoveUp).toHaveBeenCalledWith(category);
    },
  trayCardNoImageScenario = function trayCardNoImageScenario(): void {
    render(() => (
      <ShowcaseTrayNoteCard.TrayNoteCard
        collections={[]}
        note={makeNote({ images: [] })}
      />
    ));

    expect(screen.getByText("No image")).toBeInTheDocument();
  },
  siblingTrayBodyScenario = function siblingTrayBodyScenario(): void {
    const [siblings, setSiblings] = createSignal<
        readonly ReturnType<typeof makeNote>[]
      >([]),
      properties = {
        collections: [makeCollection({ id: 1, name: "Alpha" })],
        error: "",
        inShowcase: new Set<number>(),
        loading: false,
        note: makeNote({ id: 1 }),
        onOpenCurrentImage: noop,
        onOpenSiblingPhoto: noop,
        onRetry: noop,
        onSelect: noop,
        selectedId: undefined,
      };

    render(() => (
      <ShowcaseSiblingTrayBody {...properties} siblings={siblings()} />
    ));

    expect(screen.getByText("No siblings found.")).toBeInTheDocument();
    setSiblings([makeNote({ id: 2, serial: "A.1" })]);
    flushStagedWrites();
    expect(screen.getByText("A.1")).toBeInTheDocument();
    setSiblings([makeNote({ id: 3, serial: "B.1" })]);
    flushStagedWrites();
    expect(screen.getByText("B.1")).toBeInTheDocument();
  },
  catalogShellPreviewScenario = function catalogShellPreviewScenario(): void {
    render(() => (
      <catalogShellPreview.CatalogPreviewColumn
        editing={false}
        entryCount={1}
        parentLabel="Summer"
        preview={makeCatalogEntry({ catalog_number: "25d", notes: "Find it" })}
        previewIdentity="25d"
      />
    ));

    expect(
      screen.getByText("1 placeholder will be added to Summer."),
    ).toBeInTheDocument();
    expect(screen.getByText("Find it")).toBeInTheDocument();
  },
  catalogCardRailScenario = function catalogCardRailScenario(): void {
    const note = makeNote({
        catalog_number: "22a",
        denomination: "1 leu",
        id: 101,
        images: [],
        issue_date: "1917",
        notes: "Rare overprint",
        owned: true,
      }),
      node = makeShowcaseNode({
        id: 20,
        node_type: "note",
        note,
        note_id: 101,
      }),
      { container } = render(() => (
        <ShowcaseCatalogCard layout="rail" node={node} />
      ));

    expect(container.querySelector(".showcase-card--rail")).not.toBeNull();
    expect(screen.getByText("Rare overprint")).toBeInTheDocument();
  },
  reorderableCellScenario = function reorderableCellScenario(): void {
    const clear = vi.fn<() => void>();

    render(() => (
      <ShowcaseReorderableCell
        label="Card"
        nodeId={5}
        reorder={{
          clear,
          draggedId: undefined,
          drawerId: undefined,
          dropTarget: undefined,
          handleDragLeave: noop,
          handleDragOver: noop,
          handleDragStart: noop,
          handleDrop: noop,
        }}
        title="Card title"
      >
        <span>Card body</span>
      </ShowcaseReorderableCell>
    ));

    const cell = document.querySelector(".showcase-reorder-cell");

    expect(cell).not.toBeNull();
    expect(screen.getByText("Card body")).toBeInTheDocument();
    expect(screen.getByText("Card title")).toBeInTheDocument();
    if (cell) {
      fireEvent.dragEnd(cell);
    }
    expect(clear).toHaveBeenCalledTimes(1);
  },
  itemsGridMenuScenario =
    async function itemsGridMenuScenario(): Promise<void> {
      const onReorder = vi.fn<() => void>(),
        first = makeShowcaseNode({
          id: 1,
          name: "First",
          node_type: "grouping",
        }),
        second = makeShowcaseNode({
          id: 2,
          name: "Second",
          node_type: "grouping",
        }),
        parent = makeShowcaseNode({
          id: 10,
          name: "Summer",
          node_type: "category",
        }),
        actions = makeGridActions(),
        grid = {
          ...actions,
          canDuplicate: false,
          catalogLayout: "labels",
          items: [first, second],
          onRenameGrouping: vi.fn<() => void>(),
          onReorder,
          parent,
          photoSize: "small",
          reorderEnabled: true,
        };

      render(() => (
        <MemoryRouter>
          {itemsGridMenu.showcaseNodeMenu(grid, first, { isGrouping: true })}
        </MemoryRouter>
      ));

      fireEvent.click(
        screen.getByRole("button", { name: "Actions for First" }),
      );
      fireEvent.click(
        await screen.findByRole("menuitem", { name: "Move down" }),
      );

      await waitFor(() => {
        expect(onReorder).toHaveBeenCalledWith(10, [2, 1]);
      });
    },
  itemsGridMenuGuardScenario =
    async function itemsGridMenuGuardScenario(): Promise<void> {
      const onReorder = vi.fn<() => void>(),
        first = makeShowcaseNode({
          id: 1,
          name: "First",
          node_type: "grouping",
        }),
        second = makeShowcaseNode({
          id: 2,
          name: "Second",
          node_type: "grouping",
        }),
        items = [first, second],
        actions = makeGridActions(),
        grid = {
          ...actions,
          canDuplicate: false,
          catalogLayout: "labels",
          items,
          onRenameGrouping: vi.fn<() => void>(),
          onReorder,
          parent: makeShowcaseNode({
            id: 10,
            name: "Summer",
            node_type: "category",
          }),
          photoSize: "small",
          reorderEnabled: true,
        };

      render(() => (
        <MemoryRouter>
          {itemsGridMenu.showcaseNodeMenu(grid, first, { isGrouping: true })}
        </MemoryRouter>
      ));

      fireEvent.click(
        screen.getByRole("button", { name: "Actions for First" }),
      );
      const moveDown = await screen.findByRole("menuitem", {
        name: "Move down",
      });

      items.pop();
      fireEvent.click(moveDown);
      expect(onReorder).not.toHaveBeenCalled();
    },
  itemsGridCellScenario = function itemsGridCellScenario(): void {
    const node = makeShowcaseNode({
        id: 77,
        node_type: "note",
        note: makeNote({ id: 7 }),
      }),
      actions = makeGridActions(),
      reorderActions = {
        clear: noop,
        handleDragLeave: noop,
        handleDragOver: noop,
        handleDragStart: noop,
        handleDrawerDragOver: noop,
        handleDrawerDrop: noop,
        handleDrawerIntoDragOver: noop,
        handleDrawerIntoDrop: noop,
        handleDrawerSurfaceDragOver: noop,
        handleDrawerSurfaceDrop: noop,
        handleDrop: noop,
      },
      reorder = {
        ...reorderActions,
        actions: reorderActions,
        draggedId: undefined,
        drawerId: undefined,
        drawerTarget: undefined,
        dropTarget: undefined,
        springId: undefined,
      },
      grid = {
        ...actions,
        canDuplicate: false,
        catalogLayout: "labels",
        items: [node],
        onRenameGrouping: vi.fn<() => void>(),
        onReorder: noop,
        parent: undefined,
        photoSize: "small",
        reorderEnabled: false,
      },
      renderItem = itemsGridCell.renderGridItem({
        actions: reorderActions,
        grid,
        reorder,
      });

    render(() => <MemoryRouter>{renderItem(node)}</MemoryRouter>);

    expect(
      document.querySelector('[data-reorder-node-id="77"]'),
    ).not.toBeNull();
  },
  nameFieldActionFallbackScenario =
    function nameFieldActionFallbackScenario(): void {
      const onDelete = vi.fn<(suggestion: unknown) => void>(),
        unplaced = makeCategory({
          id: 9,
          name: "Unplaced",
          showcase_count: 0,
        }),
        malformed = makeCategory({
          id: 10,
          name: "Malformed",
          showcase_count: -1,
        });

      render(() => (
        <ShowcaseNameField
          label="Category name"
          onChange={noop}
          onDelete={onDelete}
          suggestions={[unplaced, malformed]}
          value=""
        />
      ));

      fireEvent.click(screen.getByRole("combobox", { name: "Category name" }));

      expect(
        screen.getByRole("option", { name: "Malformed" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", {
          name: "Delete Unplaced from the category pool",
        }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("button", {
          name: "Delete Malformed from the category pool",
        }),
      ).not.toBeInTheDocument();
    },
  siblingPreviewScenario = function siblingPreviewScenario(): void {
    class CompleteImage extends EventTarget {
      public complete = true;
      public decoding = "";
      public fetchPriority = "";
      public naturalWidth = 10;
      public src = "";

      public decode = fakeDecode;
    }
    vi.stubGlobal("Image", CompleteImage);

    const note = makeNote({
        id: 201,
        images: [
          makeImage({
            localPath: "/front-full.jpg",
            type: "front",
            variant: "full",
          }),
          makeImage({
            localPath: "/front-thumb.jpg",
            type: "front",
            variant: "thumbnail",
          }),
        ],
      }),
      items = showcasePreviewModule.getSiblingPreviewItems([note]),
      [item] = items;

    const model = {
        interaction: {
          panelReference: { current: null },
          replaceButtonReference: { current: null },
          replacing: false,
          selectSibling: noop,
          selectedId: undefined,
          setReplacing: noop,
          setSelectedId: noop,
          titleId: "tray-title",
        },
        note: undefined,
        preview: {
          closePreview: noop,
          jumpPreview: noop,
          openPreview: noop,
          previewIndex: 0,
          previewItem: item,
          selectPreviewSide: noop,
          stepPreview: noop,
        },
        properties: {
          collections: [makeCollection({ id: 1, name: "Alpha" })],
          node: makeShowcaseNode({
            id: 5,
            node_type: "note",
            note,
            note_id: note.id,
          }),
          onClose: noop,
        },
        resources: {
          previewItems: items,
          siblings: {
            data: [note],
            error: "",
            loading: false,
            reload: noop,
            reloadToken: 0,
          },
        },
      } as unknown as SiblingModel,
      SiblingPreviewPopover = siblingTrayPreview;

    render(() => <SiblingPreviewPopover model={model} />);

    expect(screen.getByRole("dialog")).toHaveAttribute(
      "aria-labelledby",
      screen.getByRole("heading", { name: item.noteLabel }).id,
    );
    expect(screen.getByRole("img", { name: item.alt })).toBeInTheDocument();
  };

describe("showcase coverage g4 rendered components", () => {
  test("picker mode toggle switches both modes", async () => {
    expect.hasAssertions();

    await pickerModeScenario();
  });

  test("picker notice renders its live status text", () => {
    expect.hasAssertions();

    pickerNoticeScenario();
  });

  test("picker list shows a load error alert", () => {
    expect.hasAssertions();

    pickerListErrorScenario();
  });

  test("plain picker rows lift the previewed row", () => {
    expect.hasAssertions();

    pickerListRowsPreviewScenario();
  });

  test("picker frame renders the standalone modal shell", () => {
    expect.hasAssertions();

    pickerFrameScenario();
  });

  test("move dialog actions submit and cancel", () => {
    expect.hasAssertions();

    moveDialogPartsScenario();
  });

  test("ghost add omits described-by without a hint", () => {
    expect.hasAssertions();

    ghostAddScenario();
  });

  test("photo size control changes and handles arrow keys", () => {
    expect.hasAssertions();

    photoSizeScenario();
  });

  test("grid defaults omit layout and expose the base class", () => {
    expect.hasAssertions();

    gridDefaultScenario();
  });

  test("grid overrides expose custom class, layout, size, and virtualization", () => {
    expect.hasAssertions();

    gridCustomScenario();
  });

  test("filter rail focuses the first card from both controls", () => {
    expect.hasAssertions();

    filterRailScenario();
  });

  test("catalog shell fields forward issue date edits", () => {
    expect.hasAssertions();

    catalogShellFieldsScenario();
  });

  test("category section moves up from the header menu", async () => {
    expect.hasAssertions();

    await categorySectionScenario();
  });

  test("tray card falls back to a no-image label", () => {
    expect.hasAssertions();

    trayCardNoImageScenario();
  });

  test("sibling tray body handles empty and populated sibling lists", () => {
    expect.hasAssertions();

    siblingTrayBodyScenario();
  });

  test("catalog shell preview names its parent label", () => {
    expect.hasAssertions();

    catalogShellPreviewScenario();
  });

  test("catalog card rail renders note text", () => {
    expect.hasAssertions();

    catalogCardRailScenario();
  });

  test("reorderable cell renders plain children and drag-end clears", () => {
    expect.hasAssertions();

    reorderableCellScenario();
  });

  test("grid node menu moves an item down", async () => {
    expect.hasAssertions();

    await itemsGridMenuScenario();
  });

  test("grid cell renderer renders a note node", () => {
    expect.hasAssertions();

    itemsGridCellScenario();
  });

  test("name field drops the option action when delete is removed", () => {
    expect.hasAssertions();

    nameFieldActionFallbackScenario();
  });

  test("grid node menu ignores moves after its items shrink", async () => {
    expect.hasAssertions();

    await itemsGridMenuGuardScenario();
  });

  test("sibling preview popover reads its alt from the preview item", () => {
    expect.hasAssertions();

    siblingPreviewScenario();
  });
});
