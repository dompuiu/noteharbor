"use no memo";

import { type ComponentProps, type JSX, useState } from "react";
import type DomainTypes from "../types/domain";
import ShowcaseDialog from "./showcase-dialog";
import ShowcaseNameField from "./showcase-name-field";

interface ShowcaseNameDialogProperties {
  readonly initialValue?: string;
  readonly label?: string;
  readonly onDeleteSuggestion?: (
    suggestion: DomainTypes.Category,
  ) => Promise<void> | void;
  readonly onSubmit: (name: string) => Promise<void> | void;
  readonly onClose?: () => void;
  readonly submitLabel?: string;
  readonly subtitle?: string;
  readonly suggestions?: readonly DomainTypes.Category[];
  readonly suggestionsLabel?: string;
  readonly title: string;
}

interface ShowcaseNameFormActionsProperties {
  readonly onClose: (() => void) | undefined;
  readonly submitDisabled: boolean;
  readonly submitLabel: string;
}

interface NameDialogFields {
  readonly busy: boolean;
  readonly deletingId: number | undefined;
  readonly error: string;
  readonly setBusy: (isBusy: boolean) => void;
  readonly setDeletingId: (id: number | undefined) => void;
  readonly setError: (message: string) => void;
  readonly setValue: (value: string) => void;
  readonly value: string;
}

interface NameDialogState {
  readonly deletingSuggestionId: number | undefined;
  readonly error: string;
  readonly onChange: (value: string) => void;
  readonly onDelete: ((suggestion: DomainTypes.Category) => void) | undefined;
  readonly onSubmit: (
    event: LockedReactFormEvent<LockedHTMLFormElement>,
  ) => void;
  readonly submitDisabled: boolean;
  readonly submitLabel: string;
  readonly value: string;
}

interface ShowcaseNameDialogFormProperties {
  readonly properties: ShowcaseNameDialogProperties;
  readonly state: NameDialogState;
}

