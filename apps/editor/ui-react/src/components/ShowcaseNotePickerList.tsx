import type { CSSProperties, RefObject } from "react";
import { ShowcaseNotePickerRow } from "./ShowcaseNotePickerRow";
import type { ShowcasePickerList } from "../lib/useShowcasePickerList";
import type { Note } from "../types/domain";

let PREVIEW_OVERLAY_Z_INDEX = 10;

// The scrolling listbox under the picker header. It paints the virtual window
// When the browser has measured the scroll element, and the plain list in
// `jsdom` or on the first paint.
export const ShowcaseNotePickerList = function ShowcaseNotePickerList({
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
  const row = function row(note: Note) {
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
        registerThumb={(element) => list.registerThumbElement(note.id, element)}
      />
    );
  };

  let content, content3;
  if (!loading && !loadError && visible.length === 0) {
    let content2;
    if (availableCount === 0 && notesCount > 0) {
      content2 = "Every note is already on this entry.";
    } else {
      content2 = "No notes match.";
    }
    content = <p className="muted showcase-picker-empty">{content2}</p>;
  } else {
    content = undefined;
  }

  if (!loading && !loadError && visible.length > 0) {
    if (list.useVirtualList) {
      content3 = (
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
    } else {
      content3 = visible.map((note) => {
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
    }
  } else {
    content3 = undefined;
  }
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
  visible: Note[];
  onHidePreview: (noteId: number) => void;
  onSetActiveRow: (noteId: number | undefined) => void;
  onShowPreview: (noteId: number) => void;
  onToggle: (noteId: number) => void;
}
