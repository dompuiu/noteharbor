/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Table surface owns one scroller, sticky header, virtual rows and scrollbar composition. */
import { For, Match, Show, Switch, createMemo, untrack } from "solid-js";
import type DomainTypes from "../types/domain";
import type { JSX } from "@solidjs/web";
import NoteRow from "./note-row";
import TableScrollbar from "./table-scrollbar";
import type TableViewTypes from "../types/table-view";
import decorativeSvgReference from "../lib/svg-a11y";
import reactiveModule from "../lib/reactive";
import tableCards from "../lib/table-surface-helpers";
import useTableRowsDrag from "../lib/use-table-rows-drag";

type RowHandlers = TableViewTypes.RowHandlers;

interface VisibleRow {
  readonly index: number;
  readonly note: DomainTypes.Note;
}

interface TableSurfaceProperties {
  readonly activeNoteId: number | undefined;
  readonly allVisibleSelected: boolean;
  readonly ariaBusy: boolean;
  readonly ariaLabel?: string;
  readonly bottomSpacerHeight: number;
  readonly bulkBarOpen?: boolean;
  readonly canInsert?: boolean;
  readonly canMove: boolean;
  readonly canReorder: boolean;
  readonly columnWidths: Readonly<Record<string, number>>;
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly dragStateRef: LockedReferenceObject<TableViewTypes.DragState>;
  readonly emptyContent: JSX.Element;
  readonly emptyView: boolean;
  readonly findBar?: JSX.Element;
  readonly findCurrentNoteId: number | undefined;
  readonly findMarksByNoteId: {
    readonly get: (
      noteId: number,
    ) => Readonly<Record<string, readonly string[]>> | undefined;
  };
  readonly gutterWidth: number;
  readonly handlers: RowHandlers;
  readonly loading: boolean;
  readonly notes: readonly DomainTypes.Note[];
  readonly onFirstRow: () => void;
  readonly onLastRow: () => void;
  readonly onPage: (direction: number) => void;
  readonly onReorder: (
    draggedNoteId: number | undefined,
    targetNoteId: number,
    placement: TableViewTypes.DropPlacement,
  ) => void | Promise<void>;
  readonly onScroll: () => void;
  readonly onScrollStart?: () => void;
  readonly onVisibleChange: (isVisible: boolean) => void;
  readonly reorderRail: boolean;
  readonly rowCount: number;
  readonly rowsReady?: boolean;
  readonly rowElementFor: (
    noteId: number,
  ) => LockedHTMLTableRowElement | undefined;
  readonly rowHeight: number;
  readonly rowModelsByNoteId: {
    readonly get: (noteId: number) => TableViewTypes.NoteRowModel | undefined;
  };
  readonly scrollHandlers: TableViewTypes.ColumnPanScrollHandlers;
  readonly scrollRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly selectAllRef?: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly selectedIdSet: ReadonlySet<number>;
  readonly showGutter: boolean;
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
  readonly tableCellAttributes: (
    column: DomainTypes.TableColumn,
  ) => TableViewTypes.StickyCellAttributes;
  readonly thumbnailsPaused?: boolean;
  readonly toggleAllVisible: () => void;
  readonly toggleSort: (key: string) => void;
  readonly topSpacerHeight: number;
  readonly totalColumnCount: number;
  readonly virtualRows: readonly { readonly index: number }[];
}

