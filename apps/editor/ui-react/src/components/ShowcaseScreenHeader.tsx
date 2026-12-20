import type {
  FormEvent,
  KeyboardEvent as ReactKeyboardEvent,
  RefObject,
} from "react";
import { ActionsMenu } from "./ActionsMenu";
import type { ActionMenuItem } from "../lib/showcaseScreen";
import type { Showcase } from "../types/domain";

interface ShowcaseScreenHeaderProps {
  actionItems: ActionMenuItem[];
  nameDraft: string;
  nameError: string;
  nameFieldRef: RefObject<HTMLInputElement | null>;
  nameTitleButtonRef: RefObject<HTMLButtonElement | null>;
  renamingName: boolean;
  savingName: boolean;
  showcase: Showcase | null;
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
  return (
    <div className="panel-heading">
      <div className="panel-heading-copy">
        {renamingName ? (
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
              {savingName ? "Saving…" : "Save"}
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
        ) : (
          <div className="collection-title-row">
            {showcase ? (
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
            ) : (
              <h1>{showcaseName}</h1>
            )}
            {showcase ? (
              <ActionsMenu items={actionItems} label="Showcase actions" />
            ) : null}
          </div>
        )}
        {nameError ? (
          <p className="error-text" role="alert">
            {nameError}
          </p>
        ) : null}
      </div>
    </div>
  );
};
