import type { CSSProperties, JSX, ReactNode } from "react";
import type DomainTypes from "../types/domain";
import ShowcaseNotePickerRow from "./showcase-note-picker-row";
import domTypeGuards from "../lib/dom-guards";

// The scrolling listbox under the picker header. It paints the virtual window
// When the browser has measured the scroll element, and the plain list in
// `jsdom` or on the first paint.
type VirtualizerMeasureElement<Item extends Element = Element> = (
  node: Item | null,
) => void;

interface PickerList {
  readonly handleListKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
  ) => void;
  readonly registerRowElement: (
    noteId: number,
    element?: LockedHTMLDivElement | null,
  ) => void;
  readonly registerThumbElement: (
    noteId: number,
    element?: LockedHTMLElement | null,
  ) => void;
  readonly rowVirtualizer: {
    readonly measureElement: VirtualizerMeasureElement;
  };
  readonly thumbPreview:
    | { readonly noteId: number; readonly offsetY: number }
    | undefined;
  readonly totalSize: number;
  readonly useVirtualList: boolean;
  readonly virtualRows: readonly {
    readonly index: number;
    readonly start: number;
  }[];
}

interface PickerRowsOptions {
  readonly list: PickerList;
  readonly row: (note: DomainTypes.Note) => LockedReactNode;
  readonly visible: readonly DomainTypes.Note[];
}

