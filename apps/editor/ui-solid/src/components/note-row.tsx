/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, typescript/prefer-readonly-parameter-types, unicorn/no-null -- Note row owns every cell kind, drag feedback, and stable row handlers. */
import {
  For,
  Show,
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  untrack,
} from "solid-js";
import ActionsMenu from "./actions-menu";
import type ActionsMenuTypes from "./actions-menu.types";
import type DomainTypes from "../types/domain";
import type { JSX } from "@solidjs/web";
import NullableReference from "../lib/nullable-reference";
import type TableViewTypes from "../types/table-view";
import TagsCell from "./tags-cell";
import imagePreloadCacheModule from "../lib/image-preload-cache";
import noteRowModelModule from "../lib/note-row-model";
import performanceRowsModule from "../lib/performance-rows";
import tableCellsModule from "../lib/table-cells";
import tableColumnsModule from "../lib/table-columns";
import textValue from "../lib/text";

interface NoteRowProperties {
  readonly canInsert?: boolean;
  readonly canMove: boolean;
  readonly canMoveDown: boolean;
  readonly canMoveUp: boolean;
  readonly canReorder: boolean;
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly dropPlacement: () => TableViewTypes.DropPlacement | undefined;
  readonly findMarks: () =>
    | Readonly<Record<string, readonly string[]>>
    | undefined;
  readonly handlers: TableViewTypes.RowHandlers &
    TableViewTypes.DragRowHandlers;
  readonly index: number;
  readonly isActive: () => boolean;
  readonly isDragging: () => boolean;
  readonly isFindCurrent: () => boolean;
  readonly isSelected: () => boolean;
  readonly model: () => TableViewTypes.NoteRowModel | undefined;
  readonly note: DomainTypes.Note;
  readonly reorderRail: boolean;
  readonly showGutter: boolean;
  readonly thumbnailsPaused?: boolean;
  readonly totalColumnCount: number;
}

interface RowRenderSignature {
  readonly active: boolean;
  readonly canInsert: boolean;
  readonly canMove: boolean;
  readonly canMoveDown: boolean;
  readonly canMoveUp: boolean;
  readonly canReorder: boolean;
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly dragging: boolean;
  readonly dropPlacement: TableViewTypes.DropPlacement | undefined;
  readonly findCurrent: boolean;
  readonly findMarks: Readonly<Record<string, readonly string[]>> | undefined;
  readonly handlers: TableViewTypes.RowHandlers &
    TableViewTypes.DragRowHandlers;
  readonly index: number;
  readonly model: TableViewTypes.NoteRowModel | undefined;
  readonly note: DomainTypes.Note;
  readonly reorderRail: boolean;
  readonly selected: boolean;
  readonly showGutter: boolean;
  readonly totalColumnCount: number;
}

interface RowCellProperties {
  readonly column: DomainTypes.TableColumn;
  readonly handlers: TableViewTypes.RowHandlers &
    TableViewTypes.DragRowHandlers;
  readonly isSelected: () => boolean;
  readonly model: () => TableViewTypes.NoteRowModel;
  readonly note: () => DomainTypes.Note;
  readonly noteLabel: () => string;
  readonly props: NoteRowProperties;
  readonly rowMarks: () => Readonly<Record<string, readonly string[]>>;
}

interface ThumbnailWrapProperties {
  readonly handlers: RowCellProperties["handlers"];
  readonly noteId: number;
  readonly noteLabel: () => string;
  readonly onError: () => void;
  readonly paused: boolean;
  readonly source: () => string | undefined;
}

type RowCellComponent = (properties: RowCellProperties) => JSX.Element;
type ActionsMenuItem = ActionsMenuTypes["ActionsMenuItem"];

