import type DomainTypes from "../types/domain";
import tableCellsModule from "./table-cells";

interface ThumbnailLookaheadInput {
  readonly direction: 1 | -1;
  readonly firstIndex: number;
  readonly lastIndex: number;
  readonly notes: readonly DomainTypes.Note[];
  readonly rows: number;
}

const { noteThumbnailPath } = tableCellsModule,
  THUMBNAIL_LOOKAHEAD_ROWS = 4,
  thumbnailSourceFor = function thumbnailSourceFor(
    note: DomainTypes.Note | undefined,
  ): string | undefined {
    if (note === undefined) {
      return undefined;
    }
    const source = noteThumbnailPath(note);
    if (source === undefined || source.length === 0) {
      return undefined;
    }
    return source;
  },
  lookaheadBounds = function lookaheadBounds(
    input: Readonly<ThumbnailLookaheadInput>,
  ): { readonly start: number; readonly step: number } {
    if (input.direction > 0) {
      return { start: input.lastIndex + 1, step: 1 };
    }
    return { start: input.firstIndex - 1, step: -1 };
  },
  lookaheadThumbnailSources = function lookaheadThumbnailSources(
    input: Readonly<ThumbnailLookaheadInput>,
  ): readonly string[] {
    const { start, step } = lookaheadBounds(input),
      sources: string[] = [];
    for (let offset = 0; offset < input.rows; offset += 1) {
      const index = start + offset * step;
      if (index >= 0 && index < input.notes.length) {
        const source = thumbnailSourceFor(input.notes.at(index));
        if (source !== undefined) {
          sources.push(source);
        }
      } else {
        break;
      }
    }
    return sources;
  },
  nextScrollDirection = function nextScrollDirection(
    previousTop: number,
    currentTop: number,
    previousDirection: 1 | -1,
  ): 1 | -1 {
    if (currentTop === previousTop) {
      return previousDirection;
    }
    if (currentTop > previousTop) {
      return 1;
    }
    return -1;
  },
  tableThumbnailLookaheadModule = {
    THUMBNAIL_LOOKAHEAD_ROWS,
    lookaheadThumbnailSources,
    nextScrollDirection,
  };

export default tableThumbnailLookaheadModule;
