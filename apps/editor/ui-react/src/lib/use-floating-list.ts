"use no memo";

import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useEffectEvent,
  useState,
} from "react";
import floatingListModule from "./floating-list";

// The placement floatingListLayout picks in either of its two orientations.
interface FloatingListPosition {
  readonly bottom?: number;
  readonly left: number;
  readonly maxHeight: number;
  readonly top?: number;
  readonly width: number;
}

interface FloatingListEffectOptions {
  readonly anchorReference: LockedReferenceObject<LockedHTMLElement | null>;
  readonly contentHeight: number;
  readonly isOpen: boolean;
  readonly setPosition: Dispatch<
    SetStateAction<FloatingListPosition | undefined>
  >;
}

// Keeps a portalled option list attached to its field. `contentHeight` is the
// List's natural height, so a menu that would run off the bottom flips above
// The field instead of being cropped by the viewport.
const { floatingListLayout } = floatingListModule,
  makeFloatingListUpdate = function makeFloatingListUpdate(
    options: FloatingListEffectOptions,
  ): () => void {
    return (): void => {
      const element = options.anchorReference.current;
      if (!element) {
        return;
      }
      options.setPosition(floatingListLayout(element, options.contentHeight));
    };
  },
  startFloatingListTracking = function startFloatingListTracking(
    options: FloatingListEffectOptions,
  ): (() => void) | undefined {
    if (!options.isOpen) {
      return undefined;
    }
    const update = makeFloatingListUpdate(options);
    update();
    window.addEventListener("scroll", update, { capture: true });
    window.addEventListener("resize", update);
    return (): void => {
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  },
  useFloatingListPosition = function useFloatingListPosition(
    options: FloatingListEffectOptions,
  ): void {
    const startTracking = useEffectEvent(() =>
      startFloatingListTracking(options),
    );

    useEffect(
      () => startTracking(),
      [
        options.anchorReference,
        options.contentHeight,
        options.isOpen,
        options.setPosition,
      ],
    );
  },
  useFloatingList = function useFloatingList(
    isOpen: boolean,
    anchorReference: LockedReferenceObject<LockedHTMLElement | null>,
    contentHeight: number,
  ): FloatingListPosition | undefined {
    const [position, setPosition] = useState<
      FloatingListPosition | undefined
    >();
    useFloatingListPosition({
      anchorReference,
      contentHeight,
      isOpen,
      setPosition,
    });

    if (isOpen) {
      return position;
    }
    return undefined;
  };

export default useFloatingList;
