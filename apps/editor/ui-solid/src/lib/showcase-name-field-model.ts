/* oxlint-disable eslint/arrow-body-style, eslint/max-lines-per-function, eslint/sort-keys, typescript/explicit-function-return-type, typescript/prefer-readonly-parameter-types, typescript/strict-void-return, unicorn/no-null -- The showcase-name-field-model module keeps the ported React structure and co-located handlers. */
import { type Setter, createEffect, createSignal, untrack } from "solid-js";
import type DomainTypes from "../types/domain";
import showcaseRenameActionsModule from "./showcase-rename-actions";

interface UseShowcaseNameFieldOptions {
  readonly showcase: DomainTypes.Showcase | undefined;
  readonly showcaseName: string;
  readonly renameShowcase: (
    showcaseIdSolid: number,
    nameSolid: string,
  ) => Promise<DomainTypes.Showcase>;
}

interface NameFieldValues {
  readonly nameDraft: string;
  readonly nameError: string;
  readonly renamingName: boolean;
  readonly savingName: boolean;
  readonly setNameDraft: Setter<string>;
  readonly setNameError: Setter<string>;
  readonly setRenamingName: Setter<boolean>;
  readonly setSavingName: Setter<boolean>;
}

interface NameFieldReferences {
  readonly nameFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly nameTitleButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
}

interface NameFieldContext
  extends UseShowcaseNameFieldOptions, NameFieldValues, NameFieldReferences {}

interface NameFieldActions {
  readonly cancelRename: () => void;
  readonly startRename: () => void;
  readonly submitRename: (eventSolid: LockedDOMFormEvent) => Promise<void>;
}

interface ShowcaseNameFieldResult extends NameFieldActions {
  readonly nameDraft: string;
  readonly nameError: string;
  readonly nameFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly nameTitleButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly renamingName: boolean;
  readonly savingName: boolean;
  readonly setNameDraft: Setter<string>;
  readonly setNameError: Setter<string>;
}

