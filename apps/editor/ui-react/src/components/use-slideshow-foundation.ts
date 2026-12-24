import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useRef,
  useState,
} from "react";
import type UiTypes from "../types/ui";
import toastModule from "./toast";
import usePacedMove from "../lib/use-paced-move";

interface SlideshowFoundation {
  readonly failedPlateSources: Readonly<Set<string>>;
  readonly markPlateFailed: (source: string) => void;
  readonly previewOpenRef: RefObject<boolean>;
  readonly previewTriggerRef: RefObject<LockedHTMLButtonElement | undefined>;
  readonly screenRef: RefObject<HTMLElement | null>;
  readonly shellToastRef: RefObject<UiTypes.ToastHandle | null> | undefined;
}

interface FailedPlateState {
  readonly failedPlateSources: Readonly<Set<string>>;
  readonly markPlateFailed: (source: string) => void;
}

interface SlideshowPacedMoves {
  readonly cancelPreviewMove: () => void;
  readonly cancelRoomMove: () => void;
  readonly requestPreviewMove: (move: () => void) => void;
  readonly requestRoomMove: (move: () => void) => void;
  readonly walking: boolean;
}

const { useToastHost } = toastModule,
  createMarkPlateFailed = function createMarkPlateFailed(
    setFailedPlateSources: Dispatch<SetStateAction<Readonly<Set<string>>>>,
  ): (source: string) => void {
    return (source: string): void => {
      setFailedPlateSources((current) => {
        if (current.has(source)) {
          return current;
        }
        const next = new Set([...current, source]);
        return next;
      });
    };
  },
  useFailedPlateSources = function useFailedPlateSources(): FailedPlateState {
    const [failedPlateSources, setFailedPlateSources] = useState<
        Readonly<Set<string>>
      >(() => new Set()),
      markPlateFailed = createMarkPlateFailed(setFailedPlateSources);
    return { failedPlateSources, markPlateFailed };
  },
  // The thumbnail the popover was opened from, so closing it returns the
  // Keyboard to that control rather than the room's section.
  useSlideshowFoundation = function useSlideshowFoundation(
    previewKind: string | undefined,
  ): SlideshowFoundation {
    const screenReference = useRef<HTMLElement | null>(null),
      { failedPlateSources, markPlateFailed } = useFailedPlateSources(),
      shellToastReference = useToastHost(),
      previewTriggerReference = useRef<LockedHTMLButtonElement | undefined>(
        undefined,
      ),
      previewOpenReference = useRef(Boolean(previewKind));
    return {
      failedPlateSources,
      markPlateFailed,
      previewOpenRef: previewOpenReference,
      previewTriggerRef: previewTriggerReference,
      screenRef: screenReference,
      shellToastRef: shellToastReference,
    };
  },
  useSlideshowPacedMoves =
    function useSlideshowPacedMoves(): SlideshowPacedMoves {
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