const { createDomId } = reactiveModule,
  { dropPlacementFor, scrollContentClassName } = tableCards,
  isColumnSorted = function isColumnSorted(
    column: DomainTypes.TableColumn,
    sortKey: string | undefined,
  ): boolean {
    return sortKey === column.key;
  },
  sortAriaValue = function sortAriaValue(
    sortKey: string | undefined,
    columnKey: string,
    sortDirection: DomainTypes.SortDirection,
  ): "ascending" | "descending" | "none" {
    if (sortKey !== columnKey) {
      return "none";
    }
    if (sortDirection === "asc") {
      return "ascending";
    }
    return "descending";
  },
  columnAriaLabel = function columnAriaLabel(
    column: DomainTypes.TableColumn,
  ): string | undefined {
    if (column.kind === "actions") {
      return column.label;
    }
    return undefined;
  },
  columnHeaderText = function columnHeaderText(
    column: DomainTypes.TableColumn,
  ): string {
    if (column.kind === "actions") {
      return "";
    }
    return column.label;
  },
  optionalTrue = function optionalTrue(isPresent: boolean): "true" | undefined {
    if (isPresent) {
      return "true";
    }
    return undefined;
  },
  regionRole = function regionRole(
    ariaLabel: string | undefined,
  ): "region" | undefined {
    if (ariaLabel === undefined || ariaLabel.length === 0) {
      return undefined;
    }
    return "region";
  },
  SORT_CHEVRON = function SORT_CHEVRON(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        class="sort-chevron"
        ref={decorativeSvgReference}
        viewBox="0 0 24 24"
      >
        <path
          d="m6 15 6-6 6 6"
          fill="none"
          stroke="currentColor"
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-width="2.4"
        />
      </svg>
    );
  },
  HeaderCell = function HeaderCell(properties: {
    readonly column: () => DomainTypes.TableColumn;
    readonly selectAllRef?: LockedReferenceObject<LockedHTMLInputElement | null>;
    readonly surface: TableSurfaceProperties;
  }): JSX.Element {
    const cell = function cell(): TableViewTypes.StickyCellAttributes {
        return properties.surface.tableCellAttributes(properties.column());
      },
      kind = (): DomainTypes.TableColumn["kind"] => properties.column().kind;
    return (
      <Switch>
        <Match when={kind() === "reorder"}>
          <th class={cell().elementClass} scope="col" style={cell().style} />
        </Match>
        <Match when={kind() === "selection"}>
          <th
            class={cell().elementClass}
            onClick={(event): void => {
              event.stopPropagation();
              if (event.target === event.currentTarget) {
                properties.surface.toggleAllVisible();
              }
            }}
            scope="col"
            style={cell().style}
          >
            <input
              aria-label="Select all visible rows"
              checked={properties.surface.allVisibleSelected}
              onChange={(): void => {
                properties.surface.toggleAllVisible();
              }}
              ref={(element: LockedHTMLInputElement | null): void => {
                if (properties.selectAllRef) {
                  properties.selectAllRef.current = element;
                }
              }}
              type="checkbox"
            />
          </th>
        </Match>
        <Match when={!properties.column().sortable}>
          <th
            aria-label={columnAriaLabel(properties.column())}
            class={cell().elementClass}
            scope="col"
            style={cell().style}
          >
            {columnHeaderText(properties.column())}
          </th>
        </Match>
        <Match when={properties.column().sortable}>
          <th
            aria-sort={sortAriaValue(
              properties.surface.sortKey,
              properties.column().key,
              properties.surface.sortDirection,
            )}
            class={cell().elementClass}
            scope="col"
            style={cell().style}
          >
            <button
              class={[
                "sort-button",
                {
                  "sort-button--active": isColumnSorted(
                    properties.column(),
                    properties.surface.sortKey,
                  ),
                },
              ]}
              onClick={(): void => {
                properties.surface.toggleSort(properties.column().key);
              }}
              type="button"
            >
              {properties.column().label}
              <SORT_CHEVRON />
            </button>
          </th>
        </Match>
      </Switch>
    );
  },
  ColumnDefinition = function ColumnDefinition(properties: {
    readonly column: () => DomainTypes.TableColumn;
    readonly widths: Readonly<Record<string, number>>;
  }): JSX.Element {
    return (
      <col
        style={{
          width: `${String(properties.widths[properties.column().key] ?? 0)}px`,
        }}
      />
    );
  },
  SpacerRow = function SpacerRow(properties: {
    readonly height: number;
    readonly totalColumnCount: number;
  }): JSX.Element {
    return (
      <Show when={properties.height > 0}>
        <tr aria-hidden="true" class="table-spacer-row">
          <td
            colspan={properties.totalColumnCount}
            style={{ height: `${String(properties.height)}px` }}
          />
        </tr>
      </Show>
    );
  },
  visibleRowFor = function visibleRowFor(
    previous: VisibleRow | undefined,
    index: number,
    note: DomainTypes.Note,
  ): VisibleRow {
    if (previous?.index === index && previous.note === note) {
      return previous;
    }
    return { index, note };
  },
  TableSurface = function TableSurface(
    properties: TableSurfaceProperties,
  ): JSX.Element {
    const scrollId = createDomId("table-scroll"),
      dragResult = useTableRowsDrag({
        canReorder: () => properties.canReorder,
        dragStateRef: untrack(() => properties.dragStateRef),
        onReorder: untrack(() => properties.onReorder),
        rowElementFor: untrack(() => properties.rowElementFor),
      }),
      rowHandlers = createMemo<RowHandlers & TableViewTypes.DragRowHandlers>(
        () => ({ ...properties.handlers, ...dragResult.dragHandlers.row }),
      ),
      handleClickCapture = function handleClickCapture(event: Event): void {
        if (event instanceof MouseEvent) {
          properties.scrollHandlers.onClickCapture(event);
        }
      },
      visibleEntries: { current: Map<number, VisibleRow> } = {
        current: new Map(),
      },
      visibleRows = createMemo(() => {
        const entries = properties.virtualRows
          .map((virtualRow): VisibleRow | undefined => {
            const note = properties.notes.at(virtualRow.index);
            if (note === undefined) {
              return undefined;
            }
            return visibleRowFor(
              visibleEntries.current.get(note.id),
              virtualRow.index,
              note,
            );
          })
          .filter((entry): entry is VisibleRow => entry !== undefined);
        visibleEntries.current = new Map(
          entries.map((entry): [number, VisibleRow] => [entry.note.id, entry]),
        );
        return entries;
      }),
      isActive = (noteId: number): boolean =>
        properties.activeNoteId === noteId,
      modelFor = function modelFor(
        noteId: number,
      ): TableViewTypes.NoteRowModel {
        const row = properties.rowModelsByNoteId.get(noteId);
        if (!row) {
          throw new Error(`Missing row model for note ${String(noteId)}`);
        }
        return row;
      },
      rowFor = function rowFor(
        entry: () => {
          readonly index: number;
          readonly note: DomainTypes.Note;
        },
      ): JSX.Element {
        const note = (): DomainTypes.Note => entry().note;
        return (
          <NoteRow
            canInsert={properties.canInsert ?? true}
            canMove={properties.canMove}
            canMoveDown={entry().index < properties.notes.length - 1}
            canMoveUp={entry().index > 0}
            canReorder={properties.canReorder}
            columns={properties.columns}
            dropPlacement={() =>
              dropPlacementFor(dragResult.dropTarget(), note().id)
            }
            findMarks={() => properties.findMarksByNoteId.get(note().id)}
            handlers={rowHandlers()}
            index={entry().index}
            isActive={() => isActive(note().id)}
            isDragging={() => dragResult.draggedNoteId() === note().id}
            isFindCurrent={() => properties.findCurrentNoteId === note().id}
            isSelected={() => properties.selectedIdSet.has(note().id)}
            model={() => modelFor(note().id)}
            note={note()}
            reorderRail={properties.reorderRail}
            showGutter={properties.showGutter}
            thumbnailsPaused={properties.thumbnailsPaused}
            totalColumnCount={properties.totalColumnCount}
          />
        );
      };
    return (
      <div class="table-viewport">
        {properties.findBar}
        <div
          aria-label={properties.ariaLabel}
          class="table-scroll-x"
          id={scrollId}
          onLostPointerCapture={(event): void => {
            properties.scrollHandlers.onLostPointerCapture(event);
          }}
          onMouseDown={(event): void => {
            properties.scrollHandlers.onMouseDown(event);
          }}
          onPointerCancel={(event): void => {
            properties.scrollHandlers.onPointerCancel(event);
          }}
          onPointerDown={(event): void => {
            properties.scrollHandlers.onPointerDown(event);
          }}
          onPointerMove={(event): void => {
            properties.scrollHandlers.onPointerMove(event);
          }}
          onPointerUp={(event): void => {
            properties.scrollHandlers.onPointerUp(event);
          }}
          onScroll={(): void => {
            properties.onScrollStart?.();
          }}
          ref={(element: LockedHTMLDivElement | null): void => {
            const currentScroller = properties.scrollRef.current;
            if (currentScroller !== null) {
              currentScroller.removeEventListener(
                "click",
                handleClickCapture,
                true,
              );
            }
            properties.scrollRef.current = element;
            if (element) {
              element.addEventListener("click", handleClickCapture, {
                capture: true,
              });
            }
          }}
          role={regionRole(properties.ariaLabel)}
        >
          <div
            class={scrollContentClassName(
              properties.emptyView,
              properties.bulkBarOpen ?? false,
            )}
          >
            <table
              aria-busy={optionalTrue(
                properties.ariaBusy || !(properties.rowsReady ?? true),
              )}
            >
              <colgroup>
                <For each={properties.columns} keyed={(column) => column.key}>
                  {(column) => {
                    const columnDefinition = (
                      <ColumnDefinition
                        column={column}
                        widths={properties.columnWidths}
                      />
                    );
                    return columnDefinition;
                  }}
                </For>
                <Show when={properties.showGutter}>
                  <col
                    style={{
                      width: `${String(properties.gutterWidth)}px`,
                    }}
                  />
                </Show>
              </colgroup>
              <thead>
                <tr>
                  <For each={properties.columns} keyed={(column) => column.key}>
                    {(column) => {
                      const headerCell = (
                        <HeaderCell
                          column={column}
                          selectAllRef={properties.selectAllRef}
                          surface={properties}
                        />
                      );
                      return headerCell;
                    }}
                  </For>
                  <Show when={properties.showGutter}>
                    <th
                      aria-hidden="true"
                      class="table-gutter-cell"
                      scope="col"
                    />
                  </Show>
                </tr>
              </thead>
              <tbody
                onDragOver={dragResult.dragHandlers.body.onDragOver}
                onDrop={dragResult.dragHandlers.body.onDrop}
              >
                <Show when={properties.emptyView}>
                  <tr class="table-empty-row">
                    <td
                      class="table-empty-cell"
                      colspan={properties.totalColumnCount}
                    >
                      <div class="table-empty-frame">
                        {properties.emptyContent}
                      </div>
                    </td>
                  </tr>
                </Show>
                {/* Spacers size the virtual scroll range for the rows, so they
                    wait for the same measured width as the rows themselves. A
                    spacer painted alone before that measurement fills the
                    viewport and then jumps below the rows, which is the largest
                    layout shift the table can produce. */}
                <Show when={properties.rowsReady ?? true}>
                  <SpacerRow
                    height={properties.topSpacerHeight}
                    totalColumnCount={properties.totalColumnCount}
                  />
                  <For each={visibleRows()} keyed={(entry) => entry.note.id}>
                    {/* oxlint-disable-next-line solid/reactivity -- Keyed row accessor is forwarded to rowFor, which reads it inside JSX. */}
                    {(entry) => rowFor(entry)}
                  </For>
                  <SpacerRow
                    height={properties.bottomSpacerHeight}
                    totalColumnCount={properties.totalColumnCount}
                  />
                </Show>
              </tbody>
            </table>
          </div>
        </div>
        <TableScrollbar
          ariaControls={scrollId}
          loading={() => properties.loading}
          onFirstRow={properties.onFirstRow}
          onLastRow={properties.onLastRow}
          onPage={properties.onPage}
          onScrollFrame={properties.onScroll}
          onVisibleChange={properties.onVisibleChange}
          rowCount={() => properties.rowCount}
          rowHeight={properties.rowHeight}
          scrollRef={properties.scrollRef}
        />
      </div>
    );
  };

export default TableSurface;