const { applyShowcaseRename: applyShowcaseRenameSolid } =
    showcaseRenameActionsModule,
  focusOnNextFrameSolid = function focusOnNextFrameSolid(
    targetSolid: LockedReferenceObject<LockedHTMLElement | null>,
  ): void {
    requestAnimationFrame(() => {
      targetSolid.current?.focus();
    });
  },
  createStartRenameHandlerSolid = function createStartRenameHandlerSolid(
    contextSolid: NameFieldContext,
  ): () => void {
    return function startRenameSolid(): void {
      if (!contextSolid.showcase) {
        return;
      }
      contextSolid.setNameDraft(contextSolid.showcase.name);
      contextSolid.setNameError("");
      contextSolid.setRenamingName(true);
    };
  },
  createCancelRenameHandlerSolid = function createCancelRenameHandlerSolid(
    contextSolid: NameFieldContext,
  ): () => void {
    return function cancelRenameSolid(): void {
      if (contextSolid.savingName) {
        return;
      }
      contextSolid.setRenamingName(false);
      contextSolid.setNameDraft(contextSolid.showcaseName);
      contextSolid.setNameError("");
      focusOnNextFrameSolid(contextSolid.nameTitleButtonRef);
    };
  },
  createApplyRenameOptionsSolid = function createApplyRenameOptionsSolid(
    contextSolid: NameFieldContext,
    cancelRenameSolid: () => void,
  ): Parameters<typeof applyShowcaseRenameSolid>[0] {
    return {
      cancelRename: cancelRenameSolid,
      get nameDraft(): string {
        return contextSolid.nameDraft;
      },
      onDone: (): void => {
        focusOnNextFrameSolid(contextSolid.nameTitleButtonRef);
      },
      get renameShowcase() {
        return contextSolid.renameShowcase;
      },
      get savingName(): boolean {
        return contextSolid.savingName;
      },
      setNameDraft: contextSolid.setNameDraft,
      setNameError: contextSolid.setNameError,
      setRenamingName: contextSolid.setRenamingName,
      setSavingName: contextSolid.setSavingName,
      get showcase() {
        return contextSolid.showcase;
      },
    };
  },
  createSubmitRenameHandlerSolid = function createSubmitRenameHandlerSolid(
    contextSolid: NameFieldContext,
    cancelRenameSolid: () => void,
  ): (eventSolid: LockedDOMFormEvent) => Promise<void> {
    return async function submitRenameSolid(
      eventSolid: LockedDOMFormEvent,
    ): Promise<void> {
      eventSolid.preventDefault();
      await applyShowcaseRenameSolid(
        createApplyRenameOptionsSolid(contextSolid, cancelRenameSolid),
      );
    };
  },
  useSyncedShowcaseNameSolid = function useSyncedShowcaseNameSolid(
    optionsSolid: UseShowcaseNameFieldOptions,
    isRenamingSolid: () => boolean,
    setNameDraftSolid: Setter<string>,
  ): void {
    let syncedShowcaseNameSolid = untrack(() => optionsSolid.showcaseName);
    createEffect(
      () => {
        return {
          isRenaming: isRenamingSolid(),
          showcaseName: optionsSolid.showcaseName,
        };
      },
      (currentSolid) => {
        if (
          currentSolid.isRenaming ||
          syncedShowcaseNameSolid === currentSolid.showcaseName
        ) {
          return;
        }
        syncedShowcaseNameSolid = currentSolid.showcaseName;
        setNameDraftSolid(currentSolid.showcaseName);
      },
    );
  },
  useRenameInputFocusSolid = function useRenameInputFocusSolid(
    isRenamingSolid: () => boolean,
    nameFieldReferenceSolid: LockedReferenceObject<LockedHTMLInputElement | null>,
  ): void {
    createEffect(
      () => isRenamingSolid(),
      (isRenamingSolidValue) => {
        if (!isRenamingSolidValue) {
          return;
        }
        const fieldSolid = nameFieldReferenceSolid.current;
        if (!fieldSolid) {
          return;
        }
        fieldSolid.focus();
        fieldSolid.select();
      },
    );
  },
  useShowcaseNameFieldModelSolid = function useShowcaseNameFieldModelSolid(
    optionsSolid: UseShowcaseNameFieldOptions,
  ): ShowcaseNameFieldResult {
    const [nameDraftSolid, setNameDraftSolid] = createSignal(
        untrack(() => optionsSolid.showcaseName),
      ),
      [nameErrorSolid, setNameErrorSolid] = createSignal(""),
      [renamingNameSolid, setRenamingNameSolid] = createSignal(false),
      [savingNameSolid, setSavingNameSolid] = createSignal(false),
      nameFieldReferenceSolid: LockedReferenceObject<LockedHTMLInputElement | null> =
        { current: null },
      nameTitleButtonReferenceSolid: LockedReferenceObject<LockedHTMLButtonElement | null> =
        { current: null },
      contextSolid: NameFieldContext = {
        get nameDraft(): string {
          return nameDraftSolid();
        },
        get nameError(): string {
          return nameErrorSolid();
        },
        nameFieldRef: nameFieldReferenceSolid,
        nameTitleButtonRef: nameTitleButtonReferenceSolid,
        get renameShowcase() {
          return optionsSolid.renameShowcase;
        },
        get renamingName(): boolean {
          return renamingNameSolid();
        },
        get savingName(): boolean {
          return savingNameSolid();
        },
        get showcase() {
          return optionsSolid.showcase;
        },
        get showcaseName(): string {
          return optionsSolid.showcaseName;
        },
        setNameDraft: setNameDraftSolid,
        setNameError: setNameErrorSolid,
        setRenamingName: setRenamingNameSolid,
        setSavingName: setSavingNameSolid,
      },
      cancelRenameSolid = createCancelRenameHandlerSolid(contextSolid),
      actionsSolid: NameFieldActions = {
        cancelRename: cancelRenameSolid,
        startRename: createStartRenameHandlerSolid(contextSolid),
        submitRename: createSubmitRenameHandlerSolid(
          contextSolid,
          cancelRenameSolid,
        ),
      };
    useSyncedShowcaseNameSolid(
      optionsSolid,
      renamingNameSolid,
      setNameDraftSolid,
    );
    useRenameInputFocusSolid(renamingNameSolid, nameFieldReferenceSolid);
    return {
      cancelRename: actionsSolid.cancelRename,
      get nameDraft(): string {
        return nameDraftSolid();
      },
      get nameError(): string {
        return nameErrorSolid();
      },
      nameFieldRef: nameFieldReferenceSolid,
      nameTitleButtonRef: nameTitleButtonReferenceSolid,
      get renamingName(): boolean {
        return renamingNameSolid();
      },
      get savingName(): boolean {
        return savingNameSolid();
      },
      setNameDraft: setNameDraftSolid,
      setNameError: setNameErrorSolid,
      startRename: actionsSolid.startRename,
      submitRename: actionsSolid.submitRename,
    };
  };

export default useShowcaseNameFieldModelSolid;
