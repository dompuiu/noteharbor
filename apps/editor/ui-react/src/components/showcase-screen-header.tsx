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

// The Showcase title. The title becomes a field while renaming, matching the
// Collection table header: Rename in the actions menu opens it, Save/Cancel
// Close it.
const saveLabel = function saveLabel(isSavingName: boolean): string {
    if (isSavingName) {
      return "Saving…";
    }

    return "Save";
  },
  renderTitleRow = function renderTitleRow({
    actionItems,
    nameTitleButtonRef,
    showcase,
    showcaseName,
    onStartRename,
  }: TitleRowProperties): JSX.Element {
    let content = <h1>{showcaseName}</h1>;
    if (showcase) {
      content = (
        <h1 aria-label={showcaseName}>
          <button
            aria-label={`Rename showcase: ${showcaseName}`}
            className="collection-title-button"
            onClick={onStartRename}
            ref={(element: LockedHTMLButtonElement | null): void => {
              Reflect.set(nameTitleButtonRef, "current", element);
            }}
            title="Rename showcase"
            type="button"
          >
            {showcaseName}
          </button>
        </h1>
      );
    }

    return (
      <div className="collection-title-row">
        {content}
        {Boolean(showcase) && (
          <ActionsMenu items={actionItems} label="Showcase actions" />
        )}
      </div>
    );
  },
  ShowcaseScreenHeader = function ShowcaseScreenHeader({
    actionItems,
    nameDraft,
    nameError,
    nameFieldRef,
    nameTitleButtonRef,
    renamingName,
    savingName,
    showcase,
    showcaseName,
    onCancelRename,
    onDraftChange,
    onNameKeyDown,
    onStartRename,
    onSubmitName,
  }: ShowcaseScreenHeaderProperties): JSX.Element {
    let content = renderTitleRow({
      actionItems,
      nameTitleButtonRef,
      onStartRename,
      showcase,
      showcaseName,
    });
    if (renamingName) {
      content = (
        <form className="collection-rename-form" onSubmit={onSubmitName}>
          <input
            aria-label="Showcase name"
            className="showcase-name-field"
            disabled={savingName}
            onChange={(
              event: LockedReactChangeEvent<LockedHTMLInputElement>,
            ) => {
              onDraftChange(event.target.value);
            }}
            onKeyDown={onNameKeyDown}
            ref={(element: LockedHTMLInputElement | null): void => {
              Reflect.set(nameFieldRef, "current", element);
            }}
            value={nameDraft}
          />
          <button
            className="button button-primary"
            disabled={savingName}
            title="Save (Enter)"
            type="submit"
          >
            {saveLabel(savingName)}
          </button>
          <button
            className="button"
            disabled={savingName}
            onClick={onCancelRename}
            title="Cancel (Esc)"
            type="button"
          >
            Cancel
          </button>
        </form>
      );
    }

    return (
      <div className="panel-heading">
        <div className="panel-heading-copy">
          {content}
          {Boolean(nameError) && (
            <p className="error-text" role="alert">
              {nameError}
            </p>
          )}
        </div>
      </div>
    );
  };

export default ShowcaseScreenHeader;
