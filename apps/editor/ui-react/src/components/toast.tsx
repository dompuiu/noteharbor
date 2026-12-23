import {
  type JSX,
  type ReactPortal,
  type RefObject,
  createContext,
  useContext,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import type UiTypes from "../types/ui";
import { createPortal } from "react-dom";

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
  // One shape for every transient confirmation and failure: a floating card in
  // The bottom-right corner, ruled by its tone's semantic edge. Success and
  // Information stay polite; a failure is assertive so it is announced at once.
  // It portals to the body so no panel's overflow or stacking context can clip
  // It, whichever screen raised the message. An optional action turns the toast
  // Into an Undo affordance: the action runs once, then the toast clears. The
  // Timer pauses while the pointer or keyboard is inside the toast, so an Undo
  // Never disappears under a reader who is reaching for it.
  Toast = function Toast({
    action,
    onBlur,
    onFocus,
    onMouseEnter,
    onMouseLeave,
    tone = "success",
    children,
  }: ToastProperties): ReactPortal {
    let resolvedRole: "alert" | "status" = "status";
    if (tone === "danger") {
      resolvedRole = "alert";
    }
    return createPortal(
      <div
        className={`toast toast--${tone}`}
        onBlur={onBlur}
        onFocus={onFocus}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
        role={resolvedRole}
      >
        <span aria-hidden="true" className="toast-mark" />
        <span className="toast-message">{children}</span>
        {action && (
          <button
            className="toast-action"
            onClick={action.onClick}
            type="button"
          >
            {action.label}
          </button>
        )}
      </div>,
      document.body,
    );
  },
  ToastHost = function ToastHost({
    toastRef,
  }: {
    readonly toastRef: LockedReference<UiTypes.ToastHandle>;
  }): JSX.Element | undefined {
    const [toast, setToast] = useState<StoredToast | undefined>(),
      timerReference = useRef<ReturnType<typeof setTimeout> | undefined>(
        undefined,
      ),
      clearTimer = function clearTimer(): void {
        if (!timerReference.current) {
          return;
        }

        clearTimeout(timerReference.current);
        timerReference.current = undefined;
      },
      startTimer = function startTimer(): void {
        clearTimer();
        timerReference.current = setTimeout(() => {
          setToast(undefined);
        }, TOAST_DURATION_MS);
      },
      pauseTimer = function pauseTimer(): void {
        if (toast) {
          clearTimer();
        }
      },
      resumeTimer = function resumeTimer(): void {
        if (toast) {
          startTimer();
        }
      };

    useEffect(() => clearTimer, []);

    useImperativeHandle(toastRef, () => {
      const returnValue = {
        show(
          message: LockedReactNode,
          tone: UiTypes.ToastTone = "success",
          action?: UiTypes.ToastAction,
        ): void {
          clearTimer();
          setToast({
            action: createToastAction(action, () => {
              clearTimer();
              setToast(undefined);
            }),
            message,
            tone,
          });
          startTimer();
        },
      };
      return returnValue;
    }, []);

    if (!toast) {
      return undefined;
    }

    return (
      <Toast
        action={toast.action}
        onBlur={resumeTimer}
        onFocus={pauseTimer}
        onMouseEnter={pauseTimer}
        onMouseLeave={resumeTimer}
        tone={toast.tone}
      >
        {toast.message}
      </Toast>
    );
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
