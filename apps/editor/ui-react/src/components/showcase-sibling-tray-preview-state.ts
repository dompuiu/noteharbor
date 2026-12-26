"use no memo";

import {
  type Dispatch,
  type SetStateAction,
  useMemo,
  useRef,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import type ShowcaseSiblingTrayTypes from "./showcase-sibling-tray-types";
import showcasePreviewModule from "../lib/showcase-preview";
import showcaseSiblingTrayChromeModule from "./showcase-sibling-tray-chrome";

type SiblingPreviewItem = ShowcaseSiblingTrayTypes["SiblingPreviewItem"];
type SiblingPreviewControls =
  ShowcaseSiblingTrayTypes["SiblingPreviewControls"];

interface OpenPreviewOptions {
  readonly previewItems: readonly SiblingPreviewItem[];
  readonly previewReturnReference: LockedReferenceObject<
    LockedHTMLElement | undefined
  >;
  readonly setPreviewIndex: Dispatch<SetStateAction<number | undefined>>;
}

type OpenPreviewHandler = (
  sibling: DomainTypes.Note,
  kind: "front" | "back",
  trigger: LockedHTMLElement | undefined,
) => void;

interface SiblingPreviewState {
  readonly previewIndex: number | undefined;
  readonly previewItem: SiblingPreviewItem | undefined;
  readonly previewReturnReference: LockedReferenceObject<
    LockedHTMLElement | undefined
  >;
  readonly setPreviewIndex: Dispatch<SetStateAction<number | undefined>>;
}

const { resolvePreviewItem } = showcaseSiblingTrayChromeModule,
  { findShowcasePreviewIndex, getSiblingPreviewItems } = showcasePreviewModule,
  useSiblingTrayPreviewItems = function useSiblingTrayPreviewItems(
    siblings: readonly DomainTypes.Note[],
  ): readonly SiblingPreviewItem[] {
    return useMemo(
      (): readonly SiblingPreviewItem[] => getSiblingPreviewItems(siblings),
      [siblings],
    );
  },
  useSiblingTrayPreviewState = function useSiblingTrayPreviewState(
    previewItems: readonly SiblingPreviewItem[],
  ): SiblingPreviewState {
    const previewReturnReference = useRef<LockedHTMLElement | undefined>(
        undefined,
      ),
      [previewIndex, setPreviewIndex] = useState<number | undefined>(),
      previewItem = resolvePreviewItem(previewItems, previewIndex);
    return {
      previewIndex,
      previewItem,
      previewReturnReference,
      setPreviewIndex,
    };
  },
  useOpenPreviewHandler = function useOpenPreviewHandler(
    options: OpenPreviewOptions,
  ): OpenPreviewHandler {
    return (sibling, kind, trigger): void => {
      const index = findShowcasePreviewIndex(
        options.previewItems,
        sibling.id,
        kind,
      );
      if (index < 0) {
        return;
      }
      Reflect.set(options.previewReturnReference, "current", trigger);
      options.setPreviewIndex(index);
    };
  },
  useClosePreviewHandler = function useClosePreviewHandler(
    previewReturnReference: LockedReferenceObject<
      LockedHTMLElement | undefined
    >,
    setPreviewIndex: Dispatch<SetStateAction<number | undefined>>,
  ): () => void {
    return (): void => {
      setPreviewIndex(undefined);
      requestAnimationFrame(() => previewReturnReference.current?.focus());
    };
  },
  createStepPreviewHandler = function createStepPreviewHandler(
    previewItems: readonly SiblingPreviewItem[],
    setPreviewIndex: Dispatch<SetStateAction<number | undefined>>,
  ): (offset: number) => void {
    return (offset): void => {
      setPreviewIndex((current) => {
        if (current === undefined) {
          return current;
        }
        return (current + offset + previewItems.length) % previewItems.length;
      });
    };
  },
  createJumpPreviewHandler = function createJumpPreviewHandler(
    previewItems: readonly SiblingPreviewItem[],
    setPreviewIndex: Dispatch<SetStateAction<number | undefined>>,
  ): (position: number) => void {
    return (position): void => {
      const previewIndex = position - 1;
      if (previewIndex >= 0 && previewIndex < previewItems.length) {
        setPreviewIndex(previewIndex);
      }
    };
  },
  createSelectPreviewSideHandler = function createSelectPreviewSideHandler(
    previewItem: SiblingPreviewItem | undefined,
    previewItems: readonly SiblingPreviewItem[],
    setPreviewIndex: Dispatch<SetStateAction<number | undefined>>,
  ): (kind: string) => void {
    return (kind): void => {
      if (!previewItem) {
        return;
      }
      const index = previewItems.findIndex(
        (item) => item.nodeId === previewItem.nodeId && item.kind === kind,
      );
      if (index !== -1) {
        setPreviewIndex(index);
      }
    };
  },
  useSiblingTrayPreviewOpenAction = function useSiblingTrayPreviewOpenAction(
    previewItems: readonly SiblingPreviewItem[],
    previewState: SiblingPreviewState,
  ): Pick<SiblingPreviewControls, "openPreview"> {
    return {
      openPreview: useOpenPreviewHandler({
        previewItems,
        previewReturnReference: previewState.previewReturnReference,
        setPreviewIndex: previewState.setPreviewIndex,
      }),
    };
  },
  useSiblingTrayPreviewCloseAction = function useSiblingTrayPreviewCloseAction(
    previewState: SiblingPreviewState,
  ): Pick<SiblingPreviewControls, "closePreview"> {
    return {
      closePreview: useClosePreviewHandler(
        previewState.previewReturnReference,
        previewState.setPreviewIndex,
      ),
    };
  },
  useSiblingTrayPreviewNavigation = function useSiblingTrayPreviewNavigation(
    previewItems: readonly SiblingPreviewItem[],
    previewState: SiblingPreviewState,
  ): Pick<SiblingPreviewControls, "jumpPreview" | "stepPreview"> {
    return {
      jumpPreview: createJumpPreviewHandler(
        previewItems,
        previewState.setPreviewIndex,
      ),
      stepPreview: createStepPreviewHandler(
        previewItems,
        previewState.setPreviewIndex,
      ),
    };
  },
  useSiblingTrayPreviewSideAction = function useSiblingTrayPreviewSideAction(
    previewItems: readonly SiblingPreviewItem[],
    previewState: SiblingPreviewState,
  ): Pick<SiblingPreviewControls, "selectPreviewSide"> {
    return {
      selectPreviewSide: createSelectPreviewSideHandler(
        previewState.previewItem,
        previewItems,
        previewState.setPreviewIndex,
      ),
    };
  },
  useSiblingTrayPreviewControls = function useSiblingTrayPreviewControls(
    previewItems: readonly SiblingPreviewItem[],
  ): SiblingPreviewControls {
    const state = useSiblingTrayPreviewState(previewItems);
    return {
      ...useSiblingTrayPreviewOpenAction(previewItems, state),
      ...useSiblingTrayPreviewCloseAction(state),
      ...useSiblingTrayPreviewNavigation(previewItems, state),
      ...useSiblingTrayPreviewSideAction(previewItems, state),
      previewIndex: state.previewIndex,
      previewItem: state.previewItem,
    };
  },
  showcaseSiblingTrayPreviewStateModule = {
    useSiblingTrayPreviewControls,
    useSiblingTrayPreviewItems,
  };

export default showcaseSiblingTrayPreviewStateModule;
