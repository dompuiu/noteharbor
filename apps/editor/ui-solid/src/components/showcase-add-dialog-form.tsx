/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Add dialog grouping form owns its name, busy, and error state in one small module. */
import { type Setter, Show, createSignal } from "solid-js";
import type { JSX } from "@solidjs/web";

interface GroupingNameFormProperties {
  readonly onAdd: (name: string) => Promise<void> | void;
  readonly onClose?: () => void;
}

interface GroupingSubmitOptions {
  readonly onAdd: (name: string) => Promise<void> | void;
  readonly onClose?: () => void;
}

interface GroupingSubmitState {
  readonly setBusy: Setter<boolean>;
  readonly setError: Setter<string>;
}

interface GroupingSubmitValues extends GroupingSubmitState {
  readonly busy: boolean;
  readonly trimmed: string;
}

interface GroupingFormState {
  readonly busy: boolean;
  readonly error: string;
  readonly name: string;
  readonly setName: Setter<string>;
  readonly submit: (event: LockedDOMFormEvent) => Promise<void>;
  readonly trimmed: string;
}

interface GroupingNameFieldProperties {
  readonly name: string;
  readonly setName: Setter<string>;
}

interface GroupingFormActionsProperties {
  readonly busy: boolean;
  readonly onClose?: () => void;
  readonly trimmed: string;
}

const groupingSubmitErrorMessageSolid =
    function groupingSubmitErrorMessageSolid(
      submitErrorSolid: unknown,
    ): string {
      if (Error.isError(submitErrorSolid)) {
        return submitErrorSolid.message || "Could not add the grouping.";
      }
      return "Could not add the grouping.";
    },
  submitGroupingNameSolid = async function submitGroupingNameSolid(
    optionsSolid: GroupingSubmitOptions,
    trimmedSolid: string,
    stateSolid: GroupingSubmitState,
  ): Promise<void> {
    stateSolid.setBusy(true);
    stateSolid.setError("");
    let didSucceedSolid = false;
    try {
      await optionsSolid.onAdd(trimmedSolid);
      didSucceedSolid = true;
    } catch (error) {
      stateSolid.setError(groupingSubmitErrorMessageSolid(error));
      stateSolid.setBusy(false);
    }
    if (didSucceedSolid) {
      optionsSolid.onClose?.();
    }
  },
  createGroupingSubmitHandlerSolid = function createGroupingSubmitHandlerSolid(
    optionsSolid: GroupingSubmitOptions,
    valuesSolid: GroupingSubmitValues,
  ): (eventSolid: LockedDOMFormEvent) => Promise<void> {
    return async function handleGroupingSubmitSolid(eventSolid): Promise<void> {
      eventSolid.preventDefault();
      if (valuesSolid.trimmed.length === 0 || valuesSolid.busy) {
        return;
      }
      await submitGroupingNameSolid(
        optionsSolid,
        valuesSolid.trimmed,
        valuesSolid,
      );
    };
  },
  createGroupingNameFormSolid = function createGroupingNameFormSolid(
    optionsSolid: GroupingNameFormProperties,
  ): GroupingFormState {
    const [name, setName] = createSignal(""),
      [busy, setBusy] = createSignal(false),
      [error, setError] = createSignal(""),
      trimmed = (): string => name().trim(),
      valuesSolid: GroupingSubmitValues = {
        get busy(): boolean {
          return busy();
        },
        setBusy,
        setError,
        get trimmed(): string {
          return trimmed();
        },
      },
      submit = createGroupingSubmitHandlerSolid(optionsSolid, valuesSolid);
    return {
      get busy(): boolean {
        return busy();
      },
      get error(): string {
        return error();
      },
      get name(): string {
        return name();
      },
      setName,
      get submit(): GroupingFormState["submit"] {
        return submit;
      },
      get trimmed(): string {
        return trimmed();
      },
    };
  },
  GroupingNameField = function GroupingNameField(
    properties: GroupingNameFieldProperties,
  ): JSX.Element {
    return (
      <label class="field-block">
        <span>Grouping name</span>
        <input
          aria-label="Grouping name"
          autofocus
          onInput={(event): void => {
            properties.setName(event.currentTarget.value);
          }}
          value={properties.name}
        />
        <small class="field-help">For example, Kingdom.</small>
      </label>
    );
  },
  GroupingFormError = function GroupingFormError(properties: {
    readonly error: string;
  }): JSX.Element {
    return (
      <Show when={properties.error.length > 0}>
        <p class="showcase-error" role="alert">
          {properties.error}
        </p>
      </Show>
    );
  },
  GroupingFormActions = function GroupingFormActions(
    properties: GroupingFormActionsProperties,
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
          disabled={properties.trimmed.length === 0 || properties.busy}
          type="submit"
        >
          Add grouping
        </button>
      </div>
    );
  },
  createGroupingFormSubmitHandlerSolid =
    function createGroupingFormSubmitHandlerSolid(
      submitValueSolid: GroupingFormState["submit"],
    ): (eventSolid: LockedDOMFormEvent) => void {
      return function handleGroupingFormSubmitSolid(eventSolid): void {
        void submitValueSolid(eventSolid);
      };
    },
  GroupingNameForm = function GroupingNameForm(
    properties: GroupingNameFormProperties,
  ): JSX.Element {
    const form = createGroupingNameFormSolid(properties);
    return (
      <form
        class="showcase-shell-form"
        onSubmit={createGroupingFormSubmitHandlerSolid(form.submit)}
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
      afterIdSolid: number | undefined,
    ): string {
      if (afterIdSolid === undefined) {
        return "at the end";
      }
      return "after the chosen item";
    },
  };

export default showcaseAddDialogFormModule;
