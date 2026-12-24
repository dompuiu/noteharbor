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

const { errorText } = showcaseScreenModule,
  commitShowcaseRename = async function commitShowcaseRename(
    options: CommitShowcaseRenameOptions,
  ): Promise<void> {
    options.setSavingName(true);
    options.setNameError("");

    try {
      await options.renameShowcase(options.showcaseId, options.trimmed);
      options.setNameDraft(options.trimmed);
      options.setRenamingName(false);
      options.onDone();
    } catch (error) {
      options.setNameError(errorText(error, "Could not rename the showcase."));
    }

    options.setSavingName(false);
  },
  validateShowcaseRename = function validateShowcaseRename(
    options: ApplyShowcaseRenameOptions,
  ): RenameTarget | undefined {
    if (!options.showcase || options.savingName) {
      return undefined;
    }
    const trimmed = options.nameDraft.trim();
    if (!trimmed) {
      options.setNameError("A showcase name is required.");
      return undefined;
    }
    if (trimmed === options.showcase.name) {
      options.cancelRename();
      return undefined;
    }
    return { showcaseId: options.showcase.id, trimmed };
  },
  buildCommitOptions = function buildCommitOptions(
    options: ApplyShowcaseRenameOptions,
    target: RenameTarget,
  ): CommitShowcaseRenameOptions {
    return {
      onDone: options.onDone,
      renameShowcase: options.renameShowcase,
      setNameDraft: options.setNameDraft,
      setNameError: options.setNameError,
      setRenamingName: options.setRenamingName,
      setSavingName: options.setSavingName,
      showcaseId: target.showcaseId,
      trimmed: target.trimmed,
    };
  },
  applyShowcaseRename = async function applyShowcaseRename(
    options: ApplyShowcaseRenameOptions,
  ): Promise<void> {
    const target = validateShowcaseRename(options);
    if (!target) {
      return;
    }
    await commitShowcaseRename(buildCommitOptions(options, target));
  },
  showcaseRenameActionsModule = {
    applyShowcaseRename,
  };

export default showcaseRenameActionsModule;
