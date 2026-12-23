import { useEffect, useState } from "react";
import floatingListModule from "./floating-list";

// The placement floatingListLayout picks in either of its two orientations.
interface FloatingListPosition {
  readonly bottom?: number;
  readonly left: number;
  readonly maxHeight: number;
  readonly top?: number;
  readonly width: number;
}

// Keeps a portalled option list attached to its field. `contentHeight` is the
// List's natural height, so a menu that would run off the bottom flips above
// The field instead of being cropped by the viewport.
const { floatingListLayout } = floatingListModule,
  useFloatingList = function useFloatingList(
    isOpen: boolean,
    anchorReference: LockedReferenceObject<LockedHTMLElement | null>,
    contentHeight: number,
  ): FloatingListPosition | undefined {
    const [position, setPosition] = useState<
      FloatingListPosition | undefined
    >();

    useEffect((): undefined | (() => void) => {
      if (!isOpen) {
        return undefined;
      }
      const update = (): void => {
        const element = anchorReference.current;
        if (!element) {
          return;
        }
        setPosition(floatingListLayout(element, contentHeight));
      };
      update();
      window.addEventListener("scroll", update, { capture: true });
      window.addEventListener("resize", update);
      return (): void => {
        window.removeEventListener("scroll", update, true);
        window.removeEventListener("resize", update);
      };
    }, [anchorReference, contentHeight, isOpen]);

    if (isOpen) {
      return position;
    }
    return undefined;
  };

export default useFloatingList;
