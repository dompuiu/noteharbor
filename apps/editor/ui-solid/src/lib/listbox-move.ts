import keyboardModule from "./keyboard";

type MoveResult =
  | { readonly type: "step"; readonly delta: -1 | 1 }
  | { readonly type: "page"; readonly delta: -1 | 1 }
  | { readonly type: "edge"; readonly edge: "start" | "end" };

interface MoveOptions {
  readonly horizontal?: boolean;
  readonly page?: boolean;
  readonly shiftSteps?: boolean;
}

const { directionOf } = keyboardModule,
  edgeResult = function edgeResult(key: string): MoveResult | undefined {
    if (key === "Home") {
      return { edge: "start", type: "edge" };
    }
    if (key === "End") {
      return { edge: "end", type: "edge" };
    }
    return undefined;
  },
  pageResult = function pageResult(
    key: string,
    isPageAllowed: boolean,
  ): MoveResult | undefined {
    if (!isPageAllowed) {
      return undefined;
    }
    switch (key) {
      case "PageDown": {
        return { delta: 1, type: "page" };
      }
      case "PageUp": {
        return { delta: -1, type: "page" };
      }
      default: {
        return undefined;
      }
    }
  },
  isUppercaseAlias = function isUppercaseAlias(key: string): boolean {
    return key.length === 1 && key !== key.toLowerCase();
  },
  stepResult = function stepResult(
    event: { readonly key: string; readonly shiftKey: boolean },
    isHorizontalAllowed: boolean,
  ): MoveResult | undefined {
    const direction = directionOf(event);

    if (
      direction === "down" ||
      (isHorizontalAllowed && direction === "right")
    ) {
      return { delta: 1, type: "step" };
    }
    if (direction === "up" || (isHorizontalAllowed && direction === "left")) {
      return { delta: -1, type: "step" };
    }
    return undefined;
  },
  resolveMove = function resolveMove(
    event: { readonly key: string; readonly shiftKey: boolean },
    { horizontal = false, page = false, shiftSteps = true }: MoveOptions = {},
  ): MoveResult | undefined {
    const special = edgeResult(event.key) ?? pageResult(event.key, page);

    if (
      special ||
      (event.shiftKey && !shiftSteps) ||
      isUppercaseAlias(event.key)
    ) {
      return special;
    }

    return stepResult(event, horizontal);
  };

export default resolveMove;
