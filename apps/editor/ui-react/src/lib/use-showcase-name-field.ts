import {
  type FormEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import showcaseScreenModule from "./showcase-screen";

interface UseShowcaseNameFieldOptions {
  showcase: DomainTypes.Showcase | undefined;
  showcaseName: string;
  renameShowcase: (
    showcaseId: number,
    name: string,
  ) => Promise<DomainTypes.Showcase>;
}

interface ApplyShowcaseRenameOptions {
  cancelRename: () => void;
  nameDraft: string;
  onDone: () => void;
  renameShowcase: (
    showcaseId: number,
    name: string,
  ) => Promise<DomainTypes.Showcase>;
  savingName: boolean;
  setNameDraft: (name: string) => void;
  setNameError: (message: string) => void;
  setRenamingName: (isRenaming: boolean) => void;
  setSavingName: (isSaving: boolean) => void;
  showcase: DomainTypes.Showcase | undefined;
}

interface CommitShowcaseRenameOptions {
  onDone: () => void;
  renameShowcase: (
    showcaseId: number,
    name: string,
  ) => Promise<DomainTypes.Showcase>;
  setNameDraft: (name: string) => void;
  setNameError: (message: string) => void;
  setRenamingName: (isRenaming: boolean) => void;
  setSavingName: (isSaving: boolean) => void;
  showcaseId: number;
  trimmed: string;
}

const { errorText } = showcaseScreenModule,
  focusOnNextFrame = function focusOnNextFrame(
    target: RefObject<HTMLElement | null>,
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
  }: UseShowcaseNameFieldOptions) {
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
      const startRename = function startRename() {
          if (!showcase) {
            return;
          }

          setNameDraft(showcase.name);
          setNameError("");
          setRenamingName(true);
        },
        cancelRename = function cancelRename() {
          if (savingName) {
            return;
          }

          setRenamingName(false);
          setNameDraft(showcaseName);
          setNameError("");
          focusOnNextFrame(nameTitleButtonReference);
        },
        submitRename = async function submitRename(
          event: FormEvent<HTMLFormElement>,
        ) {
          event.preventDefault();
          await applyShowcaseRename({
            cancelRename,
            nameDraft,
            onDone: () => focusOnNextFrame(nameTitleButtonReference),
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
