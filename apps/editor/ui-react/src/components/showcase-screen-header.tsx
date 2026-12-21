import type {
  FormEvent,
  KeyboardEvent as ReactKeyboardEvent,
  RefObject,
} from "react";
import type { ActionMenuItem } from "../lib/showcase-screen";
import ActionsMenu from "./actions-menu";
import type DomainTypes from "../types/domain";

interface ShowcaseScreenHeaderProperties {
  actionItems: ActionMenuItem[];
  nameDraft: string;
  nameError: string;
  nameFieldRef: RefObject<HTMLInputElement | null>;
  nameTitleButtonRef: RefObject<HTMLButtonElement | null>;
  renamingName: boolean;
  savingName: boolean;
  showcase: DomainTypes.Showcase | undefined;
  showcaseName: string;
  onCancelRename: () => void;
  onDraftChange: (value: string) => void;
  onNameKeyDown: (event: ReactKeyboardEvent<HTMLInputElement>) => void;
  onStartRename: () => void;
  onSubmitName: (event: FormEvent<HTMLFormElement>) => void;
}

interface TitleRowProperties {
  actionItems: ActionMenuItem[];
  nameTitleButtonRef: RefObject<HTMLButtonElement | null>;
  showcase: DomainTypes.Showcase | undefined;
  showcaseName: string;
  onStartRename: () => void;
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
  }: TitleRowProperties) {
    let content;
    if (showcase) {
      content = (
        <h1 aria-label={showcaseName}>
          <button
            aria-label={`Rename showcase: ${showcaseName}`}
            className="collection-title-button"
            onClick={onStartRename}
            ref={nameTitleButtonRef}
            title="Rename showcase"
            type="button"
          >
            {showcaseName}
          </button>
        </h1>
      );
    } else {
      content = <h1>{showcaseName}</h1>;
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
  }: ShowcaseScreenHeaderProperties) {
    let content;
    if (renamingName) {
      content = (
        <form className="collection-rename-form" onSubmit={onSubmitName}>
          <input
            aria-label="Showcase name"
            className="showcase-name-field"
            disabled={savingName}
            onChange={(event) => onDraftChange(event.target.value)}
            onKeyDown={onNameKeyDown}
            ref={nameFieldRef}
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
    } else {
      content = renderTitleRow({
        actionItems,
        nameTitleButtonRef,
        onStartRename,
        showcase,
        showcaseName,
      });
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
