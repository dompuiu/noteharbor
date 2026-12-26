"use no memo";

import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import showcaseRenameActionsModule from "./showcase-rename-actions";

interface UseShowcaseNameFieldOptions {
  readonly showcase: DomainTypes.Showcase | undefined;
  readonly showcaseName: string;
  readonly renameShowcase: (
    showcaseId: number,
    name: string,
  ) => Promise<DomainTypes.Showcase>;
}

interface NameFieldValues {
  readonly nameDraft: string;
  readonly nameError: string;
  readonly renamingName: boolean;
  readonly savingName: boolean;
  readonly setNameDraft: Dispatch<SetStateAction<string>>;
  readonly setNameError: Dispatch<SetStateAction<string>>;
  readonly setRenamingName: Dispatch<SetStateAction<boolean>>;
  readonly setSavingName: Dispatch<SetStateAction<boolean>>;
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
  readonly submitRename: (
    event: LockedReactFormEvent<LockedHTMLFormElement>,
  ) => Promise<void>;
}

interface ShowcaseNameFieldResult extends NameFieldActions {
  readonly nameDraft: string;
  readonly nameError: string;
  readonly nameFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly nameTitleButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly renamingName: boolean;
  readonly savingName: boolean;
  readonly setNameDraft: Dispatch<SetStateAction<string>>;
  readonly setNameError: Dispatch<SetStateAction<string>>;
}

const { applyShowcaseRename } = showcaseRenameActionsModule,
  focusOnNextFrame = function focusOnNextFrame(
    target: LockedReferenceObject<LockedHTMLElement | null>,
  ): void {
    requestAnimationFrame(() => target.current?.focus());
  },
  useNameFieldValues = function useNameFieldValues(
    showcaseName: string,
  ): NameFieldValues {
    const [nameDraft, setNameDraft] = useState(showcaseName),
      [nameError, setNameError] = useState(""),
      [renamingName, setRenamingName] = useState(false),
      [savingName, setSavingName] = useState(false);
    return {
      nameDraft,
      nameError,
      renamingName,
      savingName,
      setNameDraft,
      setNameError,
      setRenamingName,
      setSavingName,
    };
  },
  useNameFieldReferences =
    function useNameFieldReferences(): NameFieldReferences {
      const nameFieldReference = useRef<LockedHTMLInputElement | null>(null),
        nameTitleButtonReference = useRef<LockedHTMLButtonElement | null>(null);
      return {
        nameFieldRef: nameFieldReference,
        nameTitleButtonRef: nameTitleButtonReference,
      };
    },
  // Keep the local draft in step with the provider row. The draft only exists
  // While the title is a field; opening the field seeds it from the row and
  // Closing it drops back to the row's name.
  useSyncedShowcaseName = function useSyncedShowcaseName(
    showcaseName: string,
    isRenaming: boolean,
    setNameDraft: (name: string) => void,
  ): void {
    const [syncedShowcaseName, setSyncedShowcaseName] = useState(showcaseName);
    if (isRenaming || syncedShowcaseName === showcaseName) {
      return;
    }
    setSyncedShowcaseName(showcaseName);
    setNameDraft(showcaseName);
  },
  // Entering the rename lands the cursor in the title field, selected, so the
  // Name can be retyped at once.
  useRenameInputFocus = function useRenameInputFocus(
    isRenaming: boolean,
    nameFieldReference: LockedReferenceObject<LockedHTMLInputElement | null>,
  ): void {
    useEffect(() => {
      if (!isRenaming) {
        return;
      }
      const field = nameFieldReference.current;
      if (!field) {
        return;
      }
      field.focus();
      field.select();
    }, [isRenaming, nameFieldReference]);
  },
  createStartRenameHandler = function createStartRenameHandler(
    context: NameFieldContext,
  ): () => void {
    return function startRename(): void {
      if (!context.showcase) {
        return;
      }
      context.setNameDraft(context.showcase.name);
      context.setNameError("");
      context.setRenamingName(true);
    };
  },
  createCancelRenameHandler = function createCancelRenameHandler(
    context: NameFieldContext,
  ): () => void {
    return function cancelRename(): void {
      if (context.savingName) {
        return;
      }
      context.setRenamingName(false);
      context.setNameDraft(context.showcaseName);
      context.setNameError("");
      focusOnNextFrame(context.nameTitleButtonRef);
    };
  },
  createApplyRenameOptions = function createApplyRenameOptions(
    context: NameFieldContext,
    cancelRename: () => void,
  ): Parameters<typeof applyShowcaseRename>[0] {
    return {
      cancelRename,
      nameDraft: context.nameDraft,
      onDone: (): void => {
        focusOnNextFrame(context.nameTitleButtonRef);
      },
      renameShowcase: context.renameShowcase,
      savingName: context.savingName,
      setNameDraft: context.setNameDraft,
      setNameError: context.setNameError,
      setRenamingName: context.setRenamingName,
      setSavingName: context.setSavingName,
      showcase: context.showcase,
    };
  },
  createSubmitRenameHandler = function createSubmitRenameHandler(
    context: NameFieldContext,
    cancelRename: () => void,
  ): (event: LockedReactFormEvent<LockedHTMLFormElement>) => Promise<void> {
    return async function submitRename(
      event: LockedReactFormEvent<LockedHTMLFormElement>,
    ): Promise<void> {
      event.preventDefault();
      await applyShowcaseRename(
        createApplyRenameOptions(context, cancelRename),
      );
    };
  },
  createNameFieldActions = function createNameFieldActions(
    context: NameFieldContext,
  ): NameFieldActions {
    const cancelRename = createCancelRenameHandler(context);
    return {
      cancelRename,
      startRename: createStartRenameHandler(context),
      submitRename: createSubmitRenameHandler(context, cancelRename),
    };
  },
  buildNameFieldResult = function buildNameFieldResult(
    context: NameFieldContext,
    actions: NameFieldActions,
  ): ShowcaseNameFieldResult {
    return {
      cancelRename: actions.cancelRename,
      nameDraft: context.nameDraft,
      nameError: context.nameError,
      nameFieldRef: context.nameFieldRef,
      nameTitleButtonRef: context.nameTitleButtonRef,
      renamingName: context.renamingName,
      savingName: context.savingName,
      setNameDraft: context.setNameDraft,
      setNameError: context.setNameError,
      startRename: actions.startRename,
      submitRename: actions.submitRename,
    };
  },
  useShowcaseNameFieldModel = function useShowcaseNameFieldModel(
    options: UseShowcaseNameFieldOptions,
  ): ShowcaseNameFieldResult {
    const values = useNameFieldValues(options.showcaseName),
      references = useNameFieldReferences(),
      context: NameFieldContext = {
        ...options,
        ...references,
        ...values,
      },
      actions = createNameFieldActions(context);
    useSyncedShowcaseName(
      options.showcaseName,
      values.renamingName,
      values.setNameDraft,
    );
    useRenameInputFocus(values.renamingName, references.nameFieldRef);
    return buildNameFieldResult(context, actions);
  },
  showcaseNameFieldModelModule = {
    useShowcaseNameFieldModel,
  };

export default showcaseNameFieldModelModule;
