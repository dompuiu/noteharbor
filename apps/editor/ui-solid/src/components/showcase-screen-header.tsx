/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports, typescript/prefer-readonly-parameter-types -- Showcase header keeps the title, rename form, actions menu, and name error together. */
import { Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import type { ActionMenuItem } from "../lib/showcase-screen";
import type DomainTypes from "../types/domain";
import ActionsMenu from "./actions-menu";

interface ShowcaseScreenHeaderProperties {
  readonly actionItems: readonly ActionMenuItem[];
  readonly nameDraft: string;
  readonly nameError: string;
  readonly nameFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly nameTitleButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly renamingName: boolean;
  readonly savingName: boolean;
  readonly showcase: DomainTypes.Showcase | undefined;
  readonly showcaseName: string;
  readonly onCancelRename: () => void;
  readonly onDraftChange: (value: string) => void;
  readonly onNameKeyDown: (
    event: LockedDOMKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
  readonly onStartRename: () => void;
  readonly onSubmitName: (event: LockedDOMFormEvent) => void;
}

interface RenameTitleButtonProperties {
  readonly nameTitleButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly showcaseName: string;
  readonly onStartRename: () => void;
}

interface RenameCancelButtonProperties {
  readonly isSavingName: boolean;
  readonly onCancelRename: () => void;
}

interface RenameSaveButtonProperties {
  readonly isSavingName: boolean;
}

// The Showcase title. The title becomes a field while renaming, matching the
// Collection table header: Rename in the actions menu opens it, Save/Cancel
// Close it.
const saveLabelSolid = function saveLabelSolid(isSavingName: boolean): string {
    if (isSavingName) {
      return "Saving…";
    }
    return "Save";
  },
  RenameTitleButtonSolid = function RenameTitleButtonSolid(
    properties: RenameTitleButtonProperties,
  ): JSX.Element {
    return (
      <button
        aria-label={`Rename showcase: ${properties.showcaseName}`}
        class="collection-title-button"
        onClick={(): void => {
          properties.onStartRename();
        }}
        ref={(element: LockedHTMLButtonElement | null): void => {
          Reflect.set(properties.nameTitleButtonRef, "current", element);
        }}
        title="Rename showcase"
        type="button"
      >
        {properties.showcaseName}
      </button>
    );
  },
  TitleHeadingSolid = function TitleHeadingSolid(
    properties: ShowcaseScreenHeaderProperties,
  ): JSX.Element {
    return (
      <Show
        fallback={<h1>{properties.showcaseName}</h1>}
        when={properties.showcase !== undefined}
      >
        <h1 aria-label={properties.showcaseName}>
          <RenameTitleButtonSolid
            nameTitleButtonRef={properties.nameTitleButtonRef}
            onStartRename={properties.onStartRename}
            showcaseName={properties.showcaseName}
          />
        </h1>
      </Show>
    );
  },
  ShowcaseActionsMenuSolid = function ShowcaseActionsMenuSolid(
    properties: ShowcaseScreenHeaderProperties,
  ): JSX.Element {
    return (
      <ActionsMenu items={properties.actionItems} label="Showcase actions" />
    );
  },
  TitleRowSolid = function TitleRowSolid(
    properties: ShowcaseScreenHeaderProperties,
  ): JSX.Element {
    return (
      <div class="collection-title-row">
        <TitleHeadingSolid {...properties} />
        <Show when={properties.showcase !== undefined}>
          <ShowcaseActionsMenuSolid {...properties} />
        </Show>
      </div>
    );
  },
  RenameFormInputSolid = function RenameFormInputSolid(
    properties: ShowcaseScreenHeaderProperties,
  ): JSX.Element {
    return (
      <input
        aria-label="Showcase name"
        class="showcase-name-field"
        disabled={properties.savingName}
        onInput={(event: LockedDOMInputElementEvent): void => {
          properties.onDraftChange(event.currentTarget.value);
        }}
        onKeyDown={(event): void => {
          properties.onNameKeyDown(event);
        }}
        ref={(element: LockedHTMLInputElement | null): void => {
          Reflect.set(properties.nameFieldRef, "current", element);
        }}
        value={properties.nameDraft}
      />
    );
  },
  RenameSaveButtonSolid = function RenameSaveButtonSolid(
    properties: RenameSaveButtonProperties,
  ): JSX.Element {
    return (
      <button
        class="button button-primary"
        disabled={properties.isSavingName}
        title="Save (Enter)"
        type="submit"
      >
        {saveLabelSolid(properties.isSavingName)}
      </button>
    );
  },
  RenameCancelButtonSolid = function RenameCancelButtonSolid(
    properties: RenameCancelButtonProperties,
  ): JSX.Element {
    return (
      <button
        class="button"
        disabled={properties.isSavingName}
        onClick={(): void => {
          properties.onCancelRename();
        }}
        title="Cancel (Esc)"
        type="button"
      >
        Cancel
      </button>
    );
  },
  RenameFormSolid = function RenameFormSolid(
    properties: ShowcaseScreenHeaderProperties,
  ): JSX.Element {
    return (
      <form
        class="collection-rename-form"
        onSubmit={(event): void => {
          properties.onSubmitName(event);
        }}
      >
        <RenameFormInputSolid {...properties} />
        <RenameSaveButtonSolid isSavingName={properties.savingName} />
        <RenameCancelButtonSolid
          isSavingName={properties.savingName}
          onCancelRename={properties.onCancelRename}
        />
      </form>
    );
  },
  HeaderNameErrorSolid = function HeaderNameErrorSolid(properties: {
    readonly nameError: string;
  }): JSX.Element {
    return (
      <Show when={properties.nameError !== ""}>
        <p class="error-text" role="alert">
          {properties.nameError}
        </p>
      </Show>
    );
  },
  ShowcaseScreenHeader = function ShowcaseScreenHeader(
    properties: ShowcaseScreenHeaderProperties,
  ): JSX.Element {
    return (
      <div class="panel-heading">
        <div class="panel-heading-copy">
          <Show
            fallback={<TitleRowSolid {...properties} />}
            when={properties.renamingName}
          >
            <RenameFormSolid {...properties} />
          </Show>
          <HeaderNameErrorSolid nameError={properties.nameError} />
        </div>
      </div>
    );
  };

export default ShowcaseScreenHeader;
