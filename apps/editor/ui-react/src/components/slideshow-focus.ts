interface SyncSlideshowFocusOptions {
  readonly keyboardDisabled: boolean;
  readonly previewKind: string | undefined;
  readonly previewTriggerRef: {
    readonly current: LockedHTMLButtonElement | undefined;
  };
  readonly screenRef: { readonly current: LockedHTMLElement | null };
  readonly previewOpenRef: { readonly current: boolean };
}

const wasPreviewOpen = function wasPreviewOpen(
    previewOpenReference: { readonly current: boolean },
    previewKind: string | undefined,
  ): boolean {
    const wasPreview = previewOpenReference.current;
    Reflect.set(previewOpenReference, "current", Boolean(previewKind));
    return wasPreview;
  },
  resolvePreviewTrigger = function resolvePreviewTrigger(
    previewTriggerReference: {
      readonly current: LockedHTMLButtonElement | undefined;
    },
    wasPreview: boolean,
  ): LockedHTMLButtonElement | undefined {
    const trigger = previewTriggerReference.current;
    Reflect.set(previewTriggerReference, "current", undefined);
    if (!wasPreview) {
      return undefined;
    }
    if (trigger?.isConnected === true) {
      return trigger;
    }
    return undefined;
  },
  restoreRoomFocus = function restoreRoomFocus(
    screen: LockedHTMLElement,
    trigger: LockedHTMLButtonElement | undefined,
  ): void {
    if (trigger) {
      trigger.focus({ preventScroll: true });
      return;
    }
    screen.focus({ preventScroll: true });
  },
  isFocusHeld = function isFocusHeld(
    options: SyncSlideshowFocusOptions,
  ): boolean {
    return (
      options.keyboardDisabled ||
      (options.previewKind !== undefined && options.previewKind.length > 0)
    );
  },
  focusRoom = function focusRoom(
    options: SyncSlideshowFocusOptions,
    wasPreview: boolean,
  ): void {
    const { previewTriggerRef, screenRef } = options,
      screen = screenRef.current,
      active = document.activeElement;
    if (!screen || (active instanceof HTMLElement && screen.contains(active))) {
      return;
    }
    {
      const trigger = resolvePreviewTrigger(previewTriggerRef, wasPreview);
      restoreRoomFocus(screen, trigger);
    }
  },
  // Focus moves into the room when it opens, and again when a nested layer
  // (the Image popover or the Note editor) hands the keyboard back. Closing
  // The popover returns to the thumbnail that opened it when that control is
  // Still on screen.
  syncSlideshowFocus = function syncSlideshowFocus(
    options: SyncSlideshowFocusOptions,
  ): void {
    const wasPreview = wasPreviewOpen(
      options.previewOpenRef,
      options.previewKind,
    );
    if (isFocusHeld(options)) {
      return;
    }
    focusRoom(options, wasPreview);
  },
  slideshowFocusModule = {
    syncSlideshowFocus,
  };

export default slideshowFocusModule;
