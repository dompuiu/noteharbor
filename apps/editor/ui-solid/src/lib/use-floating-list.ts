/* oxlint-disable eslint/max-lines-per-function -- Floating list hook tracks viewport position and scroll/resize listeners. */
import { type Accessor, createEffect, createSignal } from "solid-js";
import floatingListModule from "./floating-list";

// The placement floatingListLayout picks in either of its two orientations.
interface FloatingListPosition {
  readonly bottom?: number;
  readonly left: number;
  readonly maxHeight: number;
  readonly top?: number;
  readonly width: number;
}

interface ElementBox {
  readonly current?: LockedHTMLElement;
}

interface FloatingListEffectOptions {
  readonly anchorReference: ElementBox;
  readonly contentHeight: number;
  readonly isOpen: boolean;
  readonly setPosition: (position: FloatingListPosition | undefined) => void;
}

const { floatingListLayout } = floatingListModule,
  startFloatingListTracking = function startFloatingListTracking(
    options: FloatingListEffectOptions,
  ): (() => void) | undefined {
    if (!options.isOpen) {
      return undefined;
    }
    const update = function update(): void {
      const element = options.anchorReference.current;
      if (!element) {
        return;
      }
      options.setPosition(floatingListLayout(element, options.contentHeight));
    };
    update();
    window.addEventListener("scroll", update, { capture: true });
    window.addEventListener("resize", update);
    return (): void => {
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  },
  // Keeps a portalled option list attached to its field. `contentHeight` is the
  // List's natural height, so a menu that would run off the bottom flips above
  // The field instead of being cropped by the viewport.
  useFloatingList = function useFloatingList(
    isOpen: () => boolean,
    anchorReference: ElementBox,
    contentHeight: () => number,
  ): Accessor<FloatingListPosition | undefined> {
    const [position, setPosition] = createSignal<
      FloatingListPosition | undefined
    >();
    createEffect(() => {
      const options = {
        anchorReference,
        contentHeight: contentHeight(),
        isOpen: isOpen(),
        setPosition,
      };
      return options;
    }, startFloatingListTracking);
    return (): FloatingListPosition | undefined => {
      if (isOpen()) {
        return position();
      }
      return undefined;
    };
  };

export default useFloatingList;
