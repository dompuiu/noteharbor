/* oxlint-disable typescript/prefer-readonly-parameter-types -- Mutable element boxes and DOM events pass through these helpers by design. */
import { onSettled } from "solid-js";

type WindowKeyHandler = (event: LockedDOMKeyboardEvent) => void;
type WindowShortcutSource =
  | readonly WindowKeyHandler[]
  | (() => readonly WindowKeyHandler[]);

// One window keydown listener for the handlers a component opts into, run in
// The order they are listed. Each handler reads current state when it runs.
const resolveHandlers = function resolveHandlers(
    source: WindowShortcutSource,
  ): readonly WindowKeyHandler[] {
    if (typeof source === "function") {
      return source();
    }
    return source;
  },
  createKeyDownHandler = function createKeyDownHandler(
    source: WindowShortcutSource,
  ): (event: KeyboardEvent) => void {
    return function handleKeyDown(event: KeyboardEvent): void {
      for (const handler of resolveHandlers(source)) {
        handler(event);
      }
    };
  },
  useWindowShortcuts = function useWindowShortcuts(
    source: WindowShortcutSource,
  ): void {
    onSettled(() => {
      const handleKeyDown = createKeyDownHandler(source);
      addEventListener("keydown", handleKeyDown);
      return (): void => {
        removeEventListener("keydown", handleKeyDown);
      };
    });
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { WindowKeyHandler };

export default useWindowShortcuts;
