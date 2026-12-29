/* oxlint-disable eslint/max-lines-per-function, eslint/one-var, import/no-named-export, typescript/prefer-readonly-parameter-types -- Ported catalog code preserves the existing app style and co-located scenario tests; these rules record the port baseline. */
interface SyncSlideshowFocusOptions {
  readonly keyboardDisabled: boolean;
  readonly previewKind: string | undefined;
  readonly previewOpenRef: LockedReferenceObject<boolean>;
  readonly previewTriggerRef: LockedReferenceObject<
    LockedHTMLButtonElement | undefined
  >;
  readonly screenRef: LockedReferenceObject<LockedHTMLElement | null>;
}

const wasPreviewOpenSolid = function wasPreviewOpenSolid(
    optionsSolid: SyncSlideshowFocusOptions,
  ): boolean {
    const wasPreviewSolid = optionsSolid.previewOpenRef.current;
    optionsSolid.previewOpenRef.current = Boolean(optionsSolid.previewKind);
    return wasPreviewSolid;
  },
  resolvePreviewTriggerSolid = function resolvePreviewTriggerSolid(
    optionsSolid: SyncSlideshowFocusOptions,
    wasPreviewSolid: boolean,
  ): LockedHTMLButtonElement | undefined {
    const triggerSolid = optionsSolid.previewTriggerRef.current;
    optionsSolid.previewTriggerRef.current = undefined;
    if (!wasPreviewSolid) {
      return undefined;
    }
    if (triggerSolid?.isConnected === true) {
      return triggerSolid;
    }
    return undefined;
  },
  restoreRoomFocusSolid = function restoreRoomFocusSolid(
    screenSolid: LockedHTMLElement,
    triggerSolid: LockedHTMLButtonElement | undefined,
  ): void {
    if (triggerSolid) {
      triggerSolid.focus({ preventScroll: true });
      return;
    }
    screenSolid.focus({ preventScroll: true });
  },
  isFocusHeldSolid = function isFocusHeldSolid(
    optionsSolid: SyncSlideshowFocusOptions,
  ): boolean {
    return (
      optionsSolid.keyboardDisabled ||
      (optionsSolid.previewKind !== undefined &&
        optionsSolid.previewKind.length > 0)
    );
  },
  syncSlideshowFocusSolid = function syncSlideshowFocusSolid(
    optionsSolid: SyncSlideshowFocusOptions,
  ): void {
    const wasPreviewSolid = wasPreviewOpenSolid(optionsSolid);
    if (isFocusHeldSolid(optionsSolid)) {
      return;
    }
    const { screenRef } = optionsSolid,
      screenSolid = screenRef.current,
      activeSolid = document.activeElement;
    if (
      !screenSolid ||
      (activeSolid instanceof HTMLElement && screenSolid.contains(activeSolid))
    ) {
      return;
    }
    restoreRoomFocusSolid(
      screenSolid,
      resolvePreviewTriggerSolid(optionsSolid, wasPreviewSolid),
    );
  },
  slideshowFocusModuleSolid = {
    syncSlideshowFocus: syncSlideshowFocusSolid,
  };

export default slideshowFocusModuleSolid;
