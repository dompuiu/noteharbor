export type Direction = "left" | "right" | "up" | "down";

// The arrow keys with h/j/k/l aliased onto them. A held Shift (or Caps Lock)
// spells the letters uppercase ("H", "L", …), so callers resolve the key
// through directionOf, which lowercases a single-character key before the
// lookup.
const arrowDirections: Record<string, Direction> = {
    ArrowLeft: "left",
    ArrowRight: "right",
    ArrowUp: "up",
    ArrowDown: "down",
    h: "left",
    j: "down",
    k: "up",
    l: "right",
  },
  // The controls that already activate on Enter/Space must receive those
  // presses instead of the room's global shortcuts.
  NATIVE_CONTROL_SELECTOR =
    "button, a[href], input, select, textarea, summary, [role='button']";

export function directionOf(event: { key: string }): Direction | undefined {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  return arrowDirections[key];
}

export function hasModifierPressed(event: {
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
}): boolean {
  return event.metaKey || event.ctrlKey || event.altKey;
}

export function isNativeControl(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    target.closest(NATIVE_CONTROL_SELECTOR) !== null
  );
}
