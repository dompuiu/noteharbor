/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports, eslint/sort-keys, typescript/explicit-function-return-type, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style, unicorn-js/consistent-boolean-name -- The use-showcase-preview-controls module keeps the ported React structure and co-located handlers. */
import { createEffect } from "solid-js";
import type {
  ShowcasePreviewControlsOptions,
  ShowcasePreviewControlsResult,
} from "./use-showcase-preview-types";
import previewDataModule from "./use-showcase-preview-data";
import previewHandlerModule from "./use-showcase-preview-handlers";

interface ShowcasePreviewContext extends ShowcasePreviewControlsOptions {
  readonly restoreFocusReference: LockedReferenceObject<number | undefined>;
  readonly wasPreviewOpenReference: LockedReferenceObject<boolean>;
}

type PreviewContextSolid = Readonly<ShowcasePreviewContext>;

const { clearPreviewParameter: clearPreviewParameterSolid } = previewDataModule,
  {
    markPreviewOpenSeen: markPreviewOpenSeenSolid,
    restorePreviewFocus: restorePreviewFocusSolid,
    shouldClearPreview: shouldClearPreviewSolid,
    usePreviewControls: usePreviewControlsSolid,
  } = previewHandlerModule,
  createPreviewContextSolid = function createPreviewContextSolid(
    optionsSolid: ShowcasePreviewControlsOptions,
    restoreFocusReferenceSolid: LockedReferenceObject<number | undefined>,
    wasPreviewOpenReferenceSolid: LockedReferenceObject<boolean>,
  ): ShowcasePreviewContext {
    return {
      get activePreviewItem() {
        return optionsSolid.activePreviewItem;
      },
      get loading(): boolean {
        return optionsSolid.loading;
      },
      get location() {
        return optionsSolid.location;
      },
      get navigate(): ShowcasePreviewControlsOptions["navigate"] {
        return optionsSolid.navigate;
      },
      get nodes() {
        return optionsSolid.nodes;
      },
      get previewIndex(): number {
        return optionsSolid.previewIndex;
      },
      get previewItems() {
        return optionsSolid.previewItems;
      },
      get previewOpen(): boolean {
        return optionsSolid.previewOpen;
      },
      get previewParamRaw(): string | null {
        return optionsSolid.previewParamRaw;
      },
      get previewRequest() {
        return optionsSolid.previewRequest;
      },
      get sectionRef(): ShowcasePreviewContext["sectionRef"] {
        return optionsSolid.sectionRef;
      },
      get siblingTrayNodeId(): number | undefined {
        return optionsSolid.siblingTrayNodeId;
      },
      restoreFocusReference: restoreFocusReferenceSolid,
      wasPreviewOpenReference: wasPreviewOpenReferenceSolid,
    };
  },
  usePreviewOpenEffectSolid = function usePreviewOpenEffectSolid(
    contextSolid: Readonly<ShowcasePreviewContext>,
  ): void {
    createEffect(
      () => ({
        previewOpen: contextSolid.previewOpen,
        sectionRef: contextSolid.sectionRef,
        siblingTrayNodeId: contextSolid.siblingTrayNodeId,
      }),
      (stateSolid): void => {
        if (
          contextSolid.wasPreviewOpenReference.current &&
          !stateSolid.previewOpen
        ) {
          restorePreviewFocusSolid(
            contextSolid.restoreFocusReference,
            stateSolid.sectionRef,
            stateSolid.siblingTrayNodeId,
          );
        }
        markPreviewOpenSeenSolid(contextSolid, stateSolid.previewOpen);
      },
    );
  },
  // A `?preview=` that no longer resolves falls back to the same level without
  // The popover, so a stale link never leaves a blank overlay.
  useStalePreviewSolid = function useStalePreviewSolid(
    contextSolid: PreviewContextSolid,
  ): void {
    createEffect(
      () => {
        const locationSolid = contextSolid.location;
        return {
          location: {
            hash: locationSolid.hash,
            pathname: locationSolid.pathname,
            search: locationSolid.search,
          },
          navigate: contextSolid.navigate,
          shouldClear: shouldClearPreviewSolid(contextSolid),
        };
      },
      (stateSolid): void => {
        if (stateSolid.shouldClear) {
          clearPreviewParameterSolid(stateSolid.navigate, stateSolid.location);
        }
      },
    );
  },
  useShowcasePreviewControlsSolid = function useShowcasePreviewControlsSolid(
    optionsSolid: ShowcasePreviewControlsOptions,
  ): ShowcasePreviewControlsResult {
    const restoreFocusReferenceSolid: LockedReferenceObject<
        number | undefined
      > = { current: undefined },
      wasPreviewOpenReferenceSolid: LockedReferenceObject<boolean> = {
        current: false,
      },
      contextSolid = createPreviewContextSolid(
        optionsSolid,
        restoreFocusReferenceSolid,
        wasPreviewOpenReferenceSolid,
      );

    usePreviewOpenEffectSolid(contextSolid);
    useStalePreviewSolid(contextSolid);
    return usePreviewControlsSolid(contextSolid);
  };

export default useShowcasePreviewControlsSolid;
