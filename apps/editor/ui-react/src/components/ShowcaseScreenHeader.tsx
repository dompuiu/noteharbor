import type {
  FormEvent,
  KeyboardEvent as ReactKeyboardEvent,
  RefObject,
} from "react";
import type { ActionMenuItem } from "../lib/showcaseScreen";
import { ActionsMenu } from "./ActionsMenu";
import type { Showcase } from "../types/domain";

interface ShowcaseScreenHeaderProps {
  actionItems: ActionMenuItem[];
  nameDraft: string;
  nameError: string;
  nameFieldRef: RefObject<HTMLInputElement | null>;
  nameTitleButtonRef: RefObject<HTMLButtonElement | null>;
  renamingName: boolean;
  savingName: boolean;
  showcase: Showcase | undefined;
  showcaseName: string;
  onCancelRename: () => void;
  onDraftChange: (value: string) => void;
  onNameKeyDown: (event: ReactKeyboardEvent<HTMLInputElement>) => void;
  onStartRename: () => void;
  onSubmitName: (event: FormEvent<HTMLFormElement>) => void;
}

// The Showcase title. The title becomes a field while renaming, matching the
// Collection table header: Rename in the actions menu opens it, Save/Cancel
// Close it.
export const ShowcaseScreenHeader = function ShowcaseScreenHeader({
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
}: ShowcaseScreenHeaderProps) {
  let content;
  if (renamingName) {
    let content2;
    if (savingName) {
      content2 = "Saving…";
    } else {
      content2 = "Save";
    }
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
          {content2}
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
    let content3;
    if (showcase) {
      content3 = (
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
      content3 = <h1>{showcaseName}</h1>;
    }
    content = (
      <div className="collection-title-row">
        {content3}
        {Boolean(showcase) && (
          <ActionsMenu items={actionItems} label="Showcase actions" />
        )}
      </div>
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
