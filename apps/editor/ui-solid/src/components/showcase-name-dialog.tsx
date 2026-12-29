/* oxlint-disable eslint/capitalized-comments, eslint/max-lines, eslint/max-lines-per-function, eslint/sort-imports, typescript/prefer-readonly-parameter-types, unicorn-js/no-adjacent-block-comments -- Name dialog owns the draft, busy state, validation error, suggestion deletion, and submit flow. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import { Show, createSignal } from "solid-js";
/* jscpd:ignore-start */
import type { JSX } from "@solidjs/web";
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
  readonly onSubmit: (event: LockedDOMFormEvent) => void;
  /* jscpd:ignore-end */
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

const errorMessageOfSolid = function errorMessageOfSolid(
    error: unknown,
    fallback: string,
  ): string {
    if (Error.isError(error) && error.message) {
      return error.message;
    }
    return fallback;
  },
  ShowcaseNameFormActionsSolid = function ShowcaseNameFormActionsSolid(
    properties: ShowcaseNameFormActionsProperties,
  ): JSX.Element {
    return (
      <div class="showcase-shell-form-actions">
        <button
          class="button"
          onClick={(): void => {
            properties.onClose?.();
          }}
          type="button"
        >
          Cancel
        </button>
        <button
          class="button button-primary"
          disabled={properties.submitDisabled}
          type="submit"
        >
          {properties.submitLabel}
        </button>
      </div>
    );
  },
  useNameDialogFieldsSolid = function useNameDialogFieldsSolid(
    initialValue: () => string,
  ): NameDialogFields {
    const [value, setValueSignal] = createSignal(initialValue),
      [busy, setBusySignal] = createSignal(false),
      [deletingId, setDeletingIdSignal] = createSignal<number | undefined>(),
      [error, setErrorSignal] = createSignal("");
    return {
      get busy(): boolean {
        return busy();
      },
      get deletingId(): number | undefined {
        return deletingId();
      },
      get error(): string {
        return error();
      },
      setBusy: function setBusy(isBusy: boolean): void {
        setBusySignal(isBusy);
      },
      setDeletingId: function setDeletingId(id: number | undefined): void {
        setDeletingIdSignal(id);
      },
      setError: function setError(message: string): void {
        setErrorSignal(message);
      },
      setValue: function setValue(nextValue: string): void {
        setValueSignal(nextValue);
      },
      get value(): string {
        return value();
      },
    };
  },
  submitAndCloseSolid = async function submitAndCloseSolid(
    properties: ShowcaseNameDialogProperties,
    trimmed: string,
  ): Promise<void> {
    await properties.onSubmit(trimmed);
    properties.onClose?.();
  },
  saveNameSolid = async function saveNameSolid(
    properties: ShowcaseNameDialogProperties,
    fields: NameDialogFields,
    trimmed: string,
  ): Promise<void> {
    try {
      await submitAndCloseSolid(properties, trimmed);
    } catch (submitError) {
      fields.setError(
        errorMessageOfSolid(submitError, "Could not save the name."),
      );
      fields.setBusy(false);
    }
  },
  submitNameSolid = async function submitNameSolid(
    properties: ShowcaseNameDialogProperties,
    fields: NameDialogFields,
    event: LockedDOMFormEvent,
  ): Promise<void> {
    event.preventDefault();
    const trimmed = fields.value.trim();
    if (!trimmed || fields.busy) {
      return;
    }
    fields.setBusy(true);
    fields.setError("");
    await saveNameSolid(properties, fields, trimmed);
  },
  removeCategorySuggestionSolid = async function removeCategorySuggestionSolid(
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
        errorMessageOfSolid(deleteError, "Could not delete the category."),
      );
    }
    fields.setDeletingId(undefined);
  },
  resolveDeleteHandlerSolid = function resolveDeleteHandlerSolid(
    properties: ShowcaseNameDialogProperties,
    fields: NameDialogFields,
  ): ((suggestion: DomainTypes.Category) => void) | undefined {
    if (!properties.onDeleteSuggestion) {
      return undefined;
    }
    return (suggestion): void => {
      void removeCategorySuggestionSolid(properties, fields, suggestion);
    };
  },
  createNameSubmitHandlerSolid = function createNameSubmitHandlerSolid(
    properties: ShowcaseNameDialogProperties,
    fields: NameDialogFields,
  ): (event: LockedDOMFormEvent) => void {
    return (event): void => {
      void submitNameSolid(properties, fields, event);
    };
  },
  resolveNameSubmitLabelSolid = function resolveNameSubmitLabelSolid(
    isBusy: boolean,
    submitLabel: string | undefined,
  ): string {
    if (isBusy) {
      return "Saving…";
    }
    return submitLabel ?? "Save";
  },
  useNameDialogStateSolid = function useNameDialogStateSolid(
    properties: ShowcaseNameDialogProperties,
  ): NameDialogState {
    const fields = useNameDialogFieldsSolid(
        () => properties.initialValue ?? "",
      ),
      onSubmit = createNameSubmitHandlerSolid(properties, fields);
    return {
      get deletingSuggestionId(): number | undefined {
        return fields.deletingId;
      },
      get error(): string {
        return fields.error;
      },
      onChange: fields.setValue,
      get onDelete(): ((suggestion: DomainTypes.Category) => void) | undefined {
        return resolveDeleteHandlerSolid(properties, fields);
      },
      onSubmit,
      get submitDisabled(): boolean {
        return !fields.value.trim() || fields.busy;
      },
      get submitLabel(): string {
        return resolveNameSubmitLabelSolid(fields.busy, properties.submitLabel);
      },
      get value(): string {
        return fields.value;
      },
    };
  },
  ShowcaseNameDialogErrorSolid = function ShowcaseNameDialogErrorSolid(
    properties: ShowcaseNameDialogErrorProperties,
  ): JSX.Element {
    return (
      <Show when={properties.error !== ""}>
        <p class="showcase-error" role="alert">
          {properties.error}
        </p>
      </Show>
    );
  },
  ShowcaseNameDialogFormSolid = function ShowcaseNameDialogFormSolid(
    properties: ShowcaseNameDialogFormProperties,
  ): JSX.Element {
    return (
      <form
        class="showcase-name-dialog"
        onSubmit={(event): void => {
          properties.state.onSubmit(event);
        }}
      >
        <ShowcaseNameField
          deletingSuggestionId={properties.state.deletingSuggestionId}
          label={properties.properties.label ?? "Name"}
          onChange={properties.state.onChange}
          onDelete={properties.state.onDelete}
          suggestions={properties.properties.suggestions ?? []}
          suggestionsLabel={properties.properties.suggestionsLabel}
          value={properties.state.value}
        />
        <ShowcaseNameDialogErrorSolid error={properties.state.error} />
        <ShowcaseNameFormActionsSolid
          onClose={properties.properties.onClose}
          submitDisabled={properties.state.submitDisabled}
          submitLabel={properties.state.submitLabel}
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
    const stateSolid = useNameDialogStateSolid(properties);
    return (
      <ShowcaseDialog
        onClose={properties.onClose}
        subtitle={properties.subtitle ?? ""}
        title={properties.title}
      >
        <ShowcaseNameDialogFormSolid
          properties={properties}
          state={stateSolid}
        />
      </ShowcaseDialog>
    );
  };

export default ShowcaseNameDialog;
