import { useState } from "react";
import type { FormEvent } from "react";
import { ShowcaseDialog } from "./ShowcaseDialog";
import { ShowcaseNameField } from "./ShowcaseNameField";
import type { Category } from "../types/domain";

export interface ShowcaseNameDialogProps {
  initialValue?: string;
  label?: string;
  onDeleteSuggestion?: (suggestion: Category) => Promise<void> | void;
  onSubmit: (name: string) => Promise<void> | void;
  onClose?: () => void;
  submitLabel?: string;
  subtitle?: string;
  suggestions?: Category[];
  suggestionsLabel?: string | null;
  title: string;
}

// The one name form used to create a category or grouping and to rename either
// in place. Both actions write immediately, so there is no draft Save; the
// `suggestions` pool turns the field into a pool picker for a new category.
function ShowcaseNameDialog({
  initialValue = "",
  label = "Name",
  onDeleteSuggestion,
  onSubmit,
  onClose,
  submitLabel = "Save",
  subtitle = "",
  suggestions = [],
  suggestionsLabel,
  title,
}: ShowcaseNameDialogProps) {
  const [value, setValue] = useState(initialValue);
  const [busy, setBusy] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const trimmed = value.trim();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!trimmed || busy) {
      return;
    }

    setBusy(true);
    setError("");

    try {
      await onSubmit(trimmed);
      onClose?.();
    } catch (submitError) {
      setError(
        (submitError instanceof Error ? submitError.message : "") ||
          "Could not save the name.",
      );
      setBusy(false);
    }
  }

  async function removeSuggestion(suggestion: Category) {
    if (!onDeleteSuggestion || deletingId != null) {
      return;
    }

    setDeletingId(suggestion.id);
    setError("");

    try {
      await onDeleteSuggestion(suggestion);
    } catch (deleteError) {
      setError(
        (deleteError instanceof Error ? deleteError.message : "") ||
          "Could not delete the category.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <ShowcaseDialog onClose={onClose} subtitle={subtitle} title={title}>
      <form className="showcase-name-dialog" onSubmit={submit}>
        <ShowcaseNameField
          deletingSuggestionId={deletingId}
          label={label}
          onChange={setValue}
          onDelete={onDeleteSuggestion ? removeSuggestion : undefined}
          suggestions={suggestions}
          suggestionsLabel={suggestionsLabel}
          value={value}
        />

        {error ? (
          <p className="showcase-error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="showcase-shell-form-actions">
          <button className="button" onClick={onClose} type="button">
            Cancel
          </button>
          <button
            className="button button-primary"
            disabled={!trimmed || busy}
            type="submit"
          >
            {busy ? "Saving…" : submitLabel}
          </button>
        </div>
      </form>
    </ShowcaseDialog>
  );
}

export { ShowcaseNameDialog };
