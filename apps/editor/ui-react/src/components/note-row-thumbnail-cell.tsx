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

interface ThumbnailFailureOptions {
  readonly source: string | undefined;
}

interface ThumbnailFailureState {
  readonly handleError: () => void;
  readonly isFailed: boolean;
}

interface ThumbnailContentProperties extends NoteRowThumbnailCellProperties {
  readonly isFailed: boolean;
  readonly onError: () => void;
}

interface ThumbnailWrapProperties extends ThumbnailContentProperties {
  readonly src: string;
}

interface ThumbnailWrapBindings {
  readonly onBlur: (
    event: LockedReactFocusEvent<LockedHTMLSpanElement>,
  ) => void;
  readonly onFocus: () => void;
  readonly onMouseEnter: () => void;
  readonly onMouseLeave: () => void;
  readonly ref: (element: LockedHTMLSpanElement | null) => void;
}

interface ThumbnailImageProperties {
  readonly noteLabel: string;
  readonly onError: () => void;
  readonly src: string;
}

const { resolveCellAttributes } = noteRowHelpersModule,
  useThumbnailFailure = function useThumbnailFailure(
    options: ThumbnailFailureOptions,
  ): ThumbnailFailureState {
    const [failedSource, setFailedSource] = useState<string | undefined>();
    return {
      handleError: (): void => {
        setFailedSource(options.source);
      },
      isFailed: failedSource !== undefined && failedSource === options.source,
    };
  },
  createThumbReference = function createThumbReference(
    properties: ThumbnailContentProperties,
  ): (element: LockedHTMLSpanElement | null) => void {
    return function thumbWrapReference(element): void {
      properties.handlers.onThumbElement(properties.note.id, element);
    };
  },
  createThumbBlurHandler = function createThumbBlurHandler(
    properties: ThumbnailContentProperties,
  ): (event: LockedReactFocusEvent<LockedHTMLSpanElement>) => void {
    return function handleThumbBlur(event): void {
      if (
        !(event.relatedTarget instanceof Node) ||
        !event.currentTarget.contains(event.relatedTarget)
      ) {
        properties.handlers.onThumbLeave(properties.note.id);
      }
    };
  },
  createThumbEnterHandler = function createThumbEnterHandler(
    properties: ThumbnailContentProperties,
  ): () => void {
    return function handleThumbEnter(): void {
      properties.handlers.onThumbEnter(properties.note.id);
    };
  },
  createThumbLeaveHandler = function createThumbLeaveHandler(
    properties: ThumbnailContentProperties,
  ): () => void {
    return function handleThumbLeave(): void {
      properties.handlers.onThumbLeave(properties.note.id);
    };
  },
  buildThumbnailWrapBindings = function buildThumbnailWrapBindings(
    properties: ThumbnailContentProperties,
  ): ThumbnailWrapBindings {
    return {
      onBlur: createThumbBlurHandler(properties),
      onFocus: createThumbEnterHandler(properties),
      onMouseEnter: createThumbEnterHandler(properties),
      onMouseLeave: createThumbLeaveHandler(properties),
      ref: createThumbReference(properties),
    };
  },
  ThumbnailImage = function ThumbnailImage(
    properties: ThumbnailImageProperties,
  ): JSX.Element {
    return (
      <img
        alt={`${properties.noteLabel} front`}
        className="table-thumb"
        decoding="async"
        loading="lazy"
        onError={properties.onError}
        src={properties.src}
      />
    );
  },
  ThumbnailWrap = function ThumbnailWrap(
    properties: ThumbnailWrapProperties,
  ): JSX.Element {
    const bindings = buildThumbnailWrapBindings(properties);
    return (
      <span className="table-thumb-wrap" {...bindings}>
        <ThumbnailImage
          noteLabel={properties.noteLabel}
          onError={properties.onError}
          src={properties.src}
        />
      </span>
    );
  },
  // An image file can be missing — an archive moved between machines, a scrape
  // Whose file never landed — and a broken-image glyph with alt text spilling
  // Out of a 56px box is worse than the dash every other empty cell shows.
  // Remembering the failed source instead of a boolean lets a refetched note
  // (whose image path carries a new version) try again.
  ThumbnailContent = function ThumbnailContent(
    properties: ThumbnailContentProperties,
  ): JSX.Element {
    const source = properties.model.frontThumb;
    if (source === undefined || source.length === 0 || properties.isFailed) {
      return <span className="muted">-</span>;
    }
    return <ThumbnailWrap {...properties} src={source} />;
  },
  NoteRowThumbnailCell = function NoteRowThumbnailCell(
    properties: NoteRowThumbnailCellProperties,
  ): JSX.Element {
    const cell = resolveCellAttributes(properties.model, properties.column),
      { handleError, isFailed } = useThumbnailFailure({
        source: properties.model.frontThumb,
      });
    return (
      <td className={cell.elementClass} style={cell.style}>
        <ThumbnailContent
          {...properties}
          isFailed={isFailed}
          onError={handleError}
        />
      </td>
    );
  };

export default NoteRowThumbnailCell;
