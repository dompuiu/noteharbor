import { describe, expect, test } from "vitest";
import { act } from "@testing-library/react";
import fixturesModule from "../support/fixtures";
import previewSupportModule from "./use-showcase-preview.support";

const { makeNote, makeShowcaseNode } = fixturesModule,
  {
    OUT_OF_RANGE_INDEX,
    buildNodes,
    doesPreviewJumpAttempt,
    previewEndSequence,
    previewPagingStates,
    previewReturnToSecond,
    previewStartSequence,
    setup,
  } = previewSupportModule,
  openPreviewAttempt = function openPreviewAttempt(
    result: Parameters<typeof previewPagingStates>[0],
    node: ReturnType<typeof makeShowcaseNode> | undefined,
    kind: "back" | "front",
  ): string {
    act(() => {
      result.current.preview.openShowcasePreview(node, kind);
    });
    return result.current.location.search;
  },
  makeImagelessNode = function makeImagelessNode(): ReturnType<
    typeof makeShowcaseNode
  > {
    const returnValue = makeShowcaseNode({
      id: 13,
      node_type: "note",
      note: makeNote({ id: 103, images: [] }),
    });
    return returnValue;
  },
  makeChildBackNode = function makeChildBackNode(): ReturnType<
    typeof makeShowcaseNode
  > {
    const node = buildNodes()[0].children.at(0),
      returnValue = makeShowcaseNode({
        id: 10,
        node_type: "note",
        note: node?.note,
      });
    return returnValue;
  },
  verifyPreviewRejectsIneligibleCards =
    function verifyPreviewRejectsIneligibleCards(
      result: Parameters<typeof previewPagingStates>[0],
    ): void {
      expect(openPreviewAttempt(result, buildNodes()[0], "front")).toBe("");
      expect(openPreviewAttempt(result, makeImagelessNode(), "front")).toBe("");
    },
  verifyPreviewOpensBack = function verifyPreviewOpensBack(
    result: Parameters<typeof previewPagingStates>[0],
  ): void {
    expect(openPreviewAttempt(result, makeChildBackNode(), "back")).toBe(
      "?preview=10%3Aback",
    );
  },
  verifyOpensPreviewsOnlyForNoteCards =
    function verifyOpensPreviewsOnlyForNoteCards(): void {
      const { result } = setup();

      verifyPreviewRejectsIneligibleCards(result);
      verifyPreviewOpensBack(result);
    },
  verifyPreviewJumpAttempts = function verifyPreviewJumpAttempts(
    result: Parameters<typeof previewPagingStates>[0],
  ): void {
    const isMoved = doesPreviewJumpAttempt(result, (preview) =>
      preview.jumpShowcasePreview(2),
    );

    expect(isMoved).toBe(true);
    expect(result.current.location.search).toBe("?node=5&preview=10%3Aback");

    expect(
      doesPreviewJumpAttempt(result, (preview) =>
        preview.jumpShowcasePreview(OUT_OF_RANGE_INDEX),
      ),
    ).toBe(false);

    previewReturnToSecond(result);
  },
  verifyMovesSelectsSidesAndJumpsIn =
    function verifyMovesSelectsSidesAndJumpsIn(): void {
      const { result } = setup({
        initialEntry: "/showcases/1?preview=10:front",
      });

      previewPagingStates(result);
      verifyPreviewJumpAttempts(result);
    };

describe("useShowcasePreview navigation 1", () => {
  test("opens previews only for note cards with images", () => {
    expect.hasAssertions();

    verifyOpensPreviewsOnlyForNoteCards();
  });

  test("moves, selects sides, and jumps in an open preview", () => {
    expect.hasAssertions();

    verifyMovesSelectsSidesAndJumpsIn();
  });
});

describe("useShowcasePreview navigation 2", () => {
  test("starts and ends at the first and last preview items", () => {
    expect.hasAssertions();

    const { result } = setup({ initialEntry: "/showcases/1?preview=10:back" });

    expect(result.current.preview.previewIndex).toBe(1);

    previewStartSequence(result);
    previewEndSequence(result);
  });
});

describe("useShowcasePreview navigation 3", () => {
  test("ignores preview moves and jumps when no preview is open, then ends on the last item", () => {
    expect.hasAssertions();

    const { result } = setup();

    act(() => {
      result.current.preview.moveShowcasePreview(1);
      result.current.preview.selectShowcaseSide("back");
    });
    let isMoved = false;
    act(() => {
      isMoved = result.current.preview.endShowcasePreview();
    });

    expect(isMoved).toBe(true);
    expect(result.current.location.search).toBe("?preview=12%3Afront");
  });
});

describe("useShowcasePreview navigation 4", () => {
  test("closes a preview and falls back to the containing level", () => {
    expect.hasAssertions();

    const { result } = setup({
      initialEntry: "/showcases/1?node=5&preview=10:front",
    });

    act(() => {
      result.current.preview.closeShowcasePreview();
    });

    expect(result.current.location.search).toBe("?node=5");
  });
});

describe("useShowcasePreview navigation 5", () => {
  test("closes a valid preview over an unresolved node to its level", () => {
    expect.hasAssertions();

    const { result } = setup({
      initialEntry: "/showcases/1?node=999&preview=10:front",
    });

    act(() => {
      result.current.preview.closeShowcasePreview();
    });

    expect(result.current.location.search).toBe("?node=5");
  });
});

describe("useShowcasePreview navigation 6", () => {
  test("closes a preview with an invalid side and unresolved node", () => {
    expect.hasAssertions();

    const { result } = setup({
      initialEntry: "/showcases/1?node=999&preview=10:wat",
    });

    act(() => {
      result.current.preview.closeShowcasePreview();
    });

    expect(result.current.location.search).toBe("");
  });
});

describe("useShowcasePreview navigation 7", () => {
  test("ends the preview with nothing to show", () => {
    expect.hasAssertions();

    const { result } = setup({ nodes: [] });

    let isMoved = true;
    act(() => {
      isMoved = result.current.preview.endShowcasePreview();
    });

    expect(isMoved).toBe(false);
  });
});
