/* oxlint-disable eslint/capitalized-comments, eslint/max-lines-per-function, unicorn-js/no-adjacent-block-comments -- The showcase-rename-actions module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
/* jscpd:ignore-start */
import type DomainTypes from "../types/domain";
import showcaseScreenModule from "./showcase-screen";

interface RenameSubmitOptions {
  readonly onDone: () => void;
  readonly renameShowcase: (
    showcaseId: number,
    name: string,
  ) => Promise<DomainTypes.Showcase>;
  readonly setNameDraft: (name: string) => void;
  readonly setNameError: (message: string) => void;
  readonly setRenamingName: (isRenaming: boolean) => void;
  readonly setSavingName: (isSaving: boolean) => void;
}

interface CommitShowcaseRenameOptions extends RenameSubmitOptions {
  readonly showcaseId: number;
  readonly trimmed: string;
}

interface ApplyShowcaseRenameOptions extends RenameSubmitOptions {
  readonly cancelRename: () => void;
  readonly nameDraft: string;
  readonly savingName: boolean;
  readonly showcase: DomainTypes.Showcase | undefined;
}

interface RenameTarget {
  readonly showcaseId: number;
  readonly trimmed: string;
}

const { errorText: errorTextSolid } = showcaseScreenModule,
  /* jscpd:ignore-end */
  commitShowcaseRenameSolid = async function commitShowcaseRenameSolid(
    optionsSolid: CommitShowcaseRenameOptions,
  ): Promise<void> {
    optionsSolid.setSavingName(true);
    optionsSolid.setNameError("");

    try {
      await optionsSolid.renameShowcase(
        optionsSolid.showcaseId,
        optionsSolid.trimmed,
      );
      optionsSolid.setNameDraft(optionsSolid.trimmed);
      optionsSolid.setRenamingName(false);
      optionsSolid.onDone();
    } catch (error) {
      optionsSolid.setNameError(
        errorTextSolid(error, "Could not rename the showcase."),
      );
    }

    optionsSolid.setSavingName(false);
  },
  validateShowcaseRenameSolid = function validateShowcaseRenameSolid(
    optionsSolid: ApplyShowcaseRenameOptions,
  ): RenameTarget | undefined {
    if (!optionsSolid.showcase || optionsSolid.savingName) {
      return undefined;
    }
    const trimmedSolid = optionsSolid.nameDraft.trim();
    if (!trimmedSolid) {
      optionsSolid.setNameError("A showcase name is required.");
      return undefined;
    }
    if (trimmedSolid === optionsSolid.showcase.name) {
      optionsSolid.cancelRename();
      return undefined;
    }
    return { showcaseId: optionsSolid.showcase.id, trimmed: trimmedSolid };
  },
  buildCommitOptionsSolid = function buildCommitOptionsSolid(
    optionsSolid: ApplyShowcaseRenameOptions,
    targetSolid: RenameTarget,
  ): CommitShowcaseRenameOptions {
    return {
      onDone: optionsSolid.onDone,
      renameShowcase: optionsSolid.renameShowcase,
      setNameDraft: optionsSolid.setNameDraft,
      setNameError: optionsSolid.setNameError,
      setRenamingName: optionsSolid.setRenamingName,
      setSavingName: optionsSolid.setSavingName,
      showcaseId: targetSolid.showcaseId,
      trimmed: targetSolid.trimmed,
    };
  },
  applyShowcaseRenameSolid = async function applyShowcaseRenameSolid(
    optionsSolid: ApplyShowcaseRenameOptions,
  ): Promise<void> {
    const targetSolid = validateShowcaseRenameSolid(optionsSolid);
    if (!targetSolid) {
      return;
    }
    await commitShowcaseRenameSolid(
      buildCommitOptionsSolid(optionsSolid, targetSolid),
    );
  },
  showcaseRenameActionsModuleSolid = {
    applyShowcaseRename: applyShowcaseRenameSolid,
  };

export default showcaseRenameActionsModuleSolid;
