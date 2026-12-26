"use no memo";

import { type Dispatch, type JSX, type SetStateAction, useState } from "react";

interface GroupingNameFormProperties {
  readonly onAdd: (name: string) => Promise<void> | void;
  readonly onClose?: () => void;
}

interface GroupingSubmitOptions {
  readonly onAdd: (name: string) => Promise<void> | void;
  readonly onClose?: () => void;
}

interface GroupingSubmitState {
  readonly setBusy: (isBusy: boolean) => void;
  readonly setError: (message: string) => void;
}

interface GroupingFormState {
  readonly busy: boolean;
  readonly error: string;
  readonly name: string;
  readonly setName: Dispatch<SetStateAction<string>>;
  readonly submit: (
    event: LockedReactFormEvent<LockedHTMLFormElement>,
  ) => Promise<void>;
  readonly trimmed: string;
}

interface GroupingNameFieldProperties {
  readonly name: string;
  readonly setName: Dispatch<SetStateAction<string>>;
}

interface GroupingFormActionsProperties {
  readonly busy: boolean;
  readonly onClose?: () => void;
  readonly trimmed: string;
}

const groupingSubmitErrorMessage = function groupingSubmitErrorMessage(
    submitError: unknown,
  ): string {
    if (Error.isError(submitError)) {
      return submitError.message || "Could not add the grouping.";
    }
    return "Could not add the grouping.";
  },
  submitGroupingName = async function submitGroupingName(
    options: GroupingSubmitOptions,
    trimmed: string,
    state: GroupingSubmitState,
  ): Promise<void> {
    state.setBusy(true);
    state.setError("");
    let didSucceed = false;
    try {
      await options.onAdd(trimmed);
      didSucceed = true;
    } catch (submitError) {
      state.setError(groupingSubmitErrorMessage(submitError));
      state.setBusy(false);
    }
    if (didSucceed) {
      options.onClose?.();
    }
  },
  createGroupingSubmitHandler = function createGroupingSubmitHandler(
    options: GroupingSubmitOptions,
    values: {
      readonly busy: boolean;
      readonly setBusy: (isBusy: boolean) => void;
      readonly setError: (message: string) => void;
      readonly trimmed: string;
    },
  ): (event: LockedReactFormEvent<LockedHTMLFormElement>) => Promise<void> {
    return async function handleGroupingSubmit(event): Promise<void> {
      event.preventDefault();
      if (values.trimmed.length === 0 || values.busy) {
        return;
      }
      await submitGroupingName(options, values.trimmed, values);
    };
  },
  useGroupingNameForm = function useGroupingNameForm(
    options: GroupingNameFormProperties,
  ): GroupingFormState {
    const [name, setName] = useState(""),
      [busy, setBusy] = useState(false),
      [error, setError] = useState(""),
      trimmed = name.trim(),
      submit = createGroupingSubmitHandler(options, {
        busy,
        setBusy,
        setError,
        trimmed,
      });
    return { busy, error, name, setName, submit, trimmed };
  },
  createGroupingFieldChangeHandler = function createGroupingFieldChangeHandler(
    setName: Dispatch<SetStateAction<string>>,
  ): (event: LockedReactChangeEvent<LockedHTMLInputElement>) => void {
    return function handleGroupingFieldChange(event): void {
      setName(event.target.value);
    };
  },
  GroupingNameField = function GroupingNameField(
    properties: GroupingNameFieldProperties,
  ): JSX.Element {
    return (
      <label className="field-block">
        <span>Grouping name</span>
        <input
          aria-label="Grouping name"
          autoFocus
          onChange={createGroupingFieldChangeHandler(properties.setName)}
          value={properties.name}
        />
        <small className="field-help">For example, Kingdom.</small>
      </label>
    );
  },
  GroupingFormError = function GroupingFormError(properties: {
    readonly error: string;
  }): JSX.Element | undefined {
    if (properties.error.length === 0) {
      return undefined;
    }
    return (
      <p className="showcase-error" role="alert">
        {properties.error}
      </p>
    );
  },
  GroupingFormActions = function GroupingFormActions(
    properties: GroupingFormActionsProperties,
  ): JSX.Element {
    return (
      <div className="showcase-shell-form-actions">
        <button className="button" onClick={properties.onClose} type="button">
          Cancel
        </button>
        <button
          className="button button-primary"
          disabled={properties.trimmed.length === 0 || properties.busy}
          type="submit"
        >
          Add grouping
        </button>
      </div>
    );
  },
  createGroupingFormSubmitHandler = function createGroupingFormSubmitHandler(
    submit: GroupingFormState["submit"],
  ): (event: LockedReactFormEvent<LockedHTMLFormElement>) => void {
    return function handleGroupingFormSubmit(event): void {
      void submit(event);
    };
  },
  GroupingNameForm = function GroupingNameForm(
    properties: GroupingNameFormProperties,
  ): JSX.Element {
    const form = useGroupingNameForm(properties);
    return (
      <form
        className="showcase-shell-form"
        onSubmit={createGroupingFormSubmitHandler(form.submit)}
      >
        <GroupingNameField name={form.name} setName={form.setName} />
        <GroupingFormError error={form.error} />
        <GroupingFormActions
          busy={form.busy}
          onClose={properties.onClose}
          trimmed={form.trimmed}
        />
      </form>
    );
  },
  showcaseAddDialogFormModule = {
    GroupingNameForm,
    addDialogAfterLabel: function addDialogAfterLabel(
      afterId: number | undefined,
    ): string {
      if (afterId === undefined) {
        return "at the end";
      }
      return "after the chosen item";
    },
  };

export default showcaseAddDialogFormModule;
