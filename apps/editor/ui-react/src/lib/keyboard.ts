type Direction = "left" | "right" | "up" | "down";

// The arrow keys with `h/j/k/l` aliased onto them. A held Shift (or Caps Lock)
// Spells the letters uppercase ("H", "L", …), so callers resolve the key
// Through directionOf, which lowercases a single-character key before the
// Lookup.
let arrowDirections: Record<string, Direction> = {
    ArrowDown: "down",
    ArrowLeft: "left",
    ArrowRight: "right",
    ArrowUp: "up",
    h: "left",
    j: "down",
    k: "up",
    l: "right",
  },
  // The controls that already activate on Enter/Space must receive those
  // Presses instead of the room's global shortcuts.
  NATIVE_CONTROL_SELECTOR =
    "button, a[href], input, select, textarea, summary, [role='button']";

const directionOf = function directionOf(event: {
    key: string;
  }): Direction | undefined {
    let key;
    if (event.key.length === 1) {
      key = event.key.toLowerCase();
    } else {
      key = event.key;
    }

    return arrowDirections[key];
  },
  hasModifierPressed = function hasModifierPressed(event: {
    metaKey: boolean;
    ctrlKey: boolean;
    altKey: boolean;
  }): boolean {
    return event.metaKey || event.ctrlKey || event.altKey;
  },
  isNativeControl = function isNativeControl(
    target: EventTarget | undefined,
  ): boolean {
    return (
      target instanceof Element &&
      target.closest(NATIVE_CONTROL_SELECTOR) != undefined
    );
  },
  keyboardModule = {
    directionOf,
    hasModifierPressed,
    isNativeControl,
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { Direction };

export default keyboardModule;
