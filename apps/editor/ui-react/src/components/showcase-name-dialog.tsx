import { type FormEvent, useState } from "react";
import type DomainTypes from "../types/domain";
import ShowcaseDialog from "./showcase-dialog";
import ShowcaseNameField from "./showcase-name-field";

interface ShowcaseNameDialogProperties {
  initialValue?: string;
  label?: string;
  onDeleteSuggestion?: (
    suggestion: DomainTypes.Category,
  ) => Promise<void> | void;
  onSubmit: (name: string) => Promise<void> | void;
  onClose?: () => void;
  submitLabel?: string;
  subtitle?: string;
  suggestions?: DomainTypes.Category[];
  suggestionsLabel?: string;
  title: string;
}

interface ShowcaseNameFormActionsProperties {
  onClose: (() => void) | undefined;
  submitDisabled: boolean;
  submitLabel: string;
}

const errorMessageOf = function errorMessageOf(
    error: unknown,
    fallback: string,
  ): string {
    if (Error.isError(error) && error.message) {
      return error.message;
    }
    return fallback;
  },
  ShowcaseNameFormActions = function ShowcaseNameFormActions({
    onClose,
    submitDisabled,
    submitLabel,
  }: ShowcaseNameFormActionsProperties) {
    return (
      <div className="showcase-shell-form-actions">
        <button className="button" onClick={onClose} type="button">
          Cancel
        </button>
        <button
          className="button button-primary"
          disabled={submitDisabled}
          type="submit"
        >
          {submitLabel}
        </button>
      </div>
    );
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
  }: ShowcaseNameDialogProperties) {
    const [value, setValue] = useState(initialValue),
      [busy, setBusy] = useState(false),
      [deletingId, setDeletingId] = useState<number | undefined>(),
      [error, setError] = useState(""),
      trimmed = value.trim(),
      close = onClose ?? (() => {}),
      submit = async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (!trimmed || busy) {
          return;
        }

        setBusy(true);
        setError("");

        try {
          await onSubmit(trimmed);
          close();
        } catch (submitError) {
          setError(errorMessageOf(submitError, "Could not save the name."));
          setBusy(false);
        }
      },
      removeSuggestion = async function removeSuggestion(
        suggestion: DomainTypes.Category,
      ) {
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
      };

    let resolvedOnDelete, content;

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

          <ShowcaseNameFormActions
            onClose={onClose}
            submitDisabled={!trimmed || busy}
            submitLabel={content}
          />
        </form>
      </ShowcaseDialog>
    );
  };

export default ShowcaseNameDialog;
