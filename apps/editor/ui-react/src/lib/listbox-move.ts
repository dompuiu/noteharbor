import keyboardModule from "./keyboard";

// One keyboard move over a list of rows. A combobox moves a highlight and
// Owns Enter/Escape/Tab; a row list moves focus and can page. They do not
// Share a hook, but they do share the four directions and the Home/End and
// Page keys, so that key table lives here once.
type ListboxMove =
  | { readonly type: "step"; readonly delta: -1 | 1 }
  | { readonly type: "page"; readonly delta: -1 | 1 }
  | { readonly type: "edge"; readonly edge: "start" | "end" };

interface ResolveListboxMoveOptions {
  // Left/Right walk the list too, as the Compare tray does.
  readonly horizontal?: boolean;
  // PageUp/PageDown are moves; lists that do not page leave this off.
  readonly page?: boolean;
  // False keeps Shift+Arrow out of the step table, so the caller's own
  // Shift guard decides what that press means (the Table's modes).
  readonly shiftSteps?: boolean;
}

const { directionOf } = keyboardModule,
  edgeMove = function edgeMove(key: string): ListboxMove | undefined {
    if (key === "Home") {
      return { edge: "start", type: "edge" };
    }

    if (key === "End") {
      return { edge: "end", type: "edge" };
    }

    return undefined;
  },
  pageMove = function pageMove(
    key: string,
    isPageEnabled: boolean,
  ): ListboxMove | undefined {
    if (!isPageEnabled) {
      return undefined;
    }

    if (key === "PageDown") {
      return { delta: 1, type: "page" };
    }

    if (key === "PageUp") {
      return { delta: -1, type: "page" };
    }

    return undefined;
  },
  hasUppercaseKey = function hasUppercaseKey(key: string): boolean {
    // A shifted letter is not one of the aliases here: the sites that accept
    // `h/j/k/l` bind the unshifted key, and Shift+J was never a step. Caps Lock
    // Spells the same key uppercase, and that was never a step either.
    return key.length === 1 && key !== key.toLowerCase();
  },
  stepMove = function stepMove(
    event: { readonly key: string; readonly shiftKey: boolean },
    isHorizontal: boolean,
  ): ListboxMove | undefined {
    const direction = directionOf(event);

    if (direction === "down" || (isHorizontal && direction === "right")) {
      return { delta: 1, type: "step" };
    }

    if (direction === "up" || (isHorizontal && direction === "left")) {
      return { delta: -1, type: "step" };
    }

    return undefined;
  },
  resolveListboxMove = function resolveListboxMove(
    event: { readonly key: string; readonly shiftKey: boolean },
    {
      horizontal = false,
      page = false,
      shiftSteps = true,
    }: ResolveListboxMoveOptions = {},
  ): ListboxMove | undefined {
    const specialMove = edgeMove(event.key) ?? pageMove(event.key, page);

    if (
      specialMove ||
      (event.shiftKey && !shiftSteps) ||
      hasUppercaseKey(event.key)
    ) {
      return specialMove;
    }

    return stepMove(event, horizontal);
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { ListboxMove };

export default resolveListboxMove;
