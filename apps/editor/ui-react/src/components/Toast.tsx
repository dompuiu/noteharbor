import {
  createContext,
  useContext,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import type { ReactNode, Ref, RefObject } from "react";
import { createPortal } from "react-dom";
import type { ToastAction, ToastHandle, ToastTone } from "../types/ui";

// A transient message lives for four seconds, then clears itself. The host
// Owns both the message and the timer, so showing or dismissing a toast
// Commits the toast alone and never the screen behind it.
const TOAST_DURATION_MS = 4000,
  ToastContext = createContext<RefObject<ToastHandle | null> | null>(null),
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
  }: ToastProps) {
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
  ToastHost = function ToastHost({ toastRef }: { toastRef: Ref<ToastHandle> }) {
    const [toast, setToast] = useState<StoredToast | null>(null),
      timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    let clearTimer = function clearTimer() {
        if (timerRef.current) {
          clearTimeout(timerRef.current);
          timerRef.current = null;
        }
      },
      startTimer = function startTimer() {
        clearTimer();
        timerRef.current = setTimeout(() => setToast(null), TOAST_DURATION_MS);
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

    useImperativeHandle(
      toastRef,
      () => ({
        show(
          message: ReactNode,
          tone: ToastTone = "success",
          action: ToastAction | null = null,
        ) {
          clearTimer();
          let actionValue;
          if (action) {
            actionValue = {
              label: action.label,
              onClick: () => {
                clearTimer();
                setToast(null);
                action.onClick();
              },
            };
          } else {
            actionValue = null;
          }
          setToast({
            action: actionValue,
            message,
            tone,
          });
          startTimer();
        },
      }),
      [],
    );

    if (!toast) {
      return null;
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
    const toastRef = useRef<ToastHandle>(null);

    return (
      <ToastContext.Provider value={toastRef}>
        {children}
        <ToastHost toastRef={toastRef} />
      </ToastContext.Provider>
    );
  },
  // The shell's host, or null when the calling surface renders on its own (a
  // Test or an isolated preview). A surface uses this host when there is one,
  // And mounts its own otherwise, so the app never renders two at once.
  useToastHost = function useToastHost() {
    return useContext(ToastContext);
  };
export { TOAST_DURATION_MS };

interface ToastProps {
  action?: ToastAction | null;
  onBlur?: () => void;
  onFocus?: () => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  tone?: ToastTone;
  children?: ReactNode;
}

interface StoredToast {
  action: ToastAction | null;
  message: ReactNode;
  tone: ToastTone;
}

export { Toast, ToastHost, ToastProvider, useToastHost };
