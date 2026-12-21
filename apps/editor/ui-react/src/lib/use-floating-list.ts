import { type RefObject, useEffect, useState } from "react";
import floatingListModule from "./floating-list";

// The placement floatingListLayout picks in either of its two orientations.
interface FloatingListPosition {
  bottom?: number;
  left: number;
  maxHeight: number;
  top?: number;
  width: number;
}

// Keeps a portalled option list attached to its field. `contentHeight` is the
// List's natural height, so a menu that would run off the bottom flips above
// The field instead of being cropped by the viewport.
const { floatingListLayout } = floatingListModule,
  useFloatingList = function useFloatingList(
    isOpen: boolean,
    anchorRef: RefObject<HTMLElement | null>,
    contentHeight: number,
  ): FloatingListPosition | undefined {
    const [position, setPosition] = useState<FloatingListPosition | undefined>(
      undefined,
    );

    useEffect(() => {
      if (!isOpen) {
        return;
      }
      const update = (): void => {
        const element = anchorRef.current;
        if (!element) {
          return;
        }
        setPosition(floatingListLayout(element, contentHeight));
      };
      update();
      window.addEventListener("scroll", update, { capture: true });
      window.addEventListener("resize", update);
      return () => {
        window.removeEventListener("scroll", update, true);
        window.removeEventListener("resize", update);
      };
    }, [anchorRef, contentHeight, isOpen]);

    if (isOpen) {
      return position;
    }
    return undefined;
  };

export default useFloatingList;
