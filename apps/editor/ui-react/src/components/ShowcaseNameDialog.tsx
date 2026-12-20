import type { Category } from "../types/domain";
import type { FormEvent } from "react";
import { ShowcaseDialog } from "./ShowcaseDialog";
import { ShowcaseNameField } from "./ShowcaseNameField";
import { useState } from "react";

interface ShowcaseNameDialogProps {
  initialValue?: string;
  label?: string;
  onDeleteSuggestion?: (suggestion: Category) => Promise<void> | void;
  onSubmit: (name: string) => Promise<void> | void;
  onClose?: () => void;
  submitLabel?: string;
  subtitle?: string;
  suggestions?: Category[];
  suggestionsLabel?: string;
  title: string;
}

const errorMessageOf = function errorMessageOf(
    error: unknown,
    fallback: string,
  ): string {
    if (error instanceof Error && error.message) {
      return error.message;
    }
    return fallback;
  },
  // The one name form used to create a category or grouping and to rename either
  // In place. Both actions write immediately, so there is no draft Save; the
  // `suggestions` pool turns the field into a pool picker for a new category.
  ShowcaseNameDialog = function ShowcaseNameDialog({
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
    const [value, setValue] = useState(initialValue),
      [busy, setBusy] = useState(false),
      [deletingId, setDeletingId] = useState<number | undefined>(undefined),
      [error, setError] = useState(""),
      trimmed = value.trim();

    let submit = async function submit(event: FormEvent<HTMLFormElement>) {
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
          setError(errorMessageOf(submitError, "Could not save the name."));
          setBusy(false);
        }
      },
      removeSuggestion = async function removeSuggestion(suggestion: Category) {
        if (!onDeleteSuggestion || deletingId != undefined) {
          return;
        }

        setDeletingId(suggestion.id);
        setError("");

        try {
          await onDeleteSuggestion(suggestion);
        } catch (deleteError) {
          setError(
            errorMessageOf(deleteError, "Could not delete the category."),
          );
        }
        setDeletingId(undefined);
      },
      resolvedOnDelete,
      content;

    if (onDeleteSuggestion) {
      resolvedOnDelete = removeSuggestion;
    } else {
      resolvedOnDelete = undefined;
    }

    if (busy) {
      content = "Saving…";
    } else {
      content = submitLabel;
    }
    return (
      <ShowcaseDialog onClose={onClose} subtitle={subtitle} title={title}>
        <form className="showcase-name-dialog" onSubmit={submit}>
          <ShowcaseNameField
            deletingSuggestionId={deletingId}
            label={label}
            onChange={setValue}
            onDelete={resolvedOnDelete}
            suggestions={suggestions}
            suggestionsLabel={suggestionsLabel}
            value={value}
          />

          {Boolean(error) && (
            <p className="showcase-error" role="alert">
              {error}
            </p>
          )}

          <div className="showcase-shell-form-actions">
            <button className="button" onClick={onClose} type="button">
              Cancel
            </button>
            <button
              className="button button-primary"
              disabled={!trimmed || busy}
              type="submit"
            >
              {content}
            </button>
          </div>
        </form>
      </ShowcaseDialog>
    );
  };

export { ShowcaseNameDialog };
