"use no memo";

import type { ActionMenuItem } from "../lib/showcase-screen";
import ActionsMenu from "./actions-menu";
import type DomainTypes from "../types/domain";
import type { JSX } from "react";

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
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
  readonly onStartRename: () => void;
  readonly onSubmitName: (
    event: LockedReactFormEvent<LockedHTMLFormElement>,
  ) => void;
}

interface TitleRowProperties {
  readonly actionItems: readonly ActionMenuItem[];
  readonly nameTitleButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly showcase: DomainTypes.Showcase | undefined;
  readonly showcaseName: string;
  readonly onStartRename: () => void;
}

interface RenameTitleButtonProperties {
  readonly nameTitleButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly showcaseName: string;
  readonly onStartRename: () => void;
}

interface ShowcaseActionsMenuProperties {
  readonly actionItems: readonly ActionMenuItem[];
}

interface RenameCancelButtonProperties {
  readonly isSavingName: boolean;
  readonly onCancelRename: () => void;
}

interface RenameSaveButtonProperties {
  readonly isSavingName: boolean;
}

interface HeaderNameErrorProperties {
  readonly nameError: string;
}

// The Showcase title. The title becomes a field while renaming, matching the
// Collection table header: Rename in the actions menu opens it, Save/Cancel
// Close it.
const saveLabel = function saveLabel(isSavingName: boolean): string {
    if (isSavingName) {
      return "Saving…";
    }

    return "Save";
  },
  createTitleButtonReferenceSetter = function createTitleButtonReferenceSetter(
    reference: LockedReferenceObject<LockedHTMLButtonElement | null>,
  ): (element: LockedHTMLButtonElement | null) => void {
    return (element): void => {
      Reflect.set(reference, "current", element);
    };
  },
  createInputReferenceSetter = function createInputReferenceSetter(
    reference: LockedReferenceObject<LockedHTMLInputElement | null>,
  ): (element: LockedHTMLInputElement | null) => void {
    return (element): void => {
      Reflect.set(reference, "current", element);
    };
  },
  createNameDraftChange = function createNameDraftChange(
    onDraftChange: (value: string) => void,
  ): (event: LockedReactChangeEvent<LockedHTMLInputElement>) => void {
    return (event): void => {
      onDraftChange(event.target.value);
    };
  },
  RenameTitleButton = function RenameTitleButton({
    nameTitleButtonRef,
    showcaseName,
    onStartRename,
  }: RenameTitleButtonProperties): JSX.Element {
    return (
      <button
        aria-label={`Rename showcase: ${showcaseName}`}
        className="collection-title-button"
        onClick={onStartRename}
        ref={createTitleButtonReferenceSetter(nameTitleButtonRef)}
        title="Rename showcase"
        type="button"
      >
        {showcaseName}
      </button>
    );
  },
  TitleHeading = function TitleHeading(
    properties: TitleRowProperties,
  ): JSX.Element {
    if (!properties.showcase) {
      return <h1>{properties.showcaseName}</h1>;
    }
    return (
      <h1 aria-label={properties.showcaseName}>
        <RenameTitleButton
          nameTitleButtonRef={properties.nameTitleButtonRef}
          showcaseName={properties.showcaseName}
          onStartRename={properties.onStartRename}
        />
      </h1>
    );
  },
  ShowcaseActionsMenu = function ShowcaseActionsMenu({
    actionItems,
  }: ShowcaseActionsMenuProperties): JSX.Element {
    return <ActionsMenu items={actionItems} label="Showcase actions" />;
  },
  renderTitleRow = function renderTitleRow(
    properties: TitleRowProperties,
  ): JSX.Element {
    return (
      <div className="collection-title-row">
        <TitleHeading {...properties} />
        {Boolean(properties.showcase) && (
          <ShowcaseActionsMenu actionItems={properties.actionItems} />
        )}
      </div>
    );
  },
  RenameFormInput = function RenameFormInput(
    properties: ShowcaseScreenHeaderProperties,
  ): JSX.Element {
    return (
      <input
        aria-label="Showcase name"
        className="showcase-name-field"
        disabled={properties.savingName}
        onChange={createNameDraftChange(properties.onDraftChange)}
        onKeyDown={properties.onNameKeyDown}
        ref={createInputReferenceSetter(properties.nameFieldRef)}
        value={properties.nameDraft}
      />
    );
  },
  RenameSaveButton = function RenameSaveButton({
    isSavingName,
  }: RenameSaveButtonProperties): JSX.Element {
    return (
      <button
        className="button button-primary"
        disabled={isSavingName}
        title="Save (Enter)"
        type="submit"
      >
        {saveLabel(isSavingName)}
      </button>
    );
  },
  RenameCancelButton = function RenameCancelButton({
    isSavingName,
    onCancelRename,
  }: RenameCancelButtonProperties): JSX.Element {
    return (
      <button
        className="button"
        disabled={isSavingName}
        onClick={onCancelRename}
        title="Cancel (Esc)"
        type="button"
      >
        Cancel
      </button>
    );
  },
  RenameForm = function RenameForm(
    properties: ShowcaseScreenHeaderProperties,
  ): JSX.Element {
    return (
      <form
        className="collection-rename-form"
        onSubmit={properties.onSubmitName}
      >
        <RenameFormInput {...properties} />
        <RenameSaveButton isSavingName={properties.savingName} />
        <RenameCancelButton
          isSavingName={properties.savingName}
          onCancelRename={properties.onCancelRename}
        />
      </form>
    );
  },
  headerContent = function headerContent(
    properties: ShowcaseScreenHeaderProperties,
  ): JSX.Element {
    if (properties.renamingName) {
      return <RenameForm {...properties} />;
    }
    return renderTitleRow({
      actionItems: properties.actionItems,
      nameTitleButtonRef: properties.nameTitleButtonRef,
      onStartRename: properties.onStartRename,
      showcase: properties.showcase,
      showcaseName: properties.showcaseName,
    });
  },
  HeaderNameError = function HeaderNameError({
    nameError,
  }: HeaderNameErrorProperties): JSX.Element | undefined {
    if (nameError === "") {
      return undefined;
    }
    return (
      <p className="error-text" role="alert">
        {nameError}
      </p>
    );
  },
  ShowcaseScreenHeader = function ShowcaseScreenHeader(
    properties: ShowcaseScreenHeaderProperties,
  ): JSX.Element {
    return (
      <div className="panel-heading">
        <div className="panel-heading-copy">
          {headerContent(properties)}
          <HeaderNameError nameError={properties.nameError} />
        </div>
      </div>
    );
  };

export default ShowcaseScreenHeader;