const PREVIEW_OVERLAY_Z_INDEX = 10,
  previewZIndexFor = function previewZIndexFor(
    isPreviewOpen: boolean,
  ): number | undefined {
    if (isPreviewOpen) {
      return PREVIEW_OVERLAY_Z_INDEX;
    }
    return undefined;
  },
  previewRowStyleFor = function previewRowStyleFor(
    isPreviewOpen: boolean,
  ): CSSProperties | undefined {
    if (isPreviewOpen) {
      return { position: "relative", zIndex: 10 };
    }
    return undefined;
  },
  previewOffsetFor = function previewOffsetFor(
    list: PickerList,
    noteId: number,
  ): number {
    const preview = list.thumbPreview;
    if (preview?.noteId === noteId) {
      return preview.offsetY;
    }
    return 0;
  },
  pickerEmptyContent = function pickerEmptyContent(options: {
    readonly availableCount: number;
    readonly loadError: string;
    readonly loading: boolean;
    readonly notesCount: number;
    readonly visibleCount: number;
  }): ReactNode {
    const { availableCount, loadError, loading, notesCount, visibleCount } =
      options;
    if (loading || loadError || visibleCount > 0) {
      return undefined;
    }
    if (availableCount === 0 && notesCount > 0) {
      return (
        <p className="muted showcase-picker-empty">
          Every note is already on this entry.
        </p>
      );
    }
    return <p className="muted showcase-picker-empty">No notes match.</p>;
  },
  virtualPickerRows = function virtualPickerRows(
    options: PickerRowsOptions,
  ): ReactNode {
    const { list, row, visible } = options;
    return (
      <div
        className="showcase-picker-virtual"
        style={{ height: `${list.totalSize}px` }}
      >
        {list.virtualRows.map((virtualRow): JSX.Element | undefined => {
          const note = visible.at(virtualRow.index);

          if (!note) {
            return undefined;
          }

          // Each virtual row is translated, which creates its own
          // Stacking context: without a lift, a later sibling row
          // Paints above this row's preview bubble. Raise the row
          // Carrying the open preview so the bubble stays on top.
          {
            const isPreviewOpen = list.thumbPreview?.noteId === note.id;

            return (
              <div
                className="showcase-picker-virtual-row"
                data-index={virtualRow.index}
                key={note.id}
                ref={(element: LockedHTMLDivElement | null) => {
                  if (element) {
                    list.rowVirtualizer.measureElement(
                      domTypeGuards.requireElement(element),
                    );
                  }

                  list.registerRowElement(note.id, element);
                }}
                style={{
                  transform: `translateY(${virtualRow.start}px)`,
                  zIndex: previewZIndexFor(isPreviewOpen),
                }}
              >
                {row(note)}
              </div>
            );
          }
        })}
      </div>
    );
  },
  plainPickerRows = function plainPickerRows(
    options: PickerRowsOptions,
  ): ReactNode {
    const { list, row, visible } = options;
    return visible.map((note) => {
      const isPreviewOpen = list.thumbPreview?.noteId === note.id;

      return (
        <div
          key={note.id}
          ref={(element: LockedHTMLDivElement | null) => {
            list.registerRowElement(note.id, element);
          }}
          style={previewRowStyleFor(isPreviewOpen)}
        >
          {row(note)}
        </div>
      );
    });
  },
  pickerRowsContent = function pickerRowsContent(options: {
    readonly list: PickerList;
    readonly loadError: string;
    readonly loading: boolean;
    readonly row: (note: DomainTypes.Note) => LockedReactNode;
    readonly visible: readonly DomainTypes.Note[];
  }): ReactNode {
    const { list, loadError, loading, row, visible } = options;
    if (loading || loadError || visible.length === 0) {
      return undefined;
    }
    if (list.useVirtualList) {
      return virtualPickerRows({ list, row, visible });
    }
    return plainPickerRows({ list, row, visible });
  },
  ShowcaseNotePickerList = function ShowcaseNotePickerList({
    addedIds,
    availableCount,
    catalogFinder,
    list,
    listRef,
    loadError,
    loading,
    notesCount,
    selectedIds,
    visible,
    onHidePreview,
    onSetActiveRow,
    onShowPreview,
    onToggle,
  }: ShowcaseNotePickerListProperties): JSX.Element {
    const row = function row(note: DomainTypes.Note): JSX.Element {
        const isAdded = addedIds.has(note.id),
          isPreviewOpen = list.thumbPreview?.noteId === note.id;

        return (
          <ShowcaseNotePickerRow
            added={isAdded}
            catalogFinder={catalogFinder}
            key={note.id}
            note={note}
            previewOffsetY={previewOffsetFor(list, note.id)}
            previewVisible={isPreviewOpen}
            selected={selectedIds.has(note.id)}
            onBlur={() => {
              onHidePreview(note.id);
            }}
            onFocus={() => {
              onSetActiveRow(note.id);
            }}
            onHidePreview={() => {
              onHidePreview(note.id);
            }}
            onShowPreview={() => {
              onShowPreview(note.id);
            }}
            onToggle={() => {
              onToggle(note.id);
            }}
            registerThumb={(element) => {
              list.registerThumbElement(note.id, element);
            }}
          />
        );
      },
      content = pickerEmptyContent({
        availableCount,
        loadError,
        loading,
        notesCount,
        visibleCount: visible.length,
      }),
      content3 = pickerRowsContent({ list, loadError, loading, row, visible });

    return (
      <div
        className="showcase-picker-list"
        onBlur={(event: LockedReactFocusEvent<LockedHTMLDivElement>) => {
          // Tab or a click outside the list drops the keyboard cursor
          // Memory; moving between rows keeps it.
          if (
            !(event.relatedTarget instanceof Node) ||
            !event.currentTarget.contains(event.relatedTarget)
          ) {
            onSetActiveRow();
          }
        }}
        onKeyDown={list.handleListKeyDown}
        ref={(element: LockedHTMLDivElement | null): void => {
          Reflect.set(listRef, "current", element);
        }}
      >
        {loading && (
          <p className="muted showcase-picker-empty">Loading notes…</p>
        )}

        {Boolean(!loading && loadError) && (
          <p className="showcase-error" role="alert">
            {loadError}
          </p>
        )}

        {content}

        {content3}
      </div>
    );
  };

interface ShowcaseNotePickerListProperties {
  readonly addedIds: Readonly<Set<number>>;
  readonly availableCount: number;
  readonly catalogFinder: boolean;
  readonly list: PickerList;
  readonly listRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly loadError: string;
  readonly loading: boolean;
  readonly notesCount: number;
  readonly selectedIds: Readonly<Set<number>>;
  readonly visible: readonly DomainTypes.Note[];
  readonly onHidePreview: (noteId: number) => void;
  readonly onSetActiveRow: (noteId?: number) => void;
  readonly onShowPreview: (noteId: number) => void;
  readonly onToggle: (noteId: number) => void;
}

export default ShowcaseNotePickerList;
