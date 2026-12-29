/* oxlint-disable eslint/capitalized-comments, unicorn-js/no-adjacent-block-comments -- The showcase-screen-dialogs-types module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
/* jscpd:ignore-start */
import type { AddTarget, NameDialogState } from "../lib/showcase-screen";
import type DomainTypes from "../types/domain";

interface ShowcaseScreenDialogsProperties {
  readonly addTarget: AddTarget | undefined;
  readonly collections?: readonly DomainTypes.Collection[];
  readonly duplicateSourceNode: DomainTypes.ShowcaseNode | undefined;
  readonly editShellNode: DomainTypes.ShowcaseNode | undefined;
  readonly moveTargetNode: DomainTypes.ShowcaseNode | undefined;
  readonly nameDialog: NameDialogState | undefined;
  readonly nameDialogSuggestions: readonly DomainTypes.Category[];
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly otherShowcases: readonly DomainTypes.Showcase[];
  readonly replaceNode: DomainTypes.ShowcaseNode | undefined;
  readonly onAddGrouping: (name: string) => Promise<void> | void;
  readonly onAddNotes: (
    noteIds: readonly number[],
    notes: readonly DomainTypes.Note[],
  ) => Promise<void> | void;
  readonly onAddShells: (
    entries: readonly DomainTypes.CatalogEntry[],
  ) => Promise<void> | void;
  readonly onCloseAdd: () => void;
  readonly onCloseDuplicate: () => void;
  readonly onCloseEditShell: () => void;
  readonly onCloseMove: () => void;
  readonly onCloseName: () => void;
  readonly onCloseReplace: () => void;
  readonly onDuplicate: (
    showcaseId: number,
    parentId?: number,
  ) => Promise<void> | void;
  readonly onEditShell: (
    entries: readonly DomainTypes.CatalogEntry[],
  ) => Promise<void> | void;
  readonly onMove: (
    sourceId: number,
    parentId: number | undefined,
    position: number,
  ) => Promise<boolean> | boolean;
  readonly onReplaceNode: (noteIds: readonly number[]) => Promise<void> | void;
  readonly onSubmitName: (name: string) => Promise<void> | void;
}

export default interface ShowcaseScreenDialogsTypes {
  readonly ShowcaseScreenDialogsProperties: ShowcaseScreenDialogsProperties;
}
/* jscpd:ignore-end */
