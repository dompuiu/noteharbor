import {
  type ReactNode,
  type Ref,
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
  }: ToastProperties) {
    let resolvedRole;
    if (tone === "danger") {
      resolvedRole = "alert";
    } else {
      resolvedRole = "status";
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
    toastRef: Ref<UiTypes.ToastHandle>;
  }) {
    const [toast, setToast] = useState<StoredToast | undefined>(),
      timerReference = useRef<ReturnType<typeof setTimeout> | undefined>(
        undefined,
      ),
      clearTimer = function clearTimer() {
        if (!timerReference.current) {
          return;
        }

        clearTimeout(timerReference.current);
        timerReference.current = undefined;
      },
      startTimer = function startTimer() {
        clearTimer();
        timerReference.current = setTimeout(
          () => setToast(undefined),
          TOAST_DURATION_MS,
        );
      },
      pauseTimer = function pauseTimer() {
        if (toast) {
          clearTimer();
        }
      },
      resumeTimer = function resumeTimer() {
        if (toast) {
          startTimer();
        }
      };

    useEffect(() => clearTimer, []);

    useImperativeHandle(toastRef, () => {
      const returnValue = {
        show(
          message: ReactNode,
          tone: UiTypes.ToastTone = "success",
          action?: UiTypes.ToastAction,
        ) {
          clearTimer();
          let actionValue;
          if (action) {
            actionValue = {
              label: action.label,
              onClick: () => {
                clearTimer();
                setToast(undefined);
                action.onClick();
              },
            };
          } else {
            actionValue = undefined;
          }
          setToast({
            action: actionValue,
            message,
            tone,
          });
          startTimer();
        },
      };
      return returnValue;
    }, []);

    if (!toast) {
      return;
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
    children?: ReactNode;
  }) {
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
  useToastHost = function useToastHost() {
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
  action?: UiTypes.ToastAction;
  onBlur?: () => void;
  onFocus?: () => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  tone?: UiTypes.ToastTone;
  children?: ReactNode;
}

interface StoredToast {
  action: UiTypes.ToastAction | undefined;
  message: ReactNode;
  tone: UiTypes.ToastTone;
}

export default toastModule;
