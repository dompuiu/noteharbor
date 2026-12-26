"use no memo";

import type { JSX, ReactNode } from "react";
import type { NamedRecord } from "../lib/named-records";

interface RecordContentProperties {
  readonly draftName: string;
  readonly isBusy: boolean;
  readonly isEditing: boolean;
  readonly onDraftNameChange: (name: string) => void;
  readonly onEditKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
  readonly record: NamedRecord;
}

interface RecordActionProperties {
  readonly isBusy: boolean;
  readonly isEditing: boolean;
  readonly onBeginEdit: () => void;
  readonly onCancelEdit: () => void;
  readonly onCommitEdit: () => void;
  readonly onDelete: () => void;
  readonly record: NamedRecord;
}

interface RecordActionButtonProperties {
  readonly buttonClassName: string;
  readonly disabled: boolean;
  readonly label: string;
  readonly onClick: () => void;
}

interface RecordIconButtonProperties extends RecordActionButtonProperties {
  readonly ariaLabel: string;
  readonly icon: LockedReactNode;
  readonly shortcut: string;
}

interface DragHandleButtonProperties {
  readonly onDragEnd: () => void;
  readonly onDragStart: (
    event: LockedReactDragEvent<LockedHTMLButtonElement>,
  ) => void;
  readonly recordName: string;
}

const modifierClass = function modifierClass(
    isActive: boolean,
    modifier: string,
  ): string {
    if (isActive) {
      return ` ${modifier}`;
    }
    return "";
  },
  recordNameContent = function recordNameContent(
    properties: RecordContentProperties,
  ): ReactNode {
    if (!properties.isEditing) {
      return properties.record.name;
    }
    return (
      <input
        aria-label={`Rename ${properties.record.name}`}
        className="named-records-name-input"
        disabled={properties.isBusy}
        onKeyDown={properties.onEditKeyDown}
        onChange={(event: LockedReactChangeEvent<LockedHTMLInputElement>) => {
          properties.onDraftNameChange(event.target.value);
        }}
        value={properties.draftName}
      />
    );
  },
  recordStarLabel = function recordStarLabel(record: NamedRecord): string {
    if (record.isDefault) {
      return `${record.name} is the default`;
    }
    return `Mark ${record.name} as default`;
  },
  recordStarContent = function recordStarContent(
    record: NamedRecord,
  ): ReactNode {
    if (record.isDefault) {
      return "★";
    }
    return "☆";
  },
  RenameRecordIcon = function RenameRecordIcon(): JSX.Element {
    return (
      <svg aria-hidden="true" height="16" viewBox="0 0 24 24" width="16">
        <path
          d="M4 20h4l10-10-4-4L4 16v4z"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
        <path d="M12 6l4 4" fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>
    );
  },
  DeleteRecordIcon = function DeleteRecordIcon(): JSX.Element {
    return (
      <svg aria-hidden="true" height="16" viewBox="0 0 24 24" width="16">
        <path d="M5 7h14" fill="none" stroke="currentColor" strokeWidth="2" />
        <path
          d="M9 7V5h6v2"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
        <path
          d="M8 7l1 12h6l1-12"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
      </svg>
    );
  },
  RecordActionButton = function RecordActionButton(
    properties: RecordActionButtonProperties,
  ): JSX.Element {
    return (
      <button
        className={properties.buttonClassName}
        disabled={properties.disabled}
        onClick={properties.onClick}
        type="button"
      >
        {properties.label}
      </button>
    );
  },
  RecordIconButton = function RecordIconButton(
    properties: RecordIconButtonProperties,
  ): JSX.Element {
    return (
      <button
        aria-label={properties.ariaLabel}
        className="icon-link"
        data-shortcut={properties.shortcut}
        disabled={properties.disabled}
        onClick={properties.onClick}
        type="button"
      >
        {properties.icon}
      </button>
    );
  },
  RecordEditActions = function RecordEditActions(
    properties: RecordActionProperties,
  ): JSX.Element {
    return (
      <div className="inline-actions">
        <RecordActionButton
          buttonClassName="button button-primary"
          disabled={properties.isBusy}
          label="Save"
          onClick={properties.onCommitEdit}
        />
        <RecordActionButton
          buttonClassName="button"
          disabled={properties.isBusy}
          label="Cancel"
          onClick={properties.onCancelEdit}
        />
      </div>
    );
  },
  RenameRecordAction = function RenameRecordAction(
    properties: RecordActionProperties,
  ): JSX.Element {
    const icon = <RenameRecordIcon />;
    return (
      <RecordIconButton
        ariaLabel={`Rename ${properties.record.name}`}
        buttonClassName="icon-link"
        disabled={properties.isBusy}
        icon={icon}
        label="Rename"
        onClick={properties.onBeginEdit}
        shortcut="e"
      />
    );
  },
  DeleteRecordAction = function DeleteRecordAction(
    properties: RecordActionProperties,
  ): JSX.Element {
    const icon = <DeleteRecordIcon />;
    return (
      <RecordIconButton
        ariaLabel={`Delete ${properties.record.name}`}
        buttonClassName="icon-link"
        disabled={properties.isBusy}
        icon={icon}
        label="Delete"
        onClick={properties.onDelete}
        shortcut="d"
      />
    );
  },
  RecordDisplayActions = function RecordDisplayActions(
    properties: RecordActionProperties,
  ): JSX.Element {
    return (
      <div className="inline-actions">
        <RenameRecordAction {...properties} />
        <DeleteRecordAction {...properties} />
      </div>
    );
  },
  recordActionContent = function recordActionContent(
    properties: RecordActionProperties,
  ): ReactNode {
    if (properties.isEditing) {
      return <RecordEditActions {...properties} />;
    }
    return <RecordDisplayActions {...properties} />;
  },
  DragHandleDots = function DragHandleDots(): JSX.Element {
    return (
      <span aria-hidden="true" className="drag-handle-dots">
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
      </span>
    );
  },
  stopDragHandleClick = function stopDragHandleClick(
    event: LockedReactMouseEvent<LockedHTMLButtonElement>,
  ): void {
    event.stopPropagation();
  },
  DragHandleButton = function DragHandleButton(
    properties: DragHandleButtonProperties,
  ): JSX.Element {
    return (
      <button
        aria-label={`Reorder ${properties.recordName}`}
        className="drag-handle"
        draggable
        tabIndex={-1}
        onClick={stopDragHandleClick}
        onDragEnd={properties.onDragEnd}
        onDragStart={properties.onDragStart}
        type="button"
      >
        <DragHandleDots />
      </button>
    );
  },
  namedRecordRowPartsModule = {
    DragHandleButton,
    modifierClass,
    recordActionContent,
    recordNameContent,
    recordStarContent,
    recordStarLabel,
  };

export default namedRecordRowPartsModule;
