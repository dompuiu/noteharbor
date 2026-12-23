import type { ReactElement, ReactNode, ReactPortal } from "react";

// Readonly views of React synthetic events, elements, nodes, and references.
// They mirror the browser objects above with deeply readonly members.
declare global {
  type LockedReactModifierKey =
    | "Alt"
    | "AltGraph"
    | "CapsLock"
    | "Control"
    | "Fn"
    | "FnLock"
    | "Hyper"
    | "Meta"
    | "NumLock"
    | "ScrollLock"
    | "Shift"
    | "Super"
    | "Symbol"
    | "SymbolLock";

  interface LockedReactNativeEvent extends LockedDOMEvent {
    readonly altKey?: boolean;
    readonly button?: number;
    readonly clientX?: number;
    readonly clientY?: number;
    readonly code?: string;
    readonly ctrlKey?: boolean;
    readonly key?: string;
    readonly metaKey?: boolean;
    readonly pointerId?: number;
    readonly pointerType?: string;
    readonly relatedTarget?: LockedEventTarget | null;
    readonly repeat?: boolean;
    readonly shiftKey?: boolean;
  }

  interface LockedReactSyntheticEvent<
    Target = LockedElement,
    NativeEvent = LockedReactNativeEvent,
  > {
    readonly bubbles: boolean;
    readonly cancelable: boolean;
    readonly currentTarget: LockedEventTarget & Target;
    readonly defaultPrevented: boolean;
    readonly eventPhase: number;
    readonly isDefaultPrevented: () => boolean;
    readonly isPropagationStopped: () => boolean;
    readonly isTrusted: boolean;
    readonly nativeEvent: NativeEvent;
    readonly persist: () => void;
    readonly preventDefault: () => void;
    readonly stopPropagation: () => void;
    readonly target: LockedEventTarget;
    readonly timeStamp: number;
    readonly type: string;
  }

  type LockedReactUIEvent<Target = LockedElement> =
    LockedReactSyntheticEvent<Target> & {
      readonly detail: number;
    };

  type LockedReactKeyboardEvent<Target = LockedElement> =
    LockedReactUIEvent<Target> & {
      readonly altKey: boolean;
      readonly charCode: number;
      readonly code: string;
      readonly ctrlKey: boolean;
      readonly getModifierState: (key: LockedReactModifierKey) => boolean;
      readonly key: string;
      readonly keyCode: number;
      readonly locale: string;
      readonly location: number;
      readonly metaKey: boolean;
      readonly nativeEvent: LockedDOMKeyboardEvent;
      readonly repeat: boolean;
      readonly shiftKey: boolean;
      readonly which: number;
    };

  type LockedReactMouseEvent<Target = LockedElement> =
    LockedReactUIEvent<Target> & {
      readonly altKey: boolean;
      readonly button: number;
      readonly buttons: number;
      readonly clientX: number;
      readonly clientY: number;
      readonly ctrlKey: boolean;
      readonly getModifierState: (key: LockedReactModifierKey) => boolean;
      readonly metaKey: boolean;
      readonly movementX: number;
      readonly movementY: number;
      readonly pageX: number;
      readonly pageY: number;
      readonly relatedTarget: LockedEventTarget | null;
      readonly screenX: number;
      readonly screenY: number;
      readonly shiftKey: boolean;
    };

  type LockedReactDragEvent<Target = LockedElement> =
    LockedReactMouseEvent<Target> & {
      readonly dataTransfer: LockedDataTransfer;
    };

  type LockedReactPointerEvent<Target = LockedElement> =
    LockedReactMouseEvent<Target> & {
      readonly height: number;
      readonly isPrimary: boolean;
      readonly pointerId: number;
      readonly pointerType: "mouse" | "pen" | "touch";
      readonly pressure: number;
      readonly tangentialPressure: number;
      readonly tiltX: number;
      readonly tiltY: number;
      readonly twist: number;
      readonly width: number;
    };

  type LockedReactFocusEvent<Target = LockedElement> =
    LockedReactSyntheticEvent<Target> & {
      readonly relatedTarget: LockedElement | null;
      readonly target: LockedEventTarget & Target;
    };

  type LockedReactChangeEvent<Target = LockedElement> =
    LockedReactSyntheticEvent<Target> & {
      readonly target: LockedEventTarget & Target;
    };

  type LockedReactFormEvent<Target = LockedElement> =
    LockedReactSyntheticEvent<Target>;

  type LockedReactClipboardEvent<Target = LockedElement> =
    LockedReactSyntheticEvent<Target> & {
      readonly clipboardData: LockedDataTransfer;
    };

  type LockedReactSubmitEvent<Target = LockedElement> =
    LockedReactSyntheticEvent<Target> & {
      readonly target: LockedEventTarget & Target;
    };

  type LockedReactPortal = Readonly<Omit<ReactPortal, "children">> & {
    readonly children: LockedReactNode;
  };

  type LockedReactElement = Readonly<ReactElement>;

  type LockedReactNode = LockNode<ReactNode>;

  interface LockedReferenceObject<Value> {
    readonly current: Value;
  }

  type LockedForwardedReference<Value> =
    | ((instance: Value | null) => void)
    | LockedReferenceObject<Value | null>
    | null;

  type LockedReference<Value> =
    | LockedForwardedReference<Value>
    | ((instance: Value | null) => void);
}
