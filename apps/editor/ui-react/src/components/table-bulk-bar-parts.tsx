import type { ComponentProps, JSX } from "react";
import type TableBulkBarModelTypes from "./table-bulk-bar-model-types";
import tableBulkBarHelpersModule from "./table-bulk-bar-helpers";
import tableBulkBarMoveModule from "./table-bulk-bar-move";

type TableBulkBarModel = TableBulkBarModelTypes["TableBulkBarModel"];
type MoveControlsProperties = TableBulkBarModelTypes["MoveControlsProperties"];

interface ModelProperties {
  readonly model: TableBulkBarModel;
}

interface TableBulkBarFrameProperties extends ModelProperties {
  readonly children: LockedReactNode;
}

type PanelButtonAttributes = Pick<
  ComponentProps<"button">,
  "aria-controls" | "aria-expanded" | "aria-haspopup" | "disabled"
>;

const { deleteButtonLabel, openPanelId } = tableBulkBarHelpersModule,
  { BulkBarMoveControls } = tableBulkBarMoveModule,
  BulkBarClearIcon = function BulkBarClearIcon(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        focusable="false"
        height="13"
        viewBox="0 0 24 24"
        width="13"
      >
        <path
          d="M6 6l12 12M18 6L6 18"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
        />
      </svg>
    );
  },
  bulkMoveControlsProperties = function bulkMoveControlsProperties(
    model: TableBulkBarModel,
  ): MoveControlsProperties {
    return {
      moveDownDisabled: model.moveModel.moveDownDisabled,
      moveDownReason: model.moveModel.moveDownReason,
      moveDownReasonId: model.moveModel.moveDownReasonId,
      moveUpDisabled: model.moveModel.moveUpDisabled,
      moveUpReason: model.moveModel.moveUpReason,
      moveUpReasonId: model.moveModel.moveUpReasonId,
      onMoveSelectionDown: model.properties.onMoveSelectionDown,
      onMoveSelectionUp: model.properties.onMoveSelectionUp,
      selectedNoun: model.moveModel.selectedNoun,
    };
  },
  BulkBarMoveSection = function BulkBarMoveSection({
    model,
  }: ModelProperties): JSX.Element | undefined {
    if (model.properties.canReorder !== true) {
      return undefined;
    }
    return <BulkBarMoveControls {...bulkMoveControlsProperties(model)} />;
  },
  BulkBarMoveToButton = function BulkBarMoveToButton({
    model,
  }: ModelProperties): JSX.Element | undefined {
    if (model.properties.canMove !== true) {
      return undefined;
    }
    return (
      <button
        disabled={model.deleteState.busy}
        onClick={model.properties.onMove}
        type="button"
      >
        Move to…
      </button>
    );
  },
  panelButtonAttributes = function panelButtonAttributes(
    model: TableBulkBarModel,
    panelId: string,
    isOpen: boolean | undefined,
  ): PanelButtonAttributes {
    return {
      "aria-controls": openPanelId(isOpen ?? false, panelId),
      "aria-expanded": isOpen ?? false,
      "aria-haspopup": "dialog",
      disabled:
        model.deleteState.busy || (model.properties.tagsSaving ?? false),
    };
  },
  BulkBarTagButton = function BulkBarTagButton({
    model,
  }: ModelProperties): JSX.Element {
    const attributes = panelButtonAttributes(
      model,
      "bulk-tag-panel",
      model.properties.tagsOpen,
    );
    return (
      <button
        {...attributes}
        className="table-bulk-bar-tags"
        onClick={model.properties.onTags}
        ref={model.callbacks.tagsButtonReferenceCallback}
        type="button"
      >
        Tags…
      </button>
    );
  },
  BulkBarOwnershipButton = function BulkBarOwnershipButton({
    model,
  }: ModelProperties): JSX.Element {
    const attributes = panelButtonAttributes(
      model,
      "bulk-ownership-panel",
      model.properties.ownershipOpen,
    );
    return (
      <button
        {...attributes}
        className="table-bulk-bar-ownership"
        onClick={model.properties.onOwnership}
        ref={model.callbacks.ownershipButtonReferenceCallback}
        type="button"
      >
        Ownership…
      </button>
    );
  },
  BulkBarDeleteButton = function BulkBarDeleteButton({
    model,
  }: ModelProperties): JSX.Element {
    return (
      <button
        className="table-bulk-bar-delete"
        disabled={model.deleteState.busy}
        onClick={() => {
          void model.deleteState.handleDelete();
        }}
        type="button"
      >
        {deleteButtonLabel(model.deleteState.working)}
      </button>
    );
  },
  BulkBarClearButton = function BulkBarClearButton({
    model,
  }: ModelProperties): JSX.Element {
    return (
      <button
        aria-label="Clear selection"
        className="table-bulk-bar-clear"
        onClick={model.properties.onClear}
        title="Clear selection"
        type="button"
      >
        <BulkBarClearIcon />
      </button>
    );
  },
  BulkBarContents = function BulkBarContents({
    model,
  }: ModelProperties): JSX.Element {
    return (
      <>
        <span className="table-bulk-bar-count">
          {model.properties.selectedCount} selected
        </span>
        <span aria-hidden="true" className="table-bulk-bar-separator" />
        <BulkBarMoveSection model={model} />
        <BulkBarMoveToButton model={model} />
        <BulkBarTagButton model={model} />
        <BulkBarOwnershipButton model={model} />
        <BulkBarDeleteButton model={model} />
        <BulkBarClearButton model={model} />
      </>
    );
  },
  TableBulkBarFrame = function TableBulkBarFrame({
    children,
    model,
  }: TableBulkBarFrameProperties): JSX.Element {
    return (
      <div
        aria-busy={model.deleteState.busy || undefined}
        aria-label="Selection actions"
        className="table-bulk-bar"
        onKeyDown={model.handleKeyDown}
        ref={model.callbacks.barReferenceCallback}
        role="region"
      >
        {children}
      </div>
    );
  },
  tableBulkBarPartsModule = {
    BulkBarContents,
    TableBulkBarFrame,
  };

export default tableBulkBarPartsModule;
