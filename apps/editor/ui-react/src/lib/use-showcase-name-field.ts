import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import showcaseScreenModule from "./showcase-screen";

interface UseShowcaseNameFieldOptions {
  readonly showcase: DomainTypes.Showcase | undefined;
  readonly showcaseName: string;
  readonly renameShowcase: (
    showcaseId: number,
    name: string,
  ) => Promise<DomainTypes.Showcase>;
}

interface ApplyShowcaseRenameOptions {
  readonly cancelRename: () => void;
  readonly nameDraft: string;
  readonly onDone: () => void;
  readonly renameShowcase: (
    showcaseId: number,
    name: string,
  ) => Promise<DomainTypes.Showcase>;
  readonly savingName: boolean;
  readonly setNameDraft: (name: string) => void;
  readonly setNameError: (message: string) => void;
  readonly setRenamingName: (isRenaming: boolean) => void;
  readonly setSavingName: (isSaving: boolean) => void;
  readonly showcase: DomainTypes.Showcase | undefined;
}

interface CommitShowcaseRenameOptions {
  readonly onDone: () => void;
  readonly renameShowcase: (
    showcaseId: number,
    name: string,
  ) => Promise<DomainTypes.Showcase>;
  readonly setNameDraft: (name: string) => void;
  readonly setNameError: (message: string) => void;
  readonly setRenamingName: (isRenaming: boolean) => void;
  readonly setSavingName: (isSaving: boolean) => void;
  readonly showcaseId: number;
  readonly trimmed: string;
}

const { errorText } = showcaseScreenModule,
  focusOnNextFrame = function focusOnNextFrame(
    target: LockedReferenceObject<LockedHTMLElement | null>,
  ): void {
    requestAnimationFrame(() => target.current?.focus());
  },
  commitShowcaseRename = async function commitShowcaseRename({
    onDone,
    renameShowcase,
    setNameDraft,
    setNameError,
    setRenamingName,
    setSavingName,
    showcaseId,
    trimmed,
  }: CommitShowcaseRenameOptions): Promise<void> {
    setSavingName(true);
    setNameError("");

    try {
      await renameShowcase(showcaseId, trimmed);
      setNameDraft(trimmed);
      setRenamingName(false);
      onDone();
    } catch (error) {
      setNameError(errorText(error, "Could not rename the showcase."));
    }

    setSavingName(false);
  },
  applyShowcaseRename = async function applyShowcaseRename({
    cancelRename,
    nameDraft,
    onDone,
    renameShowcase,
    savingName,
    setNameDraft,
    setNameError,
    setRenamingName,
    setSavingName,
    showcase,
  }: ApplyShowcaseRenameOptions): Promise<void> {
    if (!showcase || savingName) {
      return;
    }

    const trimmed = nameDraft.trim();

    if (!trimmed) {
      setNameError("A showcase name is required.");
      return;
    }

    if (trimmed === showcase.name) {
      cancelRename();
      return;
    }

    await commitShowcaseRename({
      onDone,
      renameShowcase,
      setNameDraft,
      setNameError,
      setRenamingName,
      setSavingName,
      showcaseId: showcase.id,
      trimmed,
    });
  },
  // The Showcase title as a field. The row owns the name; the draft exists only
  // While the field is open, and Save/Cancel close it.
  useShowcaseNameField = function useShowcaseNameField({
    showcase,
    showcaseName,
    renameShowcase,
  }: UseShowcaseNameFieldOptions): {
    cancelRename: () => void;
    nameDraft: string;
    nameError: string;
    nameFieldRef: RefObject<HTMLInputElement | null>;
    nameTitleButtonRef: RefObject<HTMLButtonElement | null>;
    renamingName: boolean;
    savingName: boolean;
    setNameDraft: Dispatch<SetStateAction<string>>;
    setNameError: Dispatch<SetStateAction<string>>;
    startRename: () => void;
    submitRename: (
      event: LockedReactFormEvent<LockedHTMLFormElement>,
    ) => Promise<void>;
  } {
    const [nameDraft, setNameDraft] = useState(showcaseName),
      [nameError, setNameError] = useState(""),
      [renamingName, setRenamingName] = useState(false),
      [savingName, setSavingName] = useState(false),
      nameFieldReference = useRef<HTMLInputElement | null>(null),
      nameTitleButtonReference = useRef<HTMLButtonElement | null>(null),
      // Keep the local draft in step with the provider row. The draft only exists
      // While the title is a field; opening the field seeds it from the row and
      // Closing it drops back to the row's name.
      [syncedShowcaseName, setSyncedShowcaseName] = useState(showcaseName);
    if (!renamingName && syncedShowcaseName !== showcaseName) {
      setSyncedShowcaseName(showcaseName);
      setNameDraft(showcaseName);
    }

    // Entering the rename lands the cursor in the title field, selected, so the
    // Name can be retyped at once.
    useEffect(() => {
      if (!renamingName) {
        return;
      }

      const field = nameFieldReference.current;

      if (!field) {
        return;
      }

      field.focus();
      field.select();
    }, [renamingName]);

    {
      const startRename = function startRename(): void {
          if (!showcase) {
            return;
          }

          setNameDraft(showcase.name);
          setNameError("");
          setRenamingName(true);
        },
        cancelRename = function cancelRename(): void {
          if (savingName) {
            return;
          }

          setRenamingName(false);
          setNameDraft(showcaseName);
          setNameError("");
          focusOnNextFrame(nameTitleButtonReference);
        },
        submitRename = async function submitRename(
          event: LockedReactFormEvent<LockedHTMLFormElement>,
        ): Promise<void> {
          event.preventDefault();
          await applyShowcaseRename({
            cancelRename,
            nameDraft,
            onDone: () => {
              focusOnNextFrame(nameTitleButtonReference);
            },
            renameShowcase,
            savingName,
            setNameDraft,
            setNameError,
            setRenamingName,
            setSavingName,
            showcase,
          });
        };

      return {
        cancelRename,
        nameDraft,
        nameError,
        nameFieldRef: nameFieldReference,
        nameTitleButtonRef: nameTitleButtonReference,
        renamingName,
        savingName,
        setNameDraft,
        setNameError,
        startRename,
        submitRename,
      };
    }
  };

export default useShowcaseNameField;