interface ShowcaseNameDialogErrorProperties {
  readonly error: string;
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
  }: ShowcaseNameFormActionsProperties): JSX.Element {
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
  useNameDialogFields = function useNameDialogFields(
    initialValue: string,
  ): NameDialogFields {
    const [value, setValue] = useState(initialValue),
      [busy, setBusy] = useState(false),
      [deletingId, setDeletingId] = useState<number | undefined>(),
      [error, setError] = useState("");
    return {
      busy,
      deletingId,
      error,
      setBusy,
      setDeletingId,
      setError,
      setValue,
      value,
    };
  },
  submitAndClose = async function submitAndClose(
    properties: ShowcaseNameDialogProperties,
    trimmed: string,
  ): Promise<void> {
    await properties.onSubmit(trimmed);
    properties.onClose?.();
  },
  saveName = async function saveName(
    properties: ShowcaseNameDialogProperties,
    fields: NameDialogFields,
    trimmed: string,
  ): Promise<void> {
    try {
      await submitAndClose(properties, trimmed);
    } catch (submitError) {
      fields.setError(errorMessageOf(submitError, "Could not save the name."));
      fields.setBusy(false);
    }
  },
  submitName = async function submitName(
    properties: ShowcaseNameDialogProperties,
    fields: NameDialogFields,
    event: LockedReactFormEvent<LockedHTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();
    const trimmed = fields.value.trim();
    if (!trimmed || fields.busy) {
      return;
    }
    fields.setBusy(true);
    fields.setError("");
    await saveName(properties, fields, trimmed);
  },
  removeCategorySuggestion = async function removeCategorySuggestion(
    properties: ShowcaseNameDialogProperties,
    fields: NameDialogFields,
    suggestion: DomainTypes.Category,
  ): Promise<void> {
    if (!properties.onDeleteSuggestion || fields.deletingId !== undefined) {
      return;
    }
    fields.setDeletingId(suggestion.id);
    fields.setError("");
    try {
      await properties.onDeleteSuggestion(suggestion);
    } catch (deleteError) {
      fields.setError(
        errorMessageOf(deleteError, "Could not delete the category."),
      );
    }
    fields.setDeletingId(undefined);
  },
  resolveDeleteHandler = function resolveDeleteHandler(
    properties: ShowcaseNameDialogProperties,
    fields: NameDialogFields,
  ): ((suggestion: DomainTypes.Category) => void) | undefined {
    if (!properties.onDeleteSuggestion) {
      return undefined;
    }
    return (suggestion): void => {
      void removeCategorySuggestion(properties, fields, suggestion);
    };
  },
  createNameSubmitHandler = function createNameSubmitHandler(
    properties: ShowcaseNameDialogProperties,
    fields: NameDialogFields,
  ): (event: LockedReactFormEvent<LockedHTMLFormElement>) => void {
    return (event): void => {
      void submitName(properties, fields, event);
    };
  },
  resolveNameSubmitLabel = function resolveNameSubmitLabel(
    isBusy: boolean,
    submitLabel: string | undefined,
  ): string {
    if (isBusy) {
      return "Saving…";
    }
    return submitLabel ?? "Save";
  },
  useNameDialogState = function useNameDialogState(
    properties: ShowcaseNameDialogProperties,
  ): NameDialogState {
    const fields = useNameDialogFields(properties.initialValue ?? ""),
      trimmed = fields.value.trim();
    return {
      deletingSuggestionId: fields.deletingId,
      error: fields.error,
      onChange: fields.setValue,
      onDelete: resolveDeleteHandler(properties, fields),
      onSubmit: createNameSubmitHandler(properties, fields),
      submitDisabled: !trimmed || fields.busy,
      submitLabel: resolveNameSubmitLabel(fields.busy, properties.submitLabel),
      value: fields.value,
    };
  },
  nameFieldProperties = function nameFieldProperties(
    properties: ShowcaseNameDialogProperties,
    state: NameDialogState,
  ): ComponentProps<typeof ShowcaseNameField> {
    return {
      deletingSuggestionId: state.deletingSuggestionId,
      label: properties.label ?? "Name",
      onChange: state.onChange,
      onDelete: state.onDelete,
      suggestions: properties.suggestions ?? [],
      suggestionsLabel: properties.suggestionsLabel,
      value: state.value,
    };
  },
  ShowcaseNameDialogError = function ShowcaseNameDialogError({
    error,
  }: ShowcaseNameDialogErrorProperties): JSX.Element | undefined {
    if (error === "") {
      return undefined;
    }
    return (
      <p className="showcase-error" role="alert">
        {error}
      </p>
    );
  },
  ShowcaseNameDialogForm = function ShowcaseNameDialogForm({
    properties,
    state,
  }: ShowcaseNameDialogFormProperties): JSX.Element {
    return (
      <form className="showcase-name-dialog" onSubmit={state.onSubmit}>
        <ShowcaseNameField {...nameFieldProperties(properties, state)} />
        <ShowcaseNameDialogError error={state.error} />
        <ShowcaseNameFormActions
          onClose={properties.onClose}
          submitDisabled={state.submitDisabled}
          submitLabel={state.submitLabel}
        />
      </form>
    );
  },
  // The one name form used to create a category or grouping and to rename either
  // In place. Both actions write immediately, so there is no draft Save; the
  // `suggestions` pool turns the field into a pool picker for a new category.
  ShowcaseNameDialog = function ShowcaseNameDialog(
    properties: ShowcaseNameDialogProperties,
  ): JSX.Element {
    const state = useNameDialogState(properties);
    return (
      <ShowcaseDialog
        onClose={properties.onClose}
        subtitle={properties.subtitle ?? ""}
        title={properties.title}
      >
        <ShowcaseNameDialogForm properties={properties} state={state} />
      </ShowcaseDialog>
    );
  };

export default ShowcaseNameDialog;
