import { type Location, MemoryRouter, useLocation } from "react-router-dom";
import type {
  PresentationNote,
  PreviewKind,
  ShowcasePreviewItem,
} from "../../src/lib/showcase-screen";
import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import type DomainTypes from "../../src/types/domain";
import type { JSX } from "react";
import fixturesModule from "../support/fixtures";
import useShowcasePreview from "../../src/lib/use-showcase-preview";

interface PreviewController {
  readonly activePreviewItem: ShowcasePreviewItem | undefined;
  readonly changePresentIndex: (
    updater: number | ((current: number) => number),
  ) => void;
  readonly closePresentation: () => void;
  readonly closeShowcasePreview: () => void;
  readonly endShowcasePreview: () => boolean;
  readonly jumpShowcasePreview: (position: number) => boolean;
  readonly moveShowcasePreview: (offset: number) => void;
  readonly openPresentation: (nodeId?: number) => void;
  readonly openShowcasePreview: (
    node: DomainTypes.ShowcaseNode | undefined,
    kind: PreviewKind,
  ) => void;
  readonly presentIndex: number | undefined;
  readonly presentationNotes: readonly PresentationNote[];
  readonly previewIndex: number;
  readonly previewItems: readonly ShowcasePreviewItem[];
  readonly previewOpen: boolean;
  readonly selectShowcaseSide: (kind: string) => void;
  readonly startShowcasePreview: () => boolean;
}

interface PreviewHarness {
  readonly current: {
    readonly location: { readonly search: string };
    readonly preview: PreviewController;
  };
}

const { makeImage, makeNote, makeShowcaseNode } = fixturesModule,
  OUT_OF_RANGE_INDEX = 99,
  SECOND_NOTE_NODE_ID = 11,
  UNKNOWN_NODE_ID = 999,
  image = function image(type: "front" | "back"): DomainTypes.ImageRecord {
    return makeImage({
      localPath: `/api/images/notes/1/${type}.jpg`,
      type,
      variant: "full",
    });
  },
  buildNodes = function buildNodes(): readonly DomainTypes.ShowcaseNode[] {
    const first = makeNote({
        denomination: "20 lei",
        id: 100,
        images: [image("front"), image("back")],
        owned: true,
      }),
      second = makeNote({
        denomination: "5 lei",
        id: 101,
        images: [image("front")],
        owned: true,
      }),
      seen = makeNote({
        denomination: "Seen",
        id: 102,
        images: [image("front")],
        owned: false,
      });

    return [
      makeShowcaseNode({
        children: [
          makeShowcaseNode({
            id: 10,
            node_type: "note",
            note: first,
            note_id: 100,
          }),
        ],
        id: 5,
        name: "Group",
        node_type: "grouping",
      }),
      makeShowcaseNode({
        id: 11,
        node_type: "note",
        note: second,
        note_id: 101,
      }),
      makeShowcaseNode({
        id: 12,
        node_type: "note",
        note: seen,
        note_id: 102,
      }),
    ];
  },
  setup = function setup({
    initialEntry = "/showcases/1",
    nodes = buildNodes(),
  }: {
    readonly initialEntry?: string;
    readonly nodes?: readonly DomainTypes.ShowcaseNode[];
  } = {}): {
    result: {
      current: {
        location: Location;
        preview: {
          activePreviewItem: ShowcasePreviewItem | undefined;
          changePresentIndex: (
            updater: number | ((current: number) => number),
          ) => void;
          closePresentation: () => void;
          closeShowcasePreview: () => void;
          endShowcasePreview: () => boolean;
          jumpShowcasePreview: (position: number) => boolean;
          moveShowcasePreview: (offset: number) => void;
          openPresentation: (nodeId?: number) => void;
          openShowcasePreview: (
            node: DomainTypes.ShowcaseNode | undefined,
            kind: PreviewKind,
          ) => void;
          presentIndex: number | undefined;
          presentationNotes: readonly PresentationNote[];
          previewIndex: number;
          previewItems: readonly ShowcasePreviewItem[];
          previewOpen: boolean;
          selectShowcaseSide: (kind: string) => void;
          startShowcasePreview: () => boolean;
        };
      };
    };
    section: HTMLElement;
    unmount: () => void;
  } {
    const section = document.createElement("section"),
      sectionReference = { current: section },
      wrapper = ({
        children,
      }: {
        readonly children: LockedReactNode;
      }): JSX.Element => {
        const returnValue = (
          <MemoryRouter initialEntries={[initialEntry]}>
            {children}
          </MemoryRouter>
        );
        return returnValue;
      },
      { result, unmount } = renderHook(
        () => {
          const returnValue = {
            location: useLocation(),
            preview: useShowcasePreview({
              loading: false,
              nodes,
              sectionRef: sectionReference,
              siblingTrayNodeId: undefined,
            }),
          };
          return returnValue;
        },
        { wrapper },
      );
    return { result, section, unmount };
  },
  doesPreviewJumpAttempt = function doesPreviewJumpAttempt(
    result: PreviewHarness,
    isAction: (preview: PreviewController) => boolean,
  ): boolean {
    let isMoved = false;

    act(() => {
      isMoved = isAction(result.current.preview);
    });

    return isMoved;
  },
  previewPagingStates = function previewPagingStates(
    result: PreviewHarness,
  ): void {
    expect(result.current.preview.previewIndex).toBe(0);
    expect(result.current.preview.previewOpen).toBe(true);

    act(() => {
      result.current.preview.moveShowcasePreview(1);
    });

    expect(result.current.location.search).toBe("?node=5&preview=10%3Aback");

    act(() => {
      result.current.preview.selectShowcaseSide("front");
    });

    expect(result.current.location.search).toBe("?node=5&preview=10%3Afront");
  },
  previewStartSequence = function previewStartSequence(
    result: PreviewHarness,
  ): void {
    const isStarted = doesPreviewJumpAttempt(result, (preview) =>
      preview.startShowcasePreview(),
    );

    expect(isStarted).toBe(true);
    expect(result.current.location.search).toBe("?node=5&preview=10%3Afront");

    {
      const isStartedAgain = doesPreviewJumpAttempt(result, (preview) =>
        preview.startShowcasePreview(),
      );

      expect(isStartedAgain).toBe(false);
    }
  },
  previewEndSequence = function previewEndSequence(
    result: PreviewHarness,
  ): void {
    const isEnded = doesPreviewJumpAttempt(result, (preview) =>
      preview.endShowcasePreview(),
    );

    expect(isEnded).toBe(true);
    expect(result.current.location.search).toBe("?preview=12%3Afront");

    {
      const isEndedAgain = doesPreviewJumpAttempt(result, (preview) =>
        preview.endShowcasePreview(),
      );

      expect(isEndedAgain).toBe(false);
    }
  },
  presentationStep = function presentationStep(
    result: PreviewHarness,
    action: (preview: PreviewController) => void,
    expectedIndex: number | undefined,
  ): void {
    act(() => {
      action(result.current.preview);
    });

    expect(result.current.preview.presentIndex).toBe(expectedIndex);
  },
  closePresentationAfterAdvance = function closePresentationAfterAdvance(
    result: PreviewHarness,
  ): void {
    act(() => {
      result.current.preview.changePresentIndex((index) => index + 1);
    });
    act(() => {
      result.current.preview.closePresentation();
    });

    expect(result.current.preview.presentIndex).toBeUndefined();
  },
  previewReturnToSecond = function previewReturnToSecond(
    result: PreviewHarness,
  ): void {
    act(() => {
      result.current.preview.moveShowcasePreview(1);
    });

    expect(result.current.location.search).toBe("?preview=11%3Afront");
  };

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

