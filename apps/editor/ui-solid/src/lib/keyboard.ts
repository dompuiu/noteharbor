/* oxlint-disable import/no-named-export -- Ported catalog code preserves the existing app style and co-located scenario tests; these rules record the port baseline. */
type Direction = "left" | "right" | "up" | "down";

// The arrow keys with `h/j/k/l` aliased onto them. A held Shift (or Caps Lock)
// Spells the letters uppercase ("H", "L", …), so callers resolve the key
// Through directionOf, which lowercases a single-character key before the
// Lookup.
const arrowDirections: Record<string, Direction> = {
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
    "button, a[href], input, select, textarea, summary, [role='button']",
  directionOf = function directionOf(event: {
    readonly key: string;
  }): Direction | undefined {
    const { key } = event;
    let lookupKey = key;
    if (key.length === 1) {
      lookupKey = key.toLowerCase();
    }
    return arrowDirections[lookupKey];
  },
  hasModifierPressed = function hasModifierPressed(event: {
    readonly metaKey: boolean;
    readonly ctrlKey: boolean;
    readonly altKey: boolean;
  }): boolean {
    const hasMeta = event.metaKey,
      hasControl = event.ctrlKey,
      hasAlt = event.altKey;
    return hasMeta || hasControl || hasAlt;
  },
  isNativeControl = function isNativeControl(
    target?: LockedEventTarget,
  ): boolean {
    return (
      target instanceof Element &&
      target.closest(NATIVE_CONTROL_SELECTOR) !== null
    );
  },
  keyboardModule = {
    directionOf,
    hasModifierPressed,
    isNativeControl,
  };

export type { Direction };
export default keyboardModule;
