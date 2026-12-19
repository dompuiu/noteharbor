import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { errorText } from "./showcaseScreen";
import type { Showcase } from "../types/domain";

interface UseShowcaseNameFieldOptions {
  showcase: Showcase | null;
  showcaseName: string;
  renameShowcase: (showcaseId: number, name: string) => Promise<Showcase>;
}

// The Showcase title as a field. The row owns the name; the draft exists only
// while the field is open, and Save/Cancel close it.
export function useShowcaseNameField({
  showcase,
  showcaseName,
  renameShowcase,
}: UseShowcaseNameFieldOptions) {
  const [nameDraft, setNameDraft] = useState(showcaseName);
  const [nameError, setNameError] = useState("");
  const [renamingName, setRenamingName] = useState(false);
  const [savingName, setSavingName] = useState(false);
  const nameFieldRef = useRef<HTMLInputElement | null>(null);
  const nameTitleButtonRef = useRef<HTMLButtonElement | null>(null);

  // Keep the local draft in step with the provider row. The draft only exists
  // while the title is a field; opening the field seeds it from the row and
  // closing it drops back to the row's name.
  const [syncedShowcaseName, setSyncedShowcaseName] = useState(showcaseName);
  if (!renamingName && syncedShowcaseName !== showcaseName) {
    setSyncedShowcaseName(showcaseName);
    setNameDraft(showcaseName);
  }

  // Entering the rename lands the cursor in the title field, selected, so the
  // name can be retyped at once.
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

  function startRename() {
    if (!showcase) {
      return;
    }

    setNameDraft(showcase.name);
    setNameError("");
    setRenamingName(true);
  }

  function cancelRename() {
    if (savingName) {
      return;
    }

    setRenamingName(false);
    setNameDraft(showcaseName);
    setNameError("");
    requestAnimationFrame(() => nameTitleButtonRef.current?.focus());
  }

  async function submitRename(event: FormEvent<HTMLFormElement>) {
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
  }

  return {
    nameDraft,
    setNameDraft,
    nameError,
    setNameError,
    renamingName,
    savingName,
    nameFieldRef,
    nameTitleButtonRef,
    startRename,
    cancelRename,
    submitRename,
  };
}