describe("useShowcasePreview presentation", () => {
  test("opens, pages, and closes presentation over owned notes", () => {
    expect.hasAssertions();

    const { result } = setup();

    expect(result.current.preview.presentationNotes).toHaveLength(2);

    presentationStep(
      result,
      (preview) => {
        preview.openPresentation(SECOND_NOTE_NODE_ID);
      },
      1,
    );
    presentationStep(
      result,
      (preview) => {
        preview.changePresentIndex((index) => index + 1);
      },
      2,
    );
    presentationStep(
      result,
      (preview) => {
        preview.changePresentIndex(0);
      },
      0,
    );
    presentationStep(
      result,
      (preview) => {
        preview.openPresentation(UNKNOWN_NODE_ID);
      },
      0,
    );

    closePresentationAfterAdvance(result);
  });

  test("does not open presentation when the tree has no notes", () => {
    expect.hasAssertions();

    const { result } = setup({ nodes: [] });
    act(() => {
      result.current.preview.openPresentation(1);
    });

    expect(result.current.preview.presentIndex).toBeUndefined();
  });

  test("clamps a functional presentation update from a closed state", () => {
    expect.hasAssertions();

    const { result } = setup();
    act(() => {
      result.current.preview.changePresentIndex((index) => index + 2);
    });

    expect(result.current.preview.presentIndex).toBe(2);
  });
});

describe("useShowcasePreview stale links", () => {
  test("drops an unresolvable preview parameter while keeping other params", async () => {
    expect.hasAssertions();

    const { result } = setup({
      initialEntry: "/showcases/1?node=5&preview=999:front&extra=1",
    });

    await waitFor(() => {
      expect(result.current.location.search).toBe("?node=5&extra=1");
    });
  });

  test("drops a malformed preview parameter too", async () => {
    expect.hasAssertions();

    const { result } = setup({ initialEntry: "/showcases/1?preview=bad" });

    await waitFor(() => {
      expect(result.current.location.search).toBe("");
    });
  });
});