const { noteRowLabel } = noteRowModelModule,
  { highlightTerms } = tableCellsModule,
  { gradeTier, noteField } = tableColumnsModule,
  thumbnailClassName = function thumbnailClassName(isLoaded: boolean): string {
    if (isLoaded) {
      return "table-thumb table-thumb--loaded";
    }
    return "table-thumb";
  },
  absentActionsMenuHandleReference =
    new NullableReference<TableViewTypes.ActionsMenuHandle>(),
  absentActionsMenuHandle = absentActionsMenuHandleReference.current,
  resolveRowClassName = function resolveRowClassName(options: {
    readonly isActive: boolean;
    readonly isDragging: boolean;
    readonly isFindCurrent: boolean;
    readonly isFocusWithin: boolean;
    readonly isSelected: boolean;
    readonly isZebra: boolean;
    readonly showGutter: boolean;
  }): string {
    const states: [boolean, string][] = [
      [options.isZebra, "table-row-link--zebra"],
      [options.isDragging, "table-row-link--dragging"],
      [options.isSelected, "table-row-link--selected"],
      [options.isActive, "table-row-link--active"],
      [options.isFindCurrent, "table-row-link--find-current"],
      [options.isFocusWithin, "table-row-link--focus-within"],
      [options.showGutter, "table-row-link--with-gutter"],
    ];
    return [
      "table-row-link",
      ...states.filter(([isOn]) => isOn).map(([, name]) => name),
    ].join(" ");
  },
  resolveAriaCurrent = function resolveAriaCurrent(
    isFindCurrent: boolean,
  ): "true" | undefined {
    if (isFindCurrent) {
      return "true";
    }
    return undefined;
  },
  resolveAriaKeyshortcuts = function resolveAriaKeyshortcuts(
    isReorderRail: boolean,
  ): string | undefined {
    if (isReorderRail) {
      return "Alt+ArrowUp Alt+ArrowDown";
    }
    return undefined;
  },
  resolveDraggable = function resolveDraggable(
    canReorder: boolean,
  ): "true" | "false" {
    if (canReorder) {
      return "true";
    }
    return "false";
  },
  mergeRowMarks = function mergeRowMarks(
    findMarks: Readonly<Record<string, readonly string[]>> | undefined,
    marks: Readonly<Record<string, readonly string[]>>,
  ): Record<string, readonly string[]> {
    if (!findMarks || Object.keys(findMarks).length === 0) {
      return marks;
    }
    const merged = { ...marks };
    for (const [key, terms] of Object.entries(findMarks)) {
      const next = new Set(merged[key]);
      for (const term of terms) {
        next.add(term);
      }
      merged[key] = [...next];
    }
    return merged;
  },
  cellAttributes = function cellAttributes(
    model: TableViewTypes.NoteRowModel,
    column: DomainTypes.TableColumn,
  ): TableViewTypes.StickyCellAttributes {
    return model.cells.get(column.key) ?? {};
  },
  DragHandleDots = function DragHandleDots(): JSX.Element {
    return (
      <span aria-hidden="true" class="drag-handle-dots">
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
      </span>
    );
  },
  TableDropPlaceholderRow = function TableDropPlaceholderRow(properties: {
    readonly totalColumnCount: number;
  }): JSX.Element {
    return (
      <tr aria-hidden="true" class="table-drop-placeholder-row">
        <td
          class="table-drop-placeholder-cell"
          colspan={properties.totalColumnCount}
        >
          <span class="table-drop-placeholder-line" />
        </td>
      </tr>
    );
  },
  stopCellClick = function stopCellClick(
    event: LockedDOMMouseEvent<LockedHTMLTableCellElement>,
  ): void {
    event.stopPropagation();
  },
  stopButtonClick = function stopButtonClick(
    event: LockedDOMMouseEvent<LockedHTMLButtonElement>,
  ): void {
    event.stopPropagation();
  },
  DenominationContent = function DenominationContent(properties: {
    readonly marks: readonly string[] | undefined;
    readonly note: DomainTypes.Note;
  }): JSX.Element {
    return (
      <Show
        when={textValue(properties.note.denomination).trim().length > 0}
        fallback={<span class="muted">-</span>}
      >
        <Show
          when={(properties.note.url ?? "").length > 0}
          fallback={highlightTerms(
            properties.note.denomination,
            properties.marks,
          )}
        >
          <a
            draggable="false"
            href={properties.note.url}
            onClick={(
              event: LockedDOMMouseEvent<LockedHTMLAnchorElement>,
            ): void => {
              event.stopPropagation();
            }}
            rel="noreferrer"
            target="_blank"
          >
            {highlightTerms(properties.note.denomination, properties.marks)}
          </a>
        </Show>
      </Show>
    );
  },
  GradeContent = function GradeContent(properties: {
    readonly grade: string;
    readonly marks: readonly string[] | undefined;
  }): JSX.Element {
    return (
      <Show
        when={properties.grade.length > 0}
        fallback={<span class="muted">-</span>}
      >
        <span
          class={["table-grade", `table-grade--${gradeTier(properties.grade)}`]}
        >
          {highlightTerms(properties.grade, properties.marks)}
        </span>
      </Show>
    );
  },
  rowMenuItems = function rowMenuItems(
    properties: RowCellProperties,
  ): readonly ActionsMenuItem[] {
    const { handlers } = properties,
      note = (): DomainTypes.Note => properties.note(),
      items: ActionsMenuItem[] = [
        {
          icon: "open",
          key: "open",
          label: "Open",
          onSelect: (): void => {
            handlers.onOpenNote(note().id);
          },
        },
        {
          icon: "edit",
          key: "edit",
          label: "Edit",
          onSelect: (): void => {
            handlers.onEditNote(note().id);
          },
          shortcut: "e",
        },
        {
          icon: "copy",
          key: "copy",
          label: "Copy details",
          onSelect: (): void => {
            handlers.onCopyNote(note());
          },
          shortcut: "c",
        },
      ];
    if (properties.props.canInsert !== false) {
      items.push({
        icon: "insert",
        key: "insert",
        label: "Insert note below",
        onSelect: (): void => {
          handlers.onInsertNoteAfter(note().id);
        },
        shortcut: "a",
      });
    }
    if ((note().url ?? "").length > 0) {
      items.push({
        href: note().url,
        icon: "source",
        key: "source",
        label: "Open source",
      });
    }
    if (properties.props.canMove) {
      items.push({
        icon: "move",
        key: "move",
        label: "Move to…",
        onSelect: (): void => {
          handlers.onMoveNote(note().id);
        },
      });
    }
    if (properties.props.canReorder) {
      items.push(
        {
          disabled: !properties.props.canMoveUp,
          icon: "arrow-up",
          key: "move-up",
          label: "Move up",
          onSelect: (): void => {
            handlers.onReorderNote(note().id, -1);
          },
        },
        {
          disabled: !properties.props.canMoveDown,
          icon: "arrow-down",
          key: "move-down",
          label: "Move down",
          onSelect: (): void => {
            handlers.onReorderNote(note().id, 1);
          },
        },
      );
    }
    items.push({
      danger: true,
      icon: "delete",
      key: "delete",
      label: "Delete",
      onSelect: (): void => {
        handlers.onDeleteNote(note().id);
      },
      separated: true,
      shortcut: "d",
    });
    return items;
  },
  styleTextFor = function styleTextFor(
    style: Readonly<Record<string, string | number>>,
  ): string {
    let styleText = "";
    for (const [key, value] of Object.entries(style)) {
      styleText += `${key}:${value};`;
    }
    return styleText;
  },
  setCellAttribute = function setCellAttribute(
    element: LockedHTMLTableCellElement,
    name: "class" | "style",
    value: string | undefined,
  ): void {
    if (value === undefined || value.length === 0) {
      if (element.getAttribute(name) !== null) {
        element.removeAttribute(name);
      }
      return;
    }
    if (element.getAttribute(name) !== value) {
      element.setAttribute(name, value);
    }
  },
  applyCellAttributes = function applyCellAttributes(
    element: LockedHTMLTableCellElement,
    attributes: TableViewTypes.StickyCellAttributes,
  ): void {
    const { elementClass, style } = attributes;
    if ((elementClass ?? "") !== element.className) {
      setCellAttribute(element, "class", elementClass);
    }
    if (style === undefined) {
      setCellAttribute(element, "style", undefined);
    } else {
      setCellAttribute(element, "style", styleTextFor(style));
    }
  },
  applyRowCellAttributes = function applyRowCellAttributes(
    row: LockedHTMLTableRowElement,
    columns: readonly DomainTypes.TableColumn[],
    model: TableViewTypes.NoteRowModel,
  ): void {
    const { cells } = row;
    for (const [index, column] of columns.entries()) {
      const cell = cells.item(index);
      if (cell !== null) {
        applyCellAttributes(cell, cellAttributes(model, column));
      }
    }
  },
  ActionsCell = function ActionsCell(
    properties: RowCellProperties,
  ): JSX.Element {
    const items = (): readonly ActionsMenuItem[] => rowMenuItems(properties);
    return (
      <td>
        <ActionsMenu
          items={items()}
          label={`Actions for ${properties.noteLabel()}`}
          onHandle={(handle): void => {
            properties.handlers.onActionsRef(
              properties.note().id,
              handle ?? absentActionsMenuHandle,
            );
          }}
          shortcut="o"
        />
      </td>
    );
  },
  ThumbnailWrap = function ThumbnailWrap(
    properties: Readonly<ThumbnailWrapProperties>,
  ): JSX.Element {
    // Rows mounted during a scroll defer their first image request.
    // Already loaded rows keep their image when scrolling starts again.
    // Preloaded lookahead thumbnails can render before the idle pause lifts.
    const pausedAtMount = untrack(() => properties.paused),
      isPreloaded =
        pausedAtMount &&
        imagePreloadCacheModule.getPreloadedImage({
          cache: "thumbnail",
          source: untrack(() => properties.source()),
        }) !== undefined,
      [hasStarted, setHasStarted] = createSignal<boolean>(
        !pausedAtMount || isPreloaded,
      ),
      [isLoaded, setIsLoaded] = createSignal(false),
      sourceFor = function sourceFor(): string | undefined {
        if (hasStarted()) {
          return properties.source();
        }
        return undefined;
      };
    let registeredElement: LockedHTMLSpanElement | null = null;
    createEffect(
      () => properties.paused,
      (isPaused): void => {
        if (!isPaused) {
          setHasStarted(true);
        }
      },
    );
    onCleanup((): void => {
      if (registeredElement) {
        properties.handlers.onThumbElementRelease(
          properties.noteId,
          registeredElement,
        );
      }
    });
    return (
      <span
        class="table-thumb-wrap"
        onBlur={(event: LockedDOMFocusEvent): void => {
          if (
            !(event.relatedTarget instanceof Node) ||
            !event.currentTarget.contains(event.relatedTarget)
          ) {
            properties.handlers.onThumbLeave(properties.noteId);
          }
        }}
        onFocus={(): void => {
          properties.handlers.onThumbEnter(properties.noteId);
        }}
        onMouseEnter={(): void => {
          properties.handlers.onThumbEnter(properties.noteId);
        }}
        onMouseLeave={(): void => {
          properties.handlers.onThumbLeave(properties.noteId);
        }}
        ref={(element: LockedHTMLSpanElement | null): void => {
          registeredElement = element;
          properties.handlers.onThumbElement(properties.noteId, element);
        }}
      >
        <img
          alt={`${properties.noteLabel()} front`}
          class={thumbnailClassName(isLoaded())}
          decoding="async"
          loading="lazy"
          onError={(): void => {
            properties.onError();
          }}
          onLoad={(): void => {
            setIsLoaded(true);
          }}
          src={sourceFor()}
        />
        <Show when={!isLoaded()}>
          <span aria-hidden="true" class="table-thumb-placeholder" />
        </Show>
      </span>
    );
  },
  ThumbnailCell = function ThumbnailCell(
    properties: RowCellProperties,
  ): JSX.Element {
    const [failedSource, setFailedSource] = createSignal<string | undefined>(),
      source = (): string | undefined => properties.model().frontThumb,
      isFailed = (): boolean =>
        source() !== undefined && failedSource() === source();
    return (
      <td>
        <Show
          when={
            source() !== undefined && (source() ?? "").length > 0 && !isFailed()
          }
          fallback={<span class="muted">-</span>}
        >
          <ThumbnailWrap
            handlers={properties.handlers}
            noteId={properties.note().id}
            noteLabel={properties.noteLabel}
            onError={(): void => {
              setFailedSource(source());
            }}
            paused={properties.props.thumbnailsPaused ?? false}
            source={source}
          />
        </Show>
      </td>
    );
  },
  TagsDataCell = function TagsDataCell(
    properties: RowCellProperties,
  ): JSX.Element {
    return (
      <td>
        <TagsCell
          onApplyFilter={properties.handlers.onApplyTagFilter}
          tagPlan={properties.model().tagPlan}
          tags={properties.note().tags}
        />
      </td>
    );
  },
  GradeDataCell = function GradeDataCell(
    properties: RowCellProperties,
  ): JSX.Element {
    const grade = (): string => (properties.note().grade ?? "").trim(),
      marks = (): readonly string[] | undefined =>
        properties.rowMarks()[properties.column.key];
    return (
      <td title={grade() || undefined}>
        <GradeContent grade={grade()} marks={marks()} />
      </td>
    );
  },
  DenominationDataCell = function DenominationDataCell(
    properties: RowCellProperties,
  ): JSX.Element {
    const marks = (): readonly string[] | undefined =>
        properties.rowMarks()[properties.column.key],
      title = (): string => textValue(properties.note().denomination).trim();
    return (
      <td title={title() || undefined}>
        <DenominationContent marks={marks()} note={properties.note()} />
      </td>
    );
  },
  PlainDataCell = function PlainDataCell(
    properties: RowCellProperties,
  ): JSX.Element {
    const marks = (): readonly string[] | undefined =>
        properties.rowMarks()[properties.column.key],
      value = (): unknown =>
        noteField(properties.note(), properties.column.key),
      title = (): string => textValue(value() ?? "").trim();
    return (
      <td title={title() || undefined}>
        <Show when={title().length > 0} fallback={<span class="muted">-</span>}>
          {highlightTerms(value(), marks())}
        </Show>
      </td>
    );
  },
  ReorderCell = function ReorderCell(
    properties: RowCellProperties,
  ): JSX.Element {
    return (
      <td onClick={stopCellClick}>
        <Show when={properties.props.reorderRail}>
          <button
            aria-label={`Reorder ${properties.noteLabel()}`}
            class="drag-handle"
            draggable={resolveDraggable(properties.props.canReorder)}
            onClick={stopButtonClick}
            onDragEnd={(): void => {
              properties.handlers.onDragEnd();
            }}
            onDragStart={(
              event: LockedDOMDragEvent<LockedHTMLButtonElement>,
            ): void => {
              properties.handlers.onDragStart(properties.note(), event);
            }}
            tabindex={-1}
            title="Drag to reorder · Alt+Up/Down to move"
            type="button"
          >
            <DragHandleDots />
          </button>
        </Show>
      </td>
    );
  },
  SelectionCell = function SelectionCell(
    properties: RowCellProperties,
  ): JSX.Element {
    return (
      <td
        onClick={(
          event: LockedDOMMouseEvent<LockedHTMLTableCellElement>,
        ): void => {
          event.stopPropagation();
          if (event.target === event.currentTarget) {
            properties.handlers.onToggleSelection(properties.note().id);
          }
        }}
      >
        <input
          aria-label={`Select ${properties.noteLabel()}`}
          checked={properties.isSelected()}
          onChange={(): void => {
            properties.handlers.onToggleSelection(properties.note().id);
          }}
          type="checkbox"
        />
      </td>
    );
  },
  OrderCell = function OrderCell(properties: RowCellProperties): JSX.Element {
    return (
      <td title={String(properties.note().display_order ?? "")}>
        <Show
          when={properties.note().display_order !== undefined}
          fallback={<span class="muted">-</span>}
        >
          {properties.note().display_order}
        </Show>
      </td>
    );
  },
  rowCellComponents: Readonly<
    Record<Exclude<DomainTypes.TableColumn["kind"], "data">, RowCellComponent>
  > = {
    actions: ActionsCell,
    order: OrderCell,
    reorder: ReorderCell,
    selection: SelectionCell,
    thumbnail: ThumbnailCell,
  },
  dataCellComponentFor = function dataCellComponentFor(
    column: DomainTypes.TableColumn,
  ): RowCellComponent {
    if (column.isTags) {
      return TagsDataCell;
    }
    if (column.key === "grade") {
      return GradeDataCell;
    }
    if (column.key === "denomination") {
      return DenominationDataCell;
    }
    return PlainDataCell;
  },
  cellComponentFor = function cellComponentFor(
    column: DomainTypes.TableColumn,
  ): RowCellComponent {
    if (column.kind === "data") {
      return dataCellComponentFor(column);
    }
    return rowCellComponents[column.kind];
  },
  isSameRowRender = function isSameRowRender(
    previous: Readonly<RowRenderSignature>,
    next: Readonly<RowRenderSignature>,
  ): boolean {
    return (
      previous.active === next.active &&
      previous.canInsert === next.canInsert &&
      previous.canMove === next.canMove &&
      previous.canMoveDown === next.canMoveDown &&
      previous.canMoveUp === next.canMoveUp &&
      previous.canReorder === next.canReorder &&
      previous.columns === next.columns &&
      previous.dragging === next.dragging &&
      previous.dropPlacement === next.dropPlacement &&
      previous.findCurrent === next.findCurrent &&
      previous.findMarks === next.findMarks &&
      previous.handlers === next.handlers &&
      previous.index === next.index &&
      previous.model === next.model &&
      previous.note === next.note &&
      previous.reorderRail === next.reorderRail &&
      previous.selected === next.selected &&
      previous.showGutter === next.showGutter &&
      previous.totalColumnCount === next.totalColumnCount
    );
  },
  reportRowRender = function reportRowRender(
    rowSignature: Readonly<RowRenderSignature>,
  ): void {
    performanceRowsModule.reportPerformanceRow(rowSignature.note.id);
  },
  NoteRow = function NoteRow(properties: NoteRowProperties): JSX.Element {
    const [isFocusWithin, setIsFocusWithin] = createSignal(false),
      [rowElement, setRowElement] =
        createSignal<LockedHTMLTableRowElement | null>(null),
      isSelected = createMemo(() => properties.isSelected()),
      isDragging = createMemo(() => properties.isDragging()),
      dropPlacement = createMemo(() => properties.dropPlacement()),
      noteId = untrack(() => properties.note.id),
      note = (): DomainTypes.Note => properties.note,
      model = (): TableViewTypes.NoteRowModel => {
        const found = properties.model();
        if (!found) {
          throw new Error(`Missing row model for note ${String(note().id)}`);
        }
        return found;
      },
      noteLabel = (): string => noteRowLabel(note()),
      rowMarks = (): Readonly<Record<string, readonly string[]>> =>
        mergeRowMarks(properties.findMarks(), model().marks),
      rowClass = function rowClass(): string {
        return resolveRowClassName({
          isActive: properties.isActive(),
          isDragging: isDragging(),
          isFindCurrent: properties.isFindCurrent(),
          isFocusWithin: isFocusWithin(),
          isSelected: isSelected(),
          isZebra: properties.index % 2 === 1,
          showGutter: properties.showGutter,
        });
      },
      cleanupRowElement = function cleanupRowElement(): void {
        const element = rowElement();
        if (element !== null) {
          properties.handlers.onRowElementRelease(noteId, element);
        }
      };
    onCleanup(cleanupRowElement);
    untrack(model);
    if (
      import.meta.env.DEV &&
      performanceRowsModule.hasPerformanceReportingHook()
    ) {
      const buildSignature = function buildSignature(): RowRenderSignature {
          return {
            active: properties.isActive(),
            canInsert: properties.canInsert !== false,
            canMove: properties.canMove,
            canMoveDown: properties.canMoveDown,
            canMoveUp: properties.canMoveUp,
            canReorder: properties.canReorder,
            columns: properties.columns,
            dragging: isDragging(),
            dropPlacement: dropPlacement(),
            findCurrent: properties.isFindCurrent(),
            findMarks: properties.findMarks(),
            handlers: properties.handlers,
            index: properties.index,
            model: properties.model(),
            note: properties.note,
            reorderRail: properties.reorderRail,
            selected: isSelected(),
            showGutter: properties.showGutter,
            totalColumnCount: properties.totalColumnCount,
          };
        },
        previous: { signature?: RowRenderSignature } = {};
      createEffect(buildSignature, (signature): void => {
        if (
          previous.signature !== undefined &&
          isSameRowRender(previous.signature, signature)
        ) {
          return;
        }
        previous.signature = signature;
        reportRowRender(signature);
      });
    }

    createEffect(
      () => {
        const element = rowElement();
        if (element === null) {
          return null;
        }
        return {
          columns: properties.columns,
          element,
          model: model(),
        };
      },
      (state): void => {
        if (state === null) {
          return;
        }
        applyRowCellAttributes(state.element, state.columns, state.model);
      },
    );

    return (
      <>
        <Show when={dropPlacement() === "before"}>
          <TableDropPlaceholderRow
            totalColumnCount={properties.totalColumnCount}
          />
        </Show>
        <tr
          aria-current={resolveAriaCurrent(properties.isFindCurrent())}
          aria-keyshortcuts={resolveAriaKeyshortcuts(properties.reorderRail)}
          class={rowClass()}
          data-index={properties.index}
          onBlur={(
            event: LockedDOMFocusEvent<LockedHTMLTableRowElement>,
          ): void => {
            properties.handlers.onRowBlur(note(), event);
          }}
          onClick={(
            event: LockedDOMMouseEvent<LockedHTMLTableRowElement>,
          ): void => {
            properties.handlers.onRowClick(note(), event);
          }}
          onDragLeave={(
            event: LockedDOMDragEvent<LockedHTMLTableRowElement>,
          ): void => {
            properties.handlers.onRowDragLeave(note(), event);
          }}
          onDragOver={(
            event: LockedDOMDragEvent<LockedHTMLTableRowElement>,
          ): void => {
            properties.handlers.onRowDragOver(note(), event);
          }}
          onDrop={(
            event: LockedDOMDragEvent<LockedHTMLTableRowElement>,
          ): void => {
            properties.handlers.onRowDrop(note(), event);
          }}
          onFocus={(): void => {
            properties.handlers.onRowFocus(note());
          }}
          onFocusIn={(
            event: LockedDOMFocusEvent<LockedHTMLTableRowElement>,
          ): void => {
            const { target } = event;
            setIsFocusWithin(
              target instanceof HTMLElement && target.matches(":focus-visible"),
            );
          }}
          onFocusOut={(
            event: LockedDOMFocusEvent<LockedHTMLTableRowElement>,
          ): void => {
            const { currentTarget, relatedTarget } = event;
            if (
              !(relatedTarget instanceof Node) ||
              !currentTarget.contains(relatedTarget)
            ) {
              setIsFocusWithin(false);
            }
          }}
          onKeyDown={(
            event: LockedDOMKeyboardEvent<LockedHTMLTableRowElement>,
          ): void => {
            properties.handlers.onRowKeyDown(note(), event);
          }}
          onMouseDown={(): void => {
            properties.handlers.onRowMouseDown();
          }}
          onMouseUp={(): void => {
            properties.handlers.onRowMouseUp();
          }}
          ref={(element: LockedHTMLTableRowElement | null): void => {
            setRowElement(element);
            properties.handlers.onRowElement(noteId, element);
          }}
          tabindex={0}
        >
          <For each={properties.columns} keyed={(column) => column.key}>
            {(column) => {
              const CellComponent = untrack(() => cellComponentFor(column()));
              return (
                <CellComponent
                  column={column()}
                  handlers={properties.handlers}
                  isSelected={isSelected}
                  model={model}
                  note={note}
                  noteLabel={noteLabel}
                  props={properties}
                  rowMarks={rowMarks}
                />
              );
            }}
          </For>
          <Show when={properties.showGutter}>
            <td aria-hidden="true" class="table-gutter-cell" />
          </Show>
        </tr>
        <Show when={dropPlacement() === "after"}>
          <TableDropPlaceholderRow
            totalColumnCount={properties.totalColumnCount}
          />
        </Show>
      </>
    );
  };

export default NoteRow;
