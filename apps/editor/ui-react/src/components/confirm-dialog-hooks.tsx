"use no memo";

import { type JSX, useRef, useState } from "react";
import type UiTypes from "../types/ui";
import confirmDialogContentModule from "./confirm-dialog-content";

interface ConfirmationRequest {
  readonly options: UiTypes.ConfirmationOptions;
  readonly resolve: (isResult: boolean) => void;
}

interface ConfirmationState {
  readonly request: ConfirmationRequest | undefined;
  readonly requestReference: LockedReferenceObject<
    ConfirmationRequest | undefined
  >;
  readonly restoreFocusReference: LockedReferenceObject<
    LockedHTMLElement | undefined
  >;
  readonly setRequest: (request: ConfirmationRequest | undefined) => void;
}

interface ConfirmationActions {
  readonly confirm: (options: UiTypes.ConfirmationOptions) => Promise<boolean>;
  readonly settle: (isResult: boolean) => void;
}

interface ConfirmationApi {
  readonly confirm: (options: UiTypes.ConfirmationOptions) => Promise<boolean>;
  readonly dialog: LockedReactNode;
  readonly isOpen: boolean;
}

const { ConfirmDialog } = confirmDialogContentModule,
  resolveRestoreFocus = function resolveRestoreFocus():
    | LockedHTMLElement
    | undefined {
    if (document.activeElement instanceof HTMLElement) {
      return document.activeElement;
    }
    return undefined;
  },
  shouldResolveConfirmation = async function shouldResolveConfirmation(
    options: UiTypes.ConfirmationOptions,
    state: ConfirmationState,
  ): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      // A second request must never strand the first promise: settle it as
      // A cancel before replacing it.
      const previousRequest = state.requestReference.current;
      Reflect.set(
        state.restoreFocusReference,
        "current",
        resolveRestoreFocus(),
      );
      Reflect.set(state.requestReference, "current", { options, resolve });
      state.setRequest(state.requestReference.current);
      previousRequest?.resolve(false);
    });
  },
  settleConfirmation = function settleConfirmation(
    isResult: boolean,
    state: ConfirmationState,
  ): void {
    const { current } = state.requestReference,
      previousFocus = state.restoreFocusReference.current;
    Reflect.set(state.requestReference, "current", undefined);
    Reflect.set(state.restoreFocusReference, "current", undefined);
    state.setRequest(undefined);
    if (previousFocus?.isConnected === true) {
      previousFocus.focus();
    }
    current?.resolve(isResult);
  },
  useConfirmationRequestState =
    function useConfirmationRequestState(): ConfirmationState {
      const [request, setRequest] = useState<ConfirmationRequest | undefined>(),
        requestReference = useRef<ConfirmationRequest | undefined>(undefined),
        restoreFocusReference = useRef<LockedHTMLElement | undefined>(
          undefined,
        );
      return { request, requestReference, restoreFocusReference, setRequest };
    },
  useConfirmationActions = function useConfirmationActions(
    state: ConfirmationState,
  ): ConfirmationActions {
    const shouldConfirm = async function shouldConfirm(
        options: UiTypes.ConfirmationOptions,
      ): Promise<boolean> {
        return shouldResolveConfirmation(options, state);
      },
      settle = function settle(isResult: boolean): void {
        settleConfirmation(isResult, state);
      };
    return { confirm: shouldConfirm, settle };
  },
  resolveConfirmationDialog = function resolveConfirmationDialog(
    request: ConfirmationRequest | undefined,
    settle: (isResult: boolean) => void,
  ): JSX.Element | undefined {
    if (!request) {
      return undefined;
    }
    return (
      <ConfirmDialog
        {...request.options}
        onCancel={() => {
          settle(false);
        }}
        onConfirm={() => {
          settle(true);
        }}
      />
    );
  },
  // Pairs the dialog with the promise-shaped call sites: `confirm(options)`
  // Resolves true when the user confirms and false when they cancel or
  // Dismiss. Render `dialog` somewhere in the tree.
  useConfirmation = function useConfirmation(): ConfirmationApi {
    const state = useConfirmationRequestState(),
      actions = useConfirmationActions(state);
    return {
      confirm: actions.confirm,
      dialog: resolveConfirmationDialog(state.request, actions.settle),
      isOpen: Boolean(state.request),
    };
  },
  confirmDialogHooksModule = {
    useConfirmation,
  };

export default confirmDialogHooksModule;
