/* oxlint-disable eslint/max-lines-per-function, eslint/no-ternary, eslint/one-var, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style, unicorn/no-useless-undefined -- The showcase-sibling-tray-preview-state module keeps the ported React structure and co-located handlers. */
import { type Accessor, type Setter, createMemo, createSignal } from "solid-js";
import type DomainTypes from "../types/domain";
import type ShowcaseSiblingTrayTypes from "./showcase-sibling-tray-types";
import showcasePreviewModule from "../lib/showcase-preview";
import showcaseSiblingTrayChromeModule from "./showcase-sibling-tray-chrome";

type SiblingPreviewItem = ShowcaseSiblingTrayTypes["SiblingPreviewItem"];
type SiblingPreviewControls =
  ShowcaseSiblingTrayTypes["SiblingPreviewControls"];
type PreviewItemsSource =
  | readonly SiblingPreviewItem[]
  | (() => readonly SiblingPreviewItem[]);
type SiblingNotesSource =
  | readonly DomainTypes.Note[]
  | (() => readonly DomainTypes.Note[]);

interface OpenPreviewOptions {
  readonly previewItems: PreviewItemsSource;
  readonly previewReturnReference: LockedReferenceObject<
    LockedHTMLElement | undefined
  >;
  readonly setPreviewIndex: Setter<number | undefined>;
}

type OpenPreviewHandler = (
  siblingSolid: DomainTypes.Note,
  kindSolid: "front" | "back",
  triggerSolid: LockedHTMLElement | undefined,
) => void;

interface SiblingPreviewState {
  readonly previewIndex: number | undefined;
  readonly previewItem: SiblingPreviewItem | undefined;
  readonly previewReturnReference: LockedReferenceObject<
    LockedHTMLElement | undefined
  >;
  readonly setPreviewIndex: Setter<number | undefined>;
}

