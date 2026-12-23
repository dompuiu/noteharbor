import { type RefObject, useRef, useState } from "react";
import type UiTypes from "../types/ui";
import toastModule from "./toast";
import usePacedMove from "../lib/use-paced-move";

const { useToastHost } = toastModule,
  useSlideshowFoundation = function useSlideshowFoundation(
    previewKind: string | undefined,
  ): {
    failedPlateSources: Readonly<Set<string>>;
    markPlateFailed: (source: string) => void;
    previewOpenRef: RefObject<boolean>;
    previewTriggerRef: RefObject<LockedHTMLButtonElement | undefined>;
    screenRef: RefObject<HTMLElement | null>;
    shellToastRef: RefObject<UiTypes.ToastHandle | null> | undefined;
  } {
    const screenReference = useRef<HTMLElement | null>(null),
      [failedPlateSources, setFailedPlateSources] = useState<
        Readonly<Set<string>>
      >(() => new Set()),
      shellToastReference = useToastHost(),
      // The thumbnail the popover was opened from, so closing it returns the
      // Keyboard to that control rather than the room's section.
      previewTriggerReference = useRef<LockedHTMLButtonElement | undefined>(
        undefined,
      ),
      previewOpenReference = useRef(Boolean(previewKind));
    {
      const markPlateFailed = function markPlateFailed(source: string): void {
        setFailedPlateSources((current) => {
          if (current.has(source)) {
            return current;
          }
          const next = new Set([...current, source]);
          return next;
        });
      };

      return {
        failedPlateSources,
        markPlateFailed,
        previewOpenRef: previewOpenReference,
        previewTriggerRef: previewTriggerReference,
        screenRef: screenReference,
        shellToastRef: shellToastReference,
      };
    }
  },
  useSlideshowPacedMoves = function useSlideshowPacedMoves(): {
    cancelPreviewMove: () => void;
    cancelRoomMove: () => void;
    requestPreviewMove: (move: () => void) => void;
    requestRoomMove: (move: () => void) => void;
    walking: boolean;
  } {
    const {
        cancelPendingMove: cancelRoomMove,
        requestMove: requestRoomMove,
        walking,
      } = usePacedMove(),
      {
        cancelPendingMove: cancelPreviewMove,
        requestMove: requestPreviewMove,
      } = usePacedMove();

    return {
      cancelPreviewMove,
      cancelRoomMove,
      requestPreviewMove,
      requestRoomMove,
      walking,
    };
  },
  slideshowFoundationModule = {
    useSlideshowFoundation,
    useSlideshowPacedMoves,
  };

export default slideshowFoundationModule;
