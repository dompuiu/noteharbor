/* oxlint-disable eslint/sort-imports -- The use-showcase-actions types suite mirrors the React scenarios and shares their fixtures and assertions. */
import type { AddTarget, NameDialogState } from "../../src/lib/showcase-screen";
import type { Setter } from "solid-js";
import type DomainTypes from "../../src/types/domain";
import type { Location } from "@solidjs/router";
import type { Mock } from "vitest";

interface ShowcaseSetupOverrides {
  readonly confirm?: () => Promise<boolean>;
  readonly dialogs?: Readonly<Record<string, unknown>>;
  readonly displayNode?: DomainTypes.ShowcaseNode;
  readonly nodes?: readonly DomainTypes.ShowcaseNode[];
  readonly urlDrillIds?: readonly number[];
}

interface ShowcaseActionsController {
  readonly handleAddCategory: (name: string) => Promise<void>;
  readonly handleAddGrouping: (name: string) => Promise<void>;
  readonly handleAddNotes: (
    noteIds: readonly number[],
    allNotes: readonly DomainTypes.Note[],
  ) => Promise<void>;
  readonly handleAddShells: (
    entries: readonly DomainTypes.CatalogEntry[],
  ) => Promise<void>;
  readonly handleClearCover: (
    groupingNode: DomainTypes.ShowcaseNode,
  ) => Promise<void>;
  readonly handleDuplicateNode: (
    targetShowcaseId: number,
    parentId?: number,
  ) => Promise<void>;
  readonly handleEditShell: (
    entries: readonly DomainTypes.CatalogEntry[],
  ) => Promise<void>;
  readonly handleMoveCategory: (
    node: DomainTypes.ShowcaseNode,
    direction: number,
  ) => Promise<void>;
  readonly handleMoveNode: (
    sourceId: number,
    parentId: number | undefined,
    position: number,
  ) => Promise<boolean>;
  readonly handleMoveOut: (node: DomainTypes.ShowcaseNode) => void;
  readonly handleOwnershipToggle: (
    note: DomainTypes.Note | undefined,
    isOwned: boolean,
    nodeId?: number,
  ) => void;
  readonly handleRemove: (node?: DomainTypes.ShowcaseNode) => Promise<void>;
  readonly handleReorder: (
    parentId: number | undefined,
    orderedIds: readonly number[],
  ) => Promise<void>;
  readonly handleReplaceNode: (noteIds: readonly number[]) => Promise<void>;
  readonly handleSetCover: (
    noteNode: DomainTypes.ShowcaseNode,
  ) => Promise<void>;
  readonly handleSiblingReplace: (sibling: DomainTypes.Note) => Promise<void>;
  readonly submitNameDialog: (trimmed: string) => Promise<void>;
}

interface ShowcaseActionResult {
  readonly current: {
    readonly actions: ShowcaseActionsController;
    readonly location: { readonly search: string };
  };
}

interface ShowcaseTreeHarness {
  readonly refreshCategoryPool: () => Promise<void>;
  readonly replaceServerNode: (updated: DomainTypes.ShowcaseNode) => void;
  readonly reportActionError: (error: unknown, fallback: string) => void;
  readonly setActionError: (message: string) => void;
  readonly setAnnouncement: (message: string) => void;
  readonly setNodes: (updater: unknown) => void;
}

interface ShowcaseTreeState {
  readonly categories: DomainTypes.Category[];
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly nodesRef: { current: readonly DomainTypes.ShowcaseNode[] };
  readonly placeCreated: Mock<() => Promise<void>>;
  readonly refreshCategoryPool: Mock<() => Promise<void>>;
  readonly replaceServerNode: Mock;
  readonly reportActionError: Mock;
  readonly setActionError: Mock;
  readonly setAnnouncement: Mock;
  readonly setNodes: Mock;
}

interface ToastCallRecorder {
  readonly mock: {
    readonly calls: readonly (readonly unknown[])[];
  };
}

interface UndoAction {
  readonly onClick: () => void;
}

interface ShowcaseActionsDialogs {
  readonly addTarget: AddTarget | undefined;
  readonly duplicateSourceId: number | undefined;
  readonly editShellId: number | undefined;
  readonly nameDialog: NameDialogState | undefined;
  readonly replaceNodeId: number | undefined;
  readonly setReplaceNodeId: Setter<number | undefined>;
  readonly setSiblingTrayNodeId: Setter<number | undefined>;
  readonly siblingTrayNodeId: number | undefined;
}

interface ShowcaseHarnessResult {
  readonly confirm: Mock<() => Promise<boolean>>;
  readonly dialogs: ShowcaseActionsDialogs;
  readonly displayNodeValue: DomainTypes.ShowcaseNode | undefined;
  readonly refreshShowcases: Mock<() => Promise<void>>;
  readonly section: HTMLElement;
  readonly toastShow: Mock;
  readonly tree: ShowcaseTreeState;
}

interface ShowcaseTestHarness {
  readonly confirm: Mock<() => Promise<boolean>>;
  readonly dialogs: ShowcaseActionsDialogs;
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly refreshShowcases: Mock<() => Promise<void>>;
  readonly result: {
    readonly current: {
      readonly actions: ShowcaseActionsController;
      readonly location: Location;
    };
  };
  readonly toastShow: Mock;
  readonly tree: ShowcaseTreeState;
  readonly unmount: () => void;
}

export default interface ShowcaseActionTypes {
  readonly ShowcaseActionResult: ShowcaseActionResult;
  readonly ShowcaseActionsController: ShowcaseActionsController;
  readonly ShowcaseActionsDialogs: ShowcaseActionsDialogs;
  readonly ShowcaseHarnessResult: ShowcaseHarnessResult;
  readonly ShowcaseSetupOverrides: ShowcaseSetupOverrides;
  readonly ShowcaseTestHarness: ShowcaseTestHarness;
  readonly ShowcaseTreeHarness: ShowcaseTreeHarness;
  readonly ShowcaseTreeState: ShowcaseTreeState;
  readonly ToastCallRecorder: ToastCallRecorder;
  readonly UndoAction: UndoAction;
}
