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
  syncSlideshowFocus = function syncSlideshowFocus(options: {
    readonly keyboardDisabled: boolean;
    readonly previewKind: string | undefined;
    readonly previewTriggerRef: {
      readonly current: LockedHTMLButtonElement | undefined;
    };
    readonly screenRef: { readonly current: LockedHTMLElement | null };
    readonly previewOpenRef: { readonly current: boolean };
  }): void {
    const {
        keyboardDisabled,
        previewKind,
        previewTriggerRef,
        screenRef,
        previewOpenRef,
      } = options,
      wasPreview = wasPreviewOpen(previewOpenRef, previewKind);

    if (
      keyboardDisabled ||
      (previewKind !== undefined && previewKind.length > 0)
    ) {
      return;
    }

    // Focus moves into the room when it opens, and again when a nested layer
    // (the Image popover or the Note editor) hands the keyboard back. Closing
    // The popover returns to the thumbnail that opened it when that control is
    // Still on screen.
    {
      const screen = screenRef.current,
        active = document.activeElement;

      if (
        !screen ||
        (active instanceof HTMLElement && screen.contains(active))
      ) {
        return;
      }

      {
        const trigger = resolvePreviewTrigger(previewTriggerRef, wasPreview);
        restoreRoomFocus(screen, trigger);
      }
    }
  },
  slideshowFocusModule = {
    syncSlideshowFocus,
  };

export default slideshowFocusModule;
