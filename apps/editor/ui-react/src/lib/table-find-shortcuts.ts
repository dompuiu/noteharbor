import { useEffect, useRef } from "react";

interface ShortcutImpl {
  readonly close: () => void;
  readonly isOpen: boolean;
  readonly open: () => void;
  readonly step: (direction: number) => void;
}

const isFindOpenShortcut = function isFindOpenShortcut(
    event: LockedDOMKeyboardEvent,
  ): boolean {
    return (
      (event.metaKey || event.ctrlKey) &&
      !event.altKey &&
      !event.shiftKey &&
      event.key.toLowerCase() === "f"
    );
  },
  resolveF3Direction = function resolveF3Direction(
    isShiftKey: boolean,
  ): number {
    if (isShiftKey) {
      return -1;
    }
    return 1;
  },
  doesHandleFindOpenShortcut = function doesHandleFindOpenShortcut(
    event: LockedDOMKeyboardEvent,
    impl: ShortcutImpl,
  ): boolean {
    if (!isFindOpenShortcut(event)) {
      return false;
    }

    event.preventDefault();
    impl.open();
    return true;
  },
  doesHandleFindStepShortcut = function doesHandleFindStepShortcut(
    event: LockedDOMKeyboardEvent,
    impl: ShortcutImpl,
  ): boolean {
    if (event.key !== "F3" || !impl.isOpen) {
      return false;
    }

    event.preventDefault();
    impl.step(resolveF3Direction(event.shiftKey));
    return true;
  },
  doesHandleFindEscapeShortcut = function doesHandleFindEscapeShortcut(
    event: LockedDOMKeyboardEvent,
    impl: ShortcutImpl,
  ): boolean {
    if (event.key !== "Escape" || !impl.isOpen) {
      return false;
    }

    event.preventDefault();
    impl.close();
    return true;
  },
  doesHandleFindShortcutKey = function doesHandleFindShortcutKey(
    event: LockedDOMKeyboardEvent,
    impl: ShortcutImpl,
  ): boolean {
    if (
      doesHandleFindOpenShortcut(event, impl) ||
      doesHandleFindStepShortcut(event, impl)
    ) {
      return true;
    }

    return doesHandleFindEscapeShortcut(event, impl);
  },
  useFindShortcutImpl = function useFindShortcutImpl({
    close,
    isOpen,
    open,
    step,
  }: ShortcutImpl): (event: LockedDOMKeyboardEvent) => boolean {
    const shortcutImplReference = useRef<ShortcutImpl | undefined>(undefined);

    useEffect(() => {
      shortcutImplReference.current = { close, isOpen, open, step };
    });

    return function isHandleShortcut(event: LockedDOMKeyboardEvent): boolean {
      const impl = shortcutImplReference.current;

      if (!impl) {
        return false;
      }

      return doesHandleFindShortcutKey(event, impl);
    };
  },
  tableFindShortcutsModule = { useFindShortcutImpl };

export default tableFindShortcutsModule;
