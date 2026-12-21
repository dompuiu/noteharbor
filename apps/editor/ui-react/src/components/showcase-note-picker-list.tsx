import type { CSSProperties, ReactNode, RefObject } from "react";
import type DomainTypes from "../types/domain";
import ShowcaseNotePickerRow from "./showcase-note-picker-row";
import type { ShowcasePickerList } from "../lib/use-showcase-picker-list";

// The scrolling listbox under the picker header. It paints the virtual window
// When the browser has measured the scroll element, and the plain list in
// `jsdom` or on the first paint.
interface PickerRowsOptions {
  list: ShowcasePickerList;
  row: (note: DomainTypes.Note) => ReactNode;
  visible: DomainTypes.Note[];
}

const PREVIEW_OVERLAY_Z_INDEX = 10,
  pickerEmptyContent = function pickerEmptyContent(options: {
    availableCount: number;
    loadError: string;
    loading: boolean;
    notesCount: number;
    visibleCount: number;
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
        {list.virtualRows.map((virtualRow) => {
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

            let zIndexValue;
            if (isPreviewOpen) {
              zIndexValue = PREVIEW_OVERLAY_Z_INDEX;
            } else {
              zIndexValue = undefined;
            }
            return (
              <div
                className="showcase-picker-virtual-row"
                data-index={virtualRow.index}
                key={note.id}
                ref={(element) => {
                  if (element) {
                    list.rowVirtualizer.measureElement(element);
                  }

                  list.registerRowElement(note.id, element);
                }}
                style={{
                  transform: `translateY(${virtualRow.start}px)`,
                  zIndex: zIndexValue,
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

      let resolvedStyle: CSSProperties | undefined;
      if (isPreviewOpen) {
        resolvedStyle = { position: "relative", zIndex: 10 };
      } else {
        resolvedStyle = undefined;
      }
      return (
        <div
          key={note.id}
          ref={(element) => list.registerRowElement(note.id, element)}
          style={resolvedStyle}
        >
          {row(note)}
        </div>
      );
    });
  },
  pickerRowsContent = function pickerRowsContent(options: {
    list: ShowcasePickerList;
    loadError: string;
    loading: boolean;
    row: (note: DomainTypes.Note) => ReactNode;
    visible: DomainTypes.Note[];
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
  }: ShowcaseNotePickerListProps) {
    const row = function row(note: DomainTypes.Note) {
        const isAdded = addedIds.has(note.id),
          previewOpen = list.thumbPreview?.noteId === note.id;

        let resolvedPreviewOffsetY;
        if (previewOpen) {
          resolvedPreviewOffsetY = list.thumbPreview?.offsetY ?? 0;
        } else {
          resolvedPreviewOffsetY = 0;
        }
        return (
          <ShowcaseNotePickerRow
            added={isAdded}
            catalogFinder={catalogFinder}
            key={note.id}
            note={note}
            previewOffsetY={resolvedPreviewOffsetY}
            previewVisible={previewOpen}
            selected={selectedIds.has(note.id)}
            onBlur={() => onHidePreview(note.id)}
            onFocus={() => onSetActiveRow(note.id)}
            onHidePreview={() => onHidePreview(note.id)}
            onShowPreview={() => onShowPreview(note.id)}
            onToggle={() => onToggle(note.id)}
            registerThumb={(element) =>
              list.registerThumbElement(note.id, element)
            }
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
        onBlur={(event) => {
          // Tab or a click outside the list drops the keyboard cursor
          // Memory; moving between rows keeps it.
          if (!event.currentTarget.contains(event.relatedTarget)) {
            onSetActiveRow(undefined);
          }
        }}
        onKeyDown={list.handleListKeyDown}
        ref={listRef}
      >
        {Boolean(loading) && (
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

interface ShowcaseNotePickerListProps {
  addedIds: Set<number>;
  availableCount: number;
  catalogFinder: boolean;
  list: ShowcasePickerList;
  listRef: RefObject<HTMLDivElement | null>;
  loadError: string;
  loading: boolean;
  notesCount: number;
  selectedIds: Set<number>;
  visible: DomainTypes.Note[];
  onHidePreview: (noteId: number) => void;
  onSetActiveRow: (noteId: number | undefined) => void;
  onShowPreview: (noteId: number) => void;
  onToggle: (noteId: number) => void;
}

export default ShowcaseNotePickerList;
