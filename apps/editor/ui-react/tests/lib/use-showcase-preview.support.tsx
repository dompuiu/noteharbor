import { MemoryRouter, useLocation } from "react-router-dom";
import type {
  PresentationNote,
  PreviewKind,
  ShowcasePreviewItem,
} from "../../src/lib/showcase-screen";
import { act, renderHook } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import type { JSX } from "react";
import { expect } from "vitest";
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

interface PreviewResult {
  readonly current: {
    readonly location: { readonly search: string };
    readonly preview: PreviewController;
  };
}

interface PreviewSetup {
  readonly result: PreviewResult;
  readonly section: HTMLElement;
  readonly unmount: () => void;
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
  } = {}): PreviewSetup {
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
    result: PreviewResult,
    isAction: (preview: PreviewController) => boolean,
  ): boolean {
    let isMoved = false;

    act(() => {
      isMoved = isAction(result.current.preview);
    });

    return isMoved;
  },
  previewPagingStates = function previewPagingStates(
    result: PreviewResult,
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
    result: PreviewResult,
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
    result: PreviewResult,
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
    result: PreviewResult,
    action: (preview: PreviewController) => void,
    expectedIndex: number | undefined,
  ): void {
    act(() => {
      action(result.current.preview);
    });

    expect(result.current.preview.presentIndex).toBe(expectedIndex);
  },
  closePresentationAfterAdvance = function closePresentationAfterAdvance(
    result: PreviewResult,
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
    result: PreviewResult,
  ): void {
    act(() => {
      result.current.preview.moveShowcasePreview(1);
    });

    expect(result.current.location.search).toBe("?preview=11%3Afront");
  },
  previewSupport = {
    OUT_OF_RANGE_INDEX,
    SECOND_NOTE_NODE_ID,
    UNKNOWN_NODE_ID,
    buildNodes,
    closePresentationAfterAdvance,
    doesPreviewJumpAttempt,
    presentationStep,
    previewEndSequence,
    previewPagingStates,
    previewReturnToSecond,
    previewStartSequence,
    setup,
  };

export default previewSupport;
