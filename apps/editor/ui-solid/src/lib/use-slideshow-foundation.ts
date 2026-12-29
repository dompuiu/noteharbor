/* oxlint-disable eslint/max-lines-per-function, import/no-named-export, typescript/prefer-readonly-parameter-types, unicorn/no-null -- Slideshow foundation owns failed plate sources, focus refs, and paced moves. */
import { type Accessor, createSignal } from "solid-js";
import type UiTypes from "../types/ui";
import usePacedMove from "./use-paced-move";

interface SlideshowFoundation {
  readonly failedPlateSources: Readonly<Set<string>>;
  readonly markPlateFailed: (source: string) => void;
  readonly previewOpenRef: LockedReferenceObject<boolean>;
  readonly previewTriggerRef: LockedReferenceObject<
    LockedHTMLButtonElement | undefined
  >;
  readonly screenRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly shellToastRef:
    | LockedReferenceObject<UiTypes.ToastHandle | null>
    | undefined;
}

interface SlideshowPacedMoves {
  readonly cancelPreviewMove: () => void;
  readonly cancelRoomMove: () => void;
  readonly requestPreviewMove: (move: () => void) => void;
  readonly requestRoomMove: (move: () => void) => void;
  readonly walking: boolean;
}

const useFailedPlateSources = function useFailedPlateSources(): {
    readonly failedPlateSources: Accessor<Readonly<Set<string>>>;
    readonly markPlateFailed: (source: string) => void;
  } {
    const [failedPlateSources, setFailedPlateSources] = createSignal<
        Readonly<Set<string>>
      >(new Set()),
      markPlateFailed = function markPlateFailed(source: string): void {
        setFailedPlateSources((current) => {
          if (current.has(source)) {
            return current;
          }
          return new Set([...current, source]);
        });
      };
    return { failedPlateSources, markPlateFailed };
  },
  useSlideshowFoundation = function useSlideshowFoundation(
    previewKind: string | undefined,
    toastHandle?: UiTypes.ToastHandle,
  ): SlideshowFoundation {
    const screenReference: LockedReferenceObject<LockedHTMLElement | null> = {
        current: null,
      },
      { failedPlateSources, markPlateFailed } = useFailedPlateSources(),
      shellToastReference: LockedReferenceObject<UiTypes.ToastHandle | null> = {
        current: toastHandle ?? null,
      },
      previewTriggerReference: LockedReferenceObject<
        LockedHTMLButtonElement | undefined
      > = { current: undefined },
      previewOpenReference: LockedReferenceObject<boolean> = {
        current: Boolean(previewKind),
      };
    return {
      get failedPlateSources(): Readonly<Set<string>> {
        return failedPlateSources();
      },
      markPlateFailed,
      previewOpenRef: previewOpenReference,
      previewTriggerRef: previewTriggerReference,
      screenRef: screenReference,
      shellToastRef: shellToastReference,
    };
  },
  useSlideshowPacedMoves =
    function useSlideshowPacedMoves(): SlideshowPacedMoves {
      const room = usePacedMove(),
        preview = usePacedMove();
      return {
        cancelPreviewMove: preview.cancelPendingMove,
        cancelRoomMove: room.cancelPendingMove,
        requestPreviewMove: preview.requestMove,
        requestRoomMove: room.requestMove,
        get walking(): boolean {
          return room.walking;
        },
      };
    },
  slideshowFoundationModule = {
    useSlideshowFoundation,
    useSlideshowPacedMoves,
  };

export type { SlideshowFoundation, SlideshowPacedMoves };
export default slideshowFoundationModule;
