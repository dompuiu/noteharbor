import { type JSX, Portal } from "@solidjs/web";
import {
  Show,
  createContext,
  createSignal,
  onSettled,
  useContext,
} from "solid-js";
import type UiTypes from "../types/ui";

/* oxlint-disable eslint/max-lines-per-function -- toast host owns timer and state in one controller. */

interface ToastProperties {
  readonly action?: UiTypes.ToastAction;
  readonly onBlur?: () => void;
  readonly onFocus?: () => void;
  readonly onMouseEnter?: () => void;
  readonly onMouseLeave?: () => void;
  readonly tone?: UiTypes.ToastTone;
  readonly children?: ReadonlyContent;
}

interface StoredToast {
  readonly action: UiTypes.ToastAction | undefined;
  readonly message: UiTypes.ToastContent;
  readonly tone: UiTypes.ToastTone;
}

interface ToastHostController {
  readonly handle: UiTypes.ToastHandle;
  readonly startTimer: () => void;
  readonly clearTimer: () => void;
  readonly toast: () => StoredToast | undefined;
}

const TOAST_DURATION_MS = 4000,
  ToastContext = createContext<
    Readonly<{ readonly handle: UiTypes.ToastHandle }> | undefined
  >(),
  resolveToastRole = function resolveToastRole(
    tone: UiTypes.ToastTone | undefined,
  ): "alert" | "status" {
    if (tone === "danger") {
      return "alert";
    }
    return "status";
  },
  ToastActionButton = function ToastActionButton(
    properties: Readonly<{ readonly action: UiTypes.ToastAction }>,
  ): JSX.Element {
    return (
      <button
        class="toast-action"
        onClick={() => {
          properties.action.onClick();
        }}
        type="button"
      >
        {properties.action.label}
      </button>
    );
  },
  Toast = function Toast(properties: Readonly<ToastProperties>): JSX.Element {
    const tone = (): UiTypes.ToastTone => properties.tone ?? "success";
    return (
      <Portal mount={document.body}>
        <div
          class={["toast", `toast--${tone()}`]}
          onBlur={() => {
            properties.onBlur?.();
          }}
          onFocus={() => {
            properties.onFocus?.();
          }}
          onMouseEnter={() => {
            properties.onMouseEnter?.();
          }}
          onMouseLeave={() => {
            properties.onMouseLeave?.();
          }}
          role={resolveToastRole(tone())}
        >
          <span aria-hidden="true" class="toast-mark" />
          <span class="toast-message">{properties.children}</span>
          <Show when={properties.action}>
            {(action) => <ToastActionButton action={action()} />}
          </Show>
        </div>
      </Portal>
    );
  },
  wrapAction = function wrapAction(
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
  createTimer = function createTimer(clearToast: () => void): {
    readonly clearTimer: () => void;
    readonly startTimer: () => void;
  } {
    const timer: { value?: ReturnType<typeof setTimeout> } = {},
      clearTimer = function clearTimer(): void {
        if (timer.value === undefined) {
          return;
        }
        clearTimeout(timer.value);
        timer.value = undefined;
      },
      startTimer = function startTimer(): void {
        clearTimer();
        timer.value = setTimeout((): void => {
          timer.value = undefined;
          clearToast();
        }, TOAST_DURATION_MS);
      };
    return { clearTimer, startTimer };
  },
  // eslint-disable-next-line max-lines-per-function -- controller owns toast state and timer cleanup.
  createToastHostController =
    function createToastHostController(): ToastHostController {
      const [toast, setToast] = createSignal<StoredToast | undefined>(),
        clearToast = function clearToast(): void {
          setToast(undefined);
        },
        { clearTimer, startTimer } = createTimer(clearToast),
        show: UiTypes.ToastHandle["show"] = function show(
          message,
          tone = "success",
          action?,
        ): void {
          clearTimer();
          setToast({
            action: wrapAction(action, (): void => {
              clearTimer();
              clearToast();
            }),
            message,
            tone,
          });
          startTimer();
        };

      onSettled(() => clearTimer);

      return {
        clearTimer,
        handle: { show },
        startTimer,
        toast,
      };
    },
  ActiveToast = function ActiveToast(
    properties: Readonly<{
      readonly controller: ToastHostController;
      readonly toast: StoredToast;
    }>,
  ): JSX.Element {
    return (
      <Toast
        action={properties.toast.action}
        onBlur={properties.controller.startTimer}
        onFocus={properties.controller.clearTimer}
        onMouseEnter={properties.controller.clearTimer}
        onMouseLeave={properties.controller.startTimer}
        tone={properties.toast.tone}
      >
        {properties.toast.message}
      </Toast>
    );
  },
  ToastHost = function ToastHost(
    properties: Readonly<{ readonly controller: ToastHostController }>,
  ): JSX.Element {
    return (
      <Show when={properties.controller.toast()}>
        {(current) => {
          const activeToast = (
            <ActiveToast controller={properties.controller} toast={current()} />
          );
          return activeToast;
        }}
      </Show>
    );
  },
  ToastProvider = function ToastProvider(
    properties: Readonly<{ readonly children?: ReadonlyContent }>,
  ): JSX.Element {
    const controller = createToastHostController();

    return (
      <ToastContext value={{ handle: controller.handle }}>
        {properties.children}
        <ToastHost controller={controller} />
      </ToastContext>
    );
  },
  useToastHost = function useToastHost(): UiTypes.ToastHandle | undefined {
    return useContext(ToastContext)?.handle;
  },
  toastModule = {
    TOAST_DURATION_MS,
    Toast,
    ToastHost,
    ToastProvider,
    createToastHostController,
    useToastHost,
  };

// eslint-disable-next-line import/no-named-export -- Named type export: tests hold the controller handle.
export type { ToastHostController };
export default toastModule;