const { resolvePreviewItem: resolvePreviewItemSolid } =
    showcaseSiblingTrayChromeModule,
  {
    findShowcasePreviewIndex: findShowcasePreviewIndexSolid,
    getSiblingPreviewItems: getSiblingPreviewItemsSolid,
  } = showcasePreviewModule,
  readPreviewItemsSolid = function readPreviewItemsSolid(
    sourceSolid: PreviewItemsSource,
  ): readonly SiblingPreviewItem[] {
    if (typeof sourceSolid === "function") {
      return sourceSolid();
    }
    return sourceSolid;
  },
  readSiblingNotesSolid = function readSiblingNotesSolid(
    sourceSolid: SiblingNotesSource,
  ): readonly DomainTypes.Note[] {
    if (typeof sourceSolid === "function") {
      return sourceSolid();
    }
    return sourceSolid;
  },
  useSiblingTrayPreviewItemsSolid = function useSiblingTrayPreviewItemsSolid(
    siblingsSolid: SiblingNotesSource,
  ): Accessor<readonly SiblingPreviewItem[]> {
    return createMemo((): readonly SiblingPreviewItem[] =>
      getSiblingPreviewItemsSolid(readSiblingNotesSolid(siblingsSolid)),
    );
  },
  useSiblingTrayPreviewStateSolid = function useSiblingTrayPreviewStateSolid(
    previewItemsSolid: PreviewItemsSource,
  ): SiblingPreviewState {
    const previewReturnReference: LockedReferenceObject<
        LockedHTMLElement | undefined
      > = { current: undefined },
      [previewIndexSignal, setPreviewIndex] = createSignal<number | undefined>(
        undefined,
      ),
      previewItemSolid = createMemo((): SiblingPreviewItem | undefined =>
        resolvePreviewItemSolid(
          readPreviewItemsSolid(previewItemsSolid),
          previewIndexSignal(),
        ),
      );
    return {
      get previewIndex(): number | undefined {
        return previewIndexSignal();
      },
      get previewItem(): SiblingPreviewItem | undefined {
        return previewItemSolid();
      },
      previewReturnReference,
      setPreviewIndex,
    };
  },
  useOpenPreviewHandlerSolid = function useOpenPreviewHandlerSolid(
    optionsSolid: OpenPreviewOptions,
  ): OpenPreviewHandler {
    return (siblingSolid, kindSolid, triggerSolid): void => {
      const indexSolid = findShowcasePreviewIndexSolid(
        readPreviewItemsSolid(optionsSolid.previewItems),
        siblingSolid.id,
        kindSolid,
      );
      if (indexSolid < 0) {
        return;
      }
      Reflect.set(optionsSolid.previewReturnReference, "current", triggerSolid);
      optionsSolid.setPreviewIndex(indexSolid);
    };
  },
  useClosePreviewHandlerSolid = function useClosePreviewHandlerSolid(
    previewReturnReferenceSolid: LockedReferenceObject<
      LockedHTMLElement | undefined
    >,
    setPreviewIndexSolid: Setter<number | undefined>,
  ): () => void {
    return (): void => {
      setPreviewIndexSolid(undefined);
      requestAnimationFrame(() => {
        previewReturnReferenceSolid.current?.focus();
      });
    };
  },
  createStepPreviewHandlerSolid = function createStepPreviewHandlerSolid(
    previewItemsSolid: PreviewItemsSource,
    setPreviewIndexSolid: Setter<number | undefined>,
  ): (offsetSolid: number) => void {
    return (offsetSolid): void => {
      setPreviewIndexSolid((currentSolid) => {
        if (currentSolid === undefined) {
          return currentSolid;
        }
        const itemCountSolid = readPreviewItemsSolid(previewItemsSolid).length;
        return (currentSolid + offsetSolid + itemCountSolid) % itemCountSolid;
      });
    };
  },
  createJumpPreviewHandlerSolid = function createJumpPreviewHandlerSolid(
    previewItemsSolid: PreviewItemsSource,
    setPreviewIndexSolid: Setter<number | undefined>,
  ): (positionSolid: number) => void {
    return (positionSolid): void => {
      const previewIndexSolid = positionSolid - 1;
      if (
        previewIndexSolid >= 0 &&
        previewIndexSolid < readPreviewItemsSolid(previewItemsSolid).length
      ) {
        setPreviewIndexSolid(previewIndexSolid);
      }
    };
  },
  createSelectPreviewSideHandlerSolid =
    function createSelectPreviewSideHandlerSolid(
      previewItemSolid:
        | SiblingPreviewItem
        | undefined
        | (() => SiblingPreviewItem | undefined),
      previewItemsSolid: PreviewItemsSource,
      setPreviewIndexSolid: Setter<number | undefined>,
    ): (kindSolid: string) => void {
      return (kindSolid): void => {
        const currentPreviewSolid =
          typeof previewItemSolid === "function"
            ? previewItemSolid()
            : previewItemSolid;
        if (!currentPreviewSolid) {
          return;
        }
        const indexSolid = readPreviewItemsSolid(previewItemsSolid).findIndex(
          (itemSolid) =>
            itemSolid.nodeId === currentPreviewSolid.nodeId &&
            itemSolid.kind === kindSolid,
        );
        if (indexSolid !== -1) {
          setPreviewIndexSolid(indexSolid);
        }
      };
    },
  useSiblingTrayPreviewControlsSolid =
    function useSiblingTrayPreviewControlsSolid(
      previewItemsSolid: PreviewItemsSource,
    ): SiblingPreviewControls {
      const stateSolid = useSiblingTrayPreviewStateSolid(previewItemsSolid),
        openPreviewSolid = useOpenPreviewHandlerSolid({
          previewItems: previewItemsSolid,
          previewReturnReference: stateSolid.previewReturnReference,
          setPreviewIndex: stateSolid.setPreviewIndex,
        }),
        closePreviewSolid = useClosePreviewHandlerSolid(
          stateSolid.previewReturnReference,
          stateSolid.setPreviewIndex,
        ),
        jumpPreviewSolid = createJumpPreviewHandlerSolid(
          previewItemsSolid,
          stateSolid.setPreviewIndex,
        ),
        stepPreviewSolid = createStepPreviewHandlerSolid(
          previewItemsSolid,
          stateSolid.setPreviewIndex,
        ),
        selectPreviewSideSolid = createSelectPreviewSideHandlerSolid(
          (): SiblingPreviewItem | undefined => stateSolid.previewItem,
          previewItemsSolid,
          stateSolid.setPreviewIndex,
        );
      return {
        closePreview: closePreviewSolid,
        jumpPreview: jumpPreviewSolid,
        openPreview: openPreviewSolid,
        get previewIndex(): number | undefined {
          return stateSolid.previewIndex;
        },
        get previewItem(): SiblingPreviewItem | undefined {
          return stateSolid.previewItem;
        },
        selectPreviewSide: selectPreviewSideSolid,
        stepPreview: stepPreviewSolid,
      };
    },
  showcaseSiblingTrayPreviewStateModuleSolid = {
    useSiblingTrayPreviewControls: useSiblingTrayPreviewControlsSolid,
    useSiblingTrayPreviewItems: useSiblingTrayPreviewItemsSolid,
  };

export default showcaseSiblingTrayPreviewStateModuleSolid;
