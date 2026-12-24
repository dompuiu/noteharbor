import { useEffect, useRef } from "react";

type WindowKeyHandler = (event: LockedDOMKeyboardEvent) => void;

// One window keydown listener for the handlers a component opts into, run in
// The order they are listed. Ordering that used to depend on which effect ran
// First is now the array's order, which makes a precedence rule visible at the
// Call site instead of implied by hook order. No handler cancels the press for
// The next one; each guards its own keys, exactly as separate listeners did.
//
// The listener is attached once and reads the latest handlers through a ref,
// So a re-render with new closures does not detach and re-attach it.
const runWindowKeyHandlers = function runWindowKeyHandlers(
    handlers: readonly WindowKeyHandler[],
    event: LockedDOMKeyboardEvent,
  ): void {
    for (const handler of handlers) {
      handler(event);
    }
  },
  useWindowShortcuts = function useWindowShortcuts(
    handlers: readonly WindowKeyHandler[],
  ): void {
    const handlersReference = useRef(handlers);
    useEffect(() => {
      handlersReference.current = handlers;
    });
    useEffect(() => {
      const handleKeyDown = (event: LockedDOMKeyboardEvent): void => {
        runWindowKeyHandlers(handlersReference.current, event);
      };
      addEventListener("keydown", handleKeyDown);
      return (): void => {
        removeEventListener("keydown", handleKeyDown);
      };
    }, []);
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { WindowKeyHandler };

export default useWindowShortcuts;
