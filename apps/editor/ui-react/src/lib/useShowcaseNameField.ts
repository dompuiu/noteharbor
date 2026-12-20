import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { Showcase } from "../types/domain";
import { errorText } from "./showcaseScreen";

interface UseShowcaseNameFieldOptions {
  showcase: Showcase | undefined;
  showcaseName: string;
  renameShowcase: (showcaseId: number, name: string) => Promise<Showcase>;
}

// The Showcase title as a field. The row owns the name; the draft exists only
// While the field is open, and Save/Cancel close it.
export const useShowcaseNameField = function useShowcaseNameField({
  showcase,
  showcaseName,
  renameShowcase,
}: UseShowcaseNameFieldOptions) {
  const [nameDraft, setNameDraft] = useState(showcaseName),
    [nameError, setNameError] = useState(""),
    [renamingName, setRenamingName] = useState(false),
    [savingName, setSavingName] = useState(false),
    nameFieldRef = useRef<HTMLInputElement | null>(null),
    nameTitleButtonRef = useRef<HTMLButtonElement | null>(null),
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

    const field = nameFieldRef.current;

    if (field) {
      field.focus();
      field.select();
    }
  }, [renamingName]);

  let startRename = function startRename() {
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
      requestAnimationFrame(() => nameTitleButtonRef.current?.focus());
    },
    submitRename = async function submitRename(
      event: FormEvent<HTMLFormElement>,
    ) {
      event.preventDefault();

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

      setSavingName(true);
      setNameError("");

      try {
        await renameShowcase(showcase.id, trimmed);
        setNameDraft(trimmed);
        setRenamingName(false);
        requestAnimationFrame(() => nameTitleButtonRef.current?.focus());
      } catch (error) {
        setNameError(errorText(error, "Could not rename the showcase."));
      }
      setSavingName(false);
    };

  return {
    cancelRename,
    nameDraft,
    nameError,
    nameFieldRef,
    nameTitleButtonRef,
    renamingName,
    savingName,
    setNameDraft,
    setNameError,
    startRename,
    submitRename,
  };
};
