"use no memo";

import type { ComponentProps, JSX } from "react";
import type DomainTypes from "../../types/domain";
import { Link } from "react-router-dom";
import NoteCounter from "../note-counter";

interface PositionContextProperties {
  readonly canNavigateNext: boolean;
  readonly canNavigatePrevious: boolean;
  readonly currentNotePosition: number | undefined;
  readonly isCreateMode: boolean;
  readonly onAddBefore?: () => void;
  readonly onJumpToPosition?: (position: number) => void;
  readonly onNavigateNext?: () => void;
  readonly onNavigatePrevious?: () => void;
  readonly saving: boolean;
  readonly showCounter: boolean;
  readonly totalNotesInView: number;
}

interface CancelActionProperties {
  readonly cancelHref: string;
  readonly cancelLabel: string;
  readonly onCancel?: () => void;
}

interface PositionAddButtonProperties {
  readonly onAddBefore: () => void;
  readonly saving: boolean;
}

interface StrokePathProperties {
  readonly linecap?: "round" | undefined;
  readonly linejoin?: "round" | undefined;
  readonly pathData: string;
}

interface CopyDetailsRectProperties {
  readonly x: string;
  readonly y: string;
}

const resolveCounterTitle = function resolveCounterTitle(
    isCreateMode: boolean,
  ): string {
    if (isCreateMode) {
      return "A new note will be inserted here";
    }
    return "Current note in table view";
  },
  resolveCancelLabel = function resolveCancelLabel(
    isCreateMode: boolean,
  ): string {
    if (isCreateMode) {
      return "Add & close";
    }
    return "Save & close";
  },
  resolveSaveLabel = function resolveSaveLabel(
    isSaving: boolean,
    isCreateMode: boolean,
  ): string {
    if (isSaving) {
      if (isCreateMode) {
        return "Adding...";
      }
      return "Saving...";
    }
    if (isCreateMode) {
      return "Add";
    }
    return "Save";
  },
  createPositionJumpHandler = function createPositionJumpHandler(
    onJumpToPosition: ((position: number) => void) | undefined,
  ): (position: number | undefined) => void {
    return function handlePositionJump(position: number | undefined): void {
      if (position !== undefined) {
        onJumpToPosition?.(position);
      }
    };
  },
  buildPositionCounterProperties = function buildPositionCounterProperties(
    properties: PositionContextProperties,
  ): ComponentProps<typeof NoteCounter> {
    const { isCreateMode } = properties;
    return {
      addMode: isCreateMode,
      canGoNext: properties.canNavigateNext,
      canGoPrevious: properties.canNavigatePrevious,
      counterTitle: resolveCounterTitle(isCreateMode),
      jumpLabel: "Current note position",
      onJump: createPositionJumpHandler(properties.onJumpToPosition),
      onNext: properties.onNavigateNext,
      onPrevious: properties.onNavigatePrevious,
      position: properties.currentNotePosition,
      total: properties.totalNotesInView,
    };
  },
  CancelLinkAction = function CancelLinkAction(
    properties: CancelActionProperties,
  ): JSX.Element {
    return (
      <Link
        className="button"
        title={properties.cancelLabel}
        to={properties.cancelHref}
      >
        {properties.cancelLabel}
      </Link>
    );
  },
  CancelAction = function CancelAction(
    properties: CancelActionProperties,
  ): JSX.Element {
    if (!properties.onCancel) {
      return <CancelLinkAction {...properties} />;
    }
    return (
      <button
        className="button"
        data-shortcut="Esc"
        onClick={properties.onCancel}
        type="button"
      >
        {properties.cancelLabel}
      </button>
    );
  },
  PositionAddButton = function PositionAddButton(
    properties: PositionAddButtonProperties,
  ): JSX.Element {
    return (
      <button
        className="button"
        data-shortcut="Ctrl+A"
        disabled={properties.saving}
        onClick={properties.onAddBefore}
        type="button"
      >
        Add before
      </button>
    );
  },
  PositionContext = function PositionContext(
    properties: PositionContextProperties,
  ): JSX.Element {
    return (
      <div className="note-editor-position">
        {properties.showCounter && (
          <NoteCounter {...buildPositionCounterProperties(properties)} />
        )}
        {!properties.isCreateMode && properties.onAddBefore !== undefined && (
          <PositionAddButton
            onAddBefore={properties.onAddBefore}
            saving={properties.saving}
          />
        )}
      </div>
    );
  },
  StrokePath = function StrokePath(
    properties: StrokePathProperties,
  ): JSX.Element {
    return (
      <path
        d={properties.pathData}
        fill="none"
        stroke="currentColor"
        strokeLinecap={properties.linecap}
        strokeLinejoin={properties.linejoin}
        strokeWidth="2"
      />
    );
  },
  PasteDetailsIcon = function PasteDetailsIcon(): JSX.Element {
    return (
      <svg aria-hidden="true" height="16" viewBox="0 0 24 24" width="16">
        <StrokePath pathData="M9 5h6" linecap="round" />
        <StrokePath pathData="M9 3h6a2 2 0 012 2v1H7V5a2 2 0 012-2z" />
        <StrokePath pathData="M8 6H6a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V8a2 2 0 00-2-2h-2" />
        <StrokePath pathData="M12 10v6" linecap="round" />
        <StrokePath
          pathData="M9.5 13.5L12 16l2.5-2.5"
          linecap="round"
          linejoin="round"
        />
      </svg>
    );
  },
  CopyDetailsRect = function CopyDetailsRect(
    properties: CopyDetailsRectProperties,
  ): JSX.Element {
    return (
      <rect
        fill="none"
        height="10"
        rx="2"
        stroke="currentColor"
        strokeWidth="2"
        width="10"
        x={properties.x}
        y={properties.y}
      />
    );
  },
  CopyDetailsIcon = function CopyDetailsIcon(): JSX.Element {
    return (
      <svg aria-hidden="true" height="16" viewBox="0 0 24 24" width="16">
        <CopyDetailsRect x="9" y="9" />
        <CopyDetailsRect x="5" y="5" />
      </svg>
    );
  },
  EditorTitle = function EditorTitle({
    captionCollection,
    screenTitle,
  }: {
    readonly captionCollection: DomainTypes.Collection | undefined;
    readonly screenTitle: string;
  }): JSX.Element {
    return (
      <div className="note-editor-title">
        {captionCollection && (
          <p className="eyebrow collection-eyebrow">{captionCollection.name}</p>
        )}
        <h1>{screenTitle}</h1>
      </div>
    );
  },
  PasteDetailsButton = function PasteDetailsButton({
    onPasteDetails,
  }: {
    readonly onPasteDetails: () => void;
  }): JSX.Element {
    return (
      <button
        aria-label="Paste note details"
        className="icon-link"
        onClick={onPasteDetails}
        title="Paste note details"
        type="button"
      >
        <PasteDetailsIcon />
      </button>
    );
  },
  CopyDetailsButton = function CopyDetailsButton({
    onCopyDetails,
  }: {
    readonly onCopyDetails: () => void;
  }): JSX.Element {
    return (
      <button
        aria-label="Copy note details"
        className="icon-link"
        onClick={onCopyDetails}
        title="Copy note details"
        type="button"
      >
        <CopyDetailsIcon />
      </button>
    );
  },
  noteEditorHeaderPartsModule = {
    CancelAction,
    CopyDetailsButton,
    EditorTitle,
    PasteDetailsButton,
    PositionContext,
    resolveCancelLabel,
    resolveSaveLabel,
  };

export default noteEditorHeaderPartsModule;
