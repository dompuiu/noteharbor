import type { RefObject } from "react";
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

    return (
      <ShowcaseNotePickerRow
        added={isAdded}
        catalogFinder={catalogFinder}
        key={note.id}
        note={note}
        previewOffsetY={previewOpen ? (list.thumbPreview?.offsetY ?? 0) : 0}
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

  return (
    <div
      className="showcase-picker-list"
      onBlur={(event) => {
        // Tab or a click outside the list drops the keyboard cursor
        // Memory; moving between rows keeps it.
        if (!event.currentTarget.contains(event.relatedTarget)) {
          onSetActiveRow(null);
        }
      }}
      onKeyDown={list.handleListKeyDown}
      ref={listRef}
    >
      {loading ? (
        <p className="muted showcase-picker-empty">Loading notes…</p>
      ) : null}

      {!loading && loadError ? (
        <p className="showcase-error" role="alert">
          {loadError}
        </p>
      ) : null}

      {!loading && !loadError && visible.length === 0 ? (
        <p className="muted showcase-picker-empty">
          {availableCount === 0 && notesCount > 0
            ? "Every note is already on this entry."
            : "No notes match."}
        </p>
      ) : null}

      {!loading && !loadError && visible.length > 0 ? (
        list.useVirtualList ? (
          <div
            className="showcase-picker-virtual"
            style={{ height: `${list.totalSize}px` }}
          >
            {list.virtualRows.map((virtualRow) => {
              const note = visible.at(virtualRow.index);

              if (!note) {
                return null;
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
                    ref={(element) => {
                      if (element) {
                        list.rowVirtualizer.measureElement(element);
                      }

                      list.registerRowElement(note.id, element);
                    }}
                    style={{
                      transform: `translateY(${virtualRow.start}px)`,
                      zIndex: isPreviewOpen
                        ? PREVIEW_OVERLAY_Z_INDEX
                        : undefined,
                    }}
                  >
                    {row(note)}
                  </div>
                );
              }
            })}
          </div>
        ) : (
          visible.map((note) => {
            const isPreviewOpen = list.thumbPreview?.noteId === note.id;

            return (
              <div
                key={note.id}
                ref={(element) => list.registerRowElement(note.id, element)}
                style={
                  isPreviewOpen
                    ? { position: "relative", zIndex: 10 }
                    : undefined
                }
              >
                {row(note)}
              </div>
            );
          })
        )
      ) : null}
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
  onSetActiveRow: (noteId: number | null) => void;
  onShowPreview: (noteId: number) => void;
  onToggle: (noteId: number) => void;
}
