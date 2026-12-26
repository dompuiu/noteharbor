"use no memo";

import {
  type Dispatch,
  type JSX,
  type ReactPortal,
  type RefObject,
  type SetStateAction,
  createContext,
  useContext,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import type UiTypes from "../types/ui";
import { createPortal } from "react-dom";

type Timeout = ReturnType<typeof setTimeout>;

interface ToastTimer {
  readonly clearTimer: () => void;
  readonly startTimer: () => void;
}

interface ToastHostProperties {
  readonly toastRef: LockedReference<UiTypes.ToastHandle>;
}

interface ToastHostViewProperties {
  readonly timer: ToastTimer;
  readonly toast: StoredToast;
}

// A transient message lives for four seconds, then clears itself. The host
// Owns both the message and the timer, so showing or dismissing a toast
// Commits the toast alone and never the screen behind it.
const TOAST_DURATION_MS = 4000,
  ToastContext = createContext<
    RefObject<UiTypes.ToastHandle | null> | undefined
  >(undefined),
  createToastAction = function createToastAction(
    action: UiTypes.ToastAction | undefined,
    onAction: () => void,
  ): UiTypes.ToastAction | undefined {
    if (action === undefined) {
      return undefined;
    }
    return {
      label: action.label,
      onClick: (): void => {
        onAction();
        action.onClick();
      },
    };
  },
  resolveToastRole = function resolveToastRole(
    tone: UiTypes.ToastTone | undefined,
  ): "alert" | "status" {
    if (tone === "danger") {
      return "alert";
    }
    return "status";
  },
  ToastActionButton = function ToastActionButton({
    action,
  }: {
    readonly action: UiTypes.ToastAction;
  }): JSX.Element {
    return (
      <button className="toast-action" onClick={action.onClick} type="button">
        {action.label}
      </button>
    );
  },
  // One shape for every transient confirmation and failure: a floating card in
  // The bottom-right corner, ruled by its tone's semantic edge. Success and
  // Information stay polite; a failure is assertive so it is announced at once.
  // It portals to the body so no panel's overflow or stacking context can clip
  // It, whichever screen raised the message. An optional action turns the toast
  // Into an Undo affordance: the action runs once, then the toast clears. The
  // Timer pauses while the pointer or keyboard is inside the toast, so an Undo
  // Never disappears under a reader who is reaching for it.
  Toast = function Toast(properties: ToastProperties): ReactPortal {
    const tone = properties.tone ?? "success";
    return createPortal(
      <div
        className={`toast toast--${tone}`}
        onBlur={properties.onBlur}
        onFocus={properties.onFocus}
        onMouseEnter={properties.onMouseEnter}
        onMouseLeave={properties.onMouseLeave}
        role={resolveToastRole(tone)}
      >
        <span aria-hidden="true" className="toast-mark" />
        <span className="toast-message">{properties.children}</span>
        {properties.action && <ToastActionButton action={properties.action} />}
      </div>,
      document.body,
    );
  },
  clearToastTimer = function clearToastTimer(reference: {
    readonly current: Readonly<Timeout> | undefined;
  }): void {
    if (!reference.current) {
      return;
    }
    clearTimeout(reference.current);
    Reflect.set(reference, "current", undefined);
  },
  startToastTimer = function startToastTimer(
    reference: { readonly current: Readonly<Timeout> | undefined },
    setToast: Dispatch<SetStateAction<StoredToast | undefined>>,
  ): void {
    clearToastTimer(reference);
    Reflect.set(
      reference,
      "current",
      setTimeout((): void => {
        setToast(undefined);
      }, TOAST_DURATION_MS),
    );
  },
  useTimerCleanup = function useTimerCleanup(reference: {
    readonly current: Readonly<Timeout> | undefined;
  }): void {
    useEffect((): (() => void) => {
      const cleanup = (): void => {
        clearToastTimer(reference);
      };
      return cleanup;
    }, [reference]);
  },
  useToastTimer = function useToastTimer(
    setToast: Dispatch<SetStateAction<StoredToast | undefined>>,
  ): ToastTimer {
    const reference = useRef<Timeout | undefined>(undefined);
    useTimerCleanup(reference);
    return {
      clearTimer: (): void => {
        clearToastTimer(reference);
      },
      startTimer: (): void => {
        startToastTimer(reference, setToast);
      },
    };
  },
  createToastShow = function createToastShow(
    timer: ToastTimer,
    setToast: Dispatch<SetStateAction<StoredToast | undefined>>,
  ): UiTypes.ToastHandle["show"] {
    return (message, tone = "success", action?): void => {
      timer.clearTimer();
      setToast({
        action: createToastAction(action, () => {
          timer.clearTimer();
          setToast(undefined);
        }),
        message,
        tone,
      });
      timer.startTimer();
    };
  },
  createToastHandle = function createToastHandle(
    timer: ToastTimer,
    setToast: Dispatch<SetStateAction<StoredToast | undefined>>,
  ): UiTypes.ToastHandle {
    return { show: createToastShow(timer, setToast) };
  },
  useToastHandle = function useToastHandle(
    toastReference: LockedReference<UiTypes.ToastHandle>,
    timer: ToastTimer,
    setToast: Dispatch<SetStateAction<StoredToast | undefined>>,
  ): void {
    useImperativeHandle(
      toastReference,
      () => createToastHandle(timer, setToast),
      [setToast, timer],
    );
  },
  ToastHostView = function ToastHostView(
    properties: ToastHostViewProperties,
  ): JSX.Element {
    const { timer, toast } = properties;
    return (
      <Toast
        action={toast.action}
        onBlur={timer.startTimer}
        onFocus={timer.clearTimer}
        onMouseEnter={timer.clearTimer}
        onMouseLeave={timer.startTimer}
        tone={toast.tone}
      >
        {toast.message}
      </Toast>
    );
  },
  ToastHost = function ToastHost(
    properties: ToastHostProperties,
  ): JSX.Element | undefined {
    const [toast, setToast] = useState<StoredToast | undefined>(),
      timer = useToastTimer(setToast);
    useToastHandle(properties.toastRef, timer, setToast);
    if (!toast) {
      return undefined;
    }
    return <ToastHostView timer={timer} toast={toast} />;
  },
  // The shell owns the one host every screen and chrome surface raises its
  // Messages through. The host sits beside `children` and holds its own state,
  // So showing or dismissing a toast never commits the page behind it.
  ToastProvider = function ToastProvider({
    children,
  }: {
    readonly children?: LockedReactNode;
  }): JSX.Element {
    const toastReference = useRef<UiTypes.ToastHandle>(null);

    return (
      <ToastContext.Provider value={toastReference}>
        {children}
        <ToastHost toastRef={toastReference} />
      </ToastContext.Provider>
    );
  },
  // The shell's host, or undefined when the calling surface renders on its own (a
  // Test or an isolated preview). A surface uses this host when there is one,
  // And mounts its own otherwise, so the app never renders two at once.
  useToastHost = function useToastHost():
    | RefObject<UiTypes.ToastHandle | null>
    | undefined {
    return useContext(ToastContext);
  },
  toastModule = {
    TOAST_DURATION_MS,
    Toast,
    ToastHost,
    ToastProvider,
    useToastHost,
  };

interface ToastProperties {
  readonly action?: UiTypes.ToastAction;
  readonly onBlur?: () => void;
  readonly onFocus?: () => void;
  readonly onMouseEnter?: () => void;
  readonly onMouseLeave?: () => void;
  readonly tone?: UiTypes.ToastTone;
  readonly children?: LockedReactNode;
}

interface StoredToast {
  readonly action: UiTypes.ToastAction | undefined;
  readonly message: LockedReactNode;
  readonly tone: UiTypes.ToastTone;
}

export default toastModule;
