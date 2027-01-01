/* oxlint-disable eslint/max-lines-per-function, eslint/no-magic-numbers, vitest/padding-around-all, unicorn/no-array-callback-reference -- Lookahead fixture rows and window sizes stay inline with the scenarios. */
import { describe, expect, test } from "vitest";
import type DomainTypes from "../src/types/domain";
import fixturesModule from "./support/fixtures";
import tableThumbnailLookaheadModule from "../src/lib/table-thumbnail-lookahead";

const {
    THUMBNAIL_LOOKAHEAD_ROWS,
    lookaheadThumbnailSources,
    nextScrollDirection,
  } = tableThumbnailLookaheadModule,
  { makeImage, makeNote } = fixturesModule,
  thumbNote = function thumbNote(id: number): DomainTypes.Note {
    return makeNote({
      id,
      images: [
        makeImage({
          localPath: `/api/images/notes/${String(id)}/front-thumb.jpg`,
          type: "front",
          variant: "thumbnail",
        }),
      ],
    });
  },
  plainNote = function plainNote(id: number): DomainTypes.Note {
    return makeNote({ id });
  },
  sparseNotes = function sparseNotes(): DomainTypes.Note[] {
    const notes: DomainTypes.Note[] = [];
    notes.length = 1;
    return notes;
  };

describe("table thumbnail lookahead", () => {
  test("preloads the rows after the virtual window when scrolling down", () => {
    expect.hasAssertions();
    const notes = [1, 2, 3, 4, 5, 6, 7].map((id) => thumbNote(id));
    expect(THUMBNAIL_LOOKAHEAD_ROWS).toBe(4);
    expect(
      lookaheadThumbnailSources({
        direction: 1,
        firstIndex: 1,
        lastIndex: 2,
        notes,
        rows: 3,
      }),
    ).toStrictEqual([
      "/api/images/notes/4/front-thumb.jpg",
      "/api/images/notes/5/front-thumb.jpg",
      "/api/images/notes/6/front-thumb.jpg",
    ]);
    expect(
      lookaheadThumbnailSources({
        direction: 1,
        firstIndex: 3,
        lastIndex: 4,
        notes,
        rows: 4,
      }),
    ).toStrictEqual([
      "/api/images/notes/6/front-thumb.jpg",
      "/api/images/notes/7/front-thumb.jpg",
    ]);
  });

  test("preloads the rows before the virtual window when scrolling up", () => {
    expect.hasAssertions();
    const notes = [1, 2, 3, 4, 5, 6].map((id) => thumbNote(id));
    expect(
      lookaheadThumbnailSources({
        direction: -1,
        firstIndex: 3,
        lastIndex: 5,
        notes,
        rows: 4,
      }),
    ).toStrictEqual([
      "/api/images/notes/3/front-thumb.jpg",
      "/api/images/notes/2/front-thumb.jpg",
      "/api/images/notes/1/front-thumb.jpg",
    ]);
    expect(
      lookaheadThumbnailSources({
        direction: -1,
        firstIndex: 0,
        lastIndex: 2,
        notes,
        rows: 4,
      }),
    ).toStrictEqual([]);
  });

  test("keeps the scroll direction when the scroll offset is unchanged", () => {
    expect.hasAssertions();
    expect(nextScrollDirection(40, 40, -1)).toBe(-1);
    expect(nextScrollDirection(0, 10, -1)).toBe(1);
    expect(nextScrollDirection(10, 0, 1)).toBe(-1);
  });

  test("skips notes without thumbnails and empty lists", () => {
    expect.hasAssertions();
    const notes = [thumbNote(1), plainNote(2), thumbNote(3), thumbNote(4)],
      sparse = sparseNotes();
    expect(
      lookaheadThumbnailSources({
        direction: 1,
        firstIndex: 0,
        lastIndex: 0,
        notes,
        rows: 4,
      }),
    ).toStrictEqual([
      "/api/images/notes/3/front-thumb.jpg",
      "/api/images/notes/4/front-thumb.jpg",
    ]);
    expect(
      lookaheadThumbnailSources({
        direction: 1,
        firstIndex: 0,
        lastIndex: 0,
        notes: [],
        rows: 4,
      }),
    ).toStrictEqual([]);
    expect(
      lookaheadThumbnailSources({
        direction: 1,
        firstIndex: -1,
        lastIndex: -1,
        notes: sparse,
        rows: 1,
      }),
    ).toStrictEqual([]);
  });
});
