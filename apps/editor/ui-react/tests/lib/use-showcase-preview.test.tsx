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
  } = previewSupportModule;

describe("useShowcasePreview navigation", () => {
  test("opens previews only for note cards with images", () => {
    expect.hasAssertions();

    const { result } = setup(),
      nodes = buildNodes();

    act(() => {
      result.current.preview.openShowcasePreview(nodes[0], "front");
    });

    expect(result.current.location.search).toBe("");

    act(() => {
      result.current.preview.openShowcasePreview(
        makeShowcaseNode({
          id: 13,
          node_type: "note",
          note: makeNote({ id: 103, images: [] }),
        }),
        "front",
      );
    });

    expect(result.current.location.search).toBe("");

    act(() => {
      result.current.preview.openShowcasePreview(
        makeShowcaseNode({
          id: 10,
          node_type: "note",
          note: buildNodes()[0].children.at(0)?.note,
        }),
        "back",
      );
    });

    expect(result.current.location.search).toBe("?preview=10%3Aback");
  });

  test("moves, selects sides, and jumps in an open preview", () => {
    expect.hasAssertions();

    const { result } = setup({ initialEntry: "/showcases/1?preview=10:front" });

    previewPagingStates(result);

    {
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
    }
  });

  test("starts and ends at the first and last preview items", () => {
    expect.hasAssertions();

    const { result } = setup({ initialEntry: "/showcases/1?preview=10:back" });

    expect(result.current.preview.previewIndex).toBe(1);

    previewStartSequence(result);
    previewEndSequence(result);
  });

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
