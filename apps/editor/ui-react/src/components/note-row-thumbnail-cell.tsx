import { type JSX, useState } from "react";
import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";
import noteRowHelpersModule from "./note-row-helpers";

interface NoteRowThumbnailCellProperties {
  readonly column: DomainTypes.TableColumn;
  readonly handlers: TableViewTypes.RowHandlers &
    TableViewTypes.DragRowHandlers;
  readonly model: TableViewTypes.NoteRowModel;
  readonly note: DomainTypes.Note;
  readonly noteLabel: string;
}

const { resolveCellAttributes } = noteRowHelpersModule,
  NoteRowThumbnailCell = function NoteRowThumbnailCell({
    column,
    handlers,
    model,
    note,
    noteLabel,
  }: NoteRowThumbnailCellProperties): JSX.Element {
    const { onThumbElement, onThumbEnter, onThumbLeave } = handlers,
      cell = resolveCellAttributes(model, column),
      // An image file can be missing — an archive moved between machines, a scrape
      // Whose file never landed — and a broken-image glyph with alt text spilling
      // Out of a 56px box is worse than the dash every other empty cell shows.
      // Remembering the failed source instead of a boolean lets a refetched note
      // (whose image path carries a new version) try again.
      [failedThumbSource, setFailedThumbSource] = useState<
        string | undefined
      >(),
      isThumbFailed =
        failedThumbSource !== undefined &&
        failedThumbSource === model.frontThumb,
      thumbWrapReference = function thumbWrapReference(
        element: LockedHTMLSpanElement | null,
      ): void {
        onThumbElement(note.id, element);
      },
      refreshThumbState = function refreshThumbState(): void {
        setFailedThumbSource(model.frontThumb);
      };
    let content = <span className="muted">-</span>;
    if (
      model.frontThumb !== undefined &&
      model.frontThumb.length > 0 &&
      !isThumbFailed
    ) {
      content = (
        <span
          className="table-thumb-wrap"
          onBlur={(event: LockedReactFocusEvent<LockedHTMLSpanElement>) => {
            if (
              !(event.relatedTarget instanceof Node) ||
              !event.currentTarget.contains(event.relatedTarget)
            ) {
              onThumbLeave(note.id);
            }
          }}
          onFocus={() => {
            onThumbEnter(note.id);
          }}
          onMouseEnter={() => {
            onThumbEnter(note.id);
          }}
          onMouseLeave={() => {
            onThumbLeave(note.id);
          }}
          ref={thumbWrapReference}
        >
          <img
            alt={`${noteLabel} front`}
            className="table-thumb"
            decoding="async"
            loading="lazy"
            onError={refreshThumbState}
            src={model.frontThumb}
          />
        </span>
      );
    }
    return (
      <td className={cell.elementClass} style={cell.style}>
        {content}
      </td>
    );
  };

export default NoteRowThumbnailCell;
