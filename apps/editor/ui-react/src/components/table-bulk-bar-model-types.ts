import type { ComponentProps } from "react";
import type tableBulkBarMoveModule from "./table-bulk-bar-move";

interface TableBulkBarProperties {
  readonly barRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly canMove?: boolean;
  readonly canMoveSelectionDown?: boolean;
  readonly canMoveSelectionUp?: boolean;
  readonly canReorder?: boolean;
  readonly onClear: () => void;
  readonly onDelete: (onWorkStarted: () => void) => void | Promise<void>;
  readonly onLeaveBackward: () => void;
  readonly onLeaveForward: () => void;
  readonly onMove: () => void;
  readonly onMoveSelectionDown: () => void;
  readonly onMoveSelectionUp: () => void;
  readonly onOwnership: () => void;
  readonly onTags: () => void;
  readonly ownershipButtonRef: LockedReference<LockedHTMLButtonElement>;
  readonly ownershipOpen?: boolean;
  readonly ownershipSaving?: boolean;
  readonly selectedCount: number;
  readonly selectionContiguous?: boolean;
  readonly saving?: boolean;
  readonly tagsButtonRef: LockedReference<LockedHTMLButtonElement>;
  readonly tagsOpen?: boolean;
  readonly tagsSaving?: boolean;
}

interface BulkBarDeleteState {
  readonly busy: boolean;
  readonly handleDelete: () => Promise<void>;
  readonly working: boolean;
}

interface BulkBarMoveModel {
  readonly moveDownDisabled: boolean;
  readonly moveDownReason: string | undefined;
  readonly moveDownReasonId: string;
  readonly moveUpDisabled: boolean;
  readonly moveUpReason: string | undefined;
  readonly moveUpReasonId: string;
  readonly selectedNoun: string;
}

interface BulkBarCallbacks {
  readonly barReferenceCallback: (element: LockedHTMLDivElement | null) => void;
  readonly ownershipButtonReferenceCallback: (
    element: LockedHTMLButtonElement | null,
  ) => void;
  readonly tagsButtonReferenceCallback: (
    element: LockedHTMLButtonElement | null,
  ) => void;
}

interface TableBulkBarModel {
  readonly callbacks: BulkBarCallbacks;
  readonly deleteState: BulkBarDeleteState;
  readonly handleKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
  ) => void;
  readonly moveModel: BulkBarMoveModel;
  readonly properties: TableBulkBarProperties;
}

type MoveControlsProperties = ComponentProps<
  typeof tableBulkBarMoveModule.BulkBarMoveControls
>;

export default interface TableBulkBarModelTypes {
  readonly TableBulkBarProperties: TableBulkBarProperties;
  readonly BulkBarDeleteState: BulkBarDeleteState;
  readonly BulkBarMoveModel: BulkBarMoveModel;
  readonly BulkBarCallbacks: BulkBarCallbacks;
  readonly TableBulkBarModel: TableBulkBarModel;
  readonly MoveControlsProperties: MoveControlsProperties;
}
