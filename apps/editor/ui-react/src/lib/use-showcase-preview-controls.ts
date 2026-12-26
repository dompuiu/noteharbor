"use no memo";

import type {
  ShowcasePreviewControlsOptions,
  ShowcasePreviewControlsResult,
} from "./use-showcase-preview-types";
import { useEffect, useEffectEvent, useRef } from "react";
import previewHandlerModule from "./use-showcase-preview-handlers";

interface ShowcasePreviewContext extends ShowcasePreviewControlsOptions {
  readonly restoreFocusReference: LockedReferenceObject<number | undefined>;
  readonly wasPreviewOpenReference: LockedReferenceObject<boolean>;
}

type PreviewContext = Readonly<ShowcasePreviewContext>;

const {
    clearPreviewRequest,
    usePreviewControls,
    markPreviewOpenSeen,
    restorePreviewFocus,
    shouldClearPreview,
  } = previewHandlerModule,
  usePreviewOpenEffect = function usePreviewOpenEffect(
    context: Readonly<ShowcasePreviewContext>,
  ): void {
    const syncPreviewOpen = useEffectEvent((): void => {
      if (context.wasPreviewOpenReference.current && !context.previewOpen) {
        restorePreviewFocus(context);
      }
      markPreviewOpenSeen(context, context.previewOpen);
    });
    useEffect(() => {
      syncPreviewOpen();
    }, [context.previewOpen, context.sectionRef, context.siblingTrayNodeId]);
  },
  clearStalePreviewRequest = function clearStalePreviewRequest(
    context: Readonly<ShowcasePreviewContext>,
  ): void {
    if (shouldClearPreview(context)) {
      clearPreviewRequest(context);
    }
  },
  // A `?preview=` that no longer resolves falls back to the same level without
  // The popover, so a stale link never leaves a blank overlay.
  useStalePreview = function useStalePreview(context: PreviewContext): void {
    const clearStalePreview = useEffectEvent((): void => {
      clearStalePreviewRequest(context);
    });
    useEffect(() => {
      clearStalePreview();
    }, [
      context.loading,
      context.location.hash,
      context.location.pathname,
      context.location.search,
      context.navigate,
      context.previewIndex,
      context.previewOpen,
      context.previewParamRaw,
      context.previewRequest,
    ]);
  },
  useShowcasePreviewControls = function useShowcasePreviewControls(
    options: ShowcasePreviewControlsOptions,
  ): ShowcasePreviewControlsResult {
    const restoreFocusReference = useRef<number | undefined>(undefined),
      wasPreviewOpenReference = useRef(false),
      context: ShowcasePreviewContext = {
        ...options,
        restoreFocusReference,
        wasPreviewOpenReference,
      };
    usePreviewOpenEffect(context);
    useStalePreview(context);
    return usePreviewControls(context);
  };

export default useShowcasePreviewControls;
