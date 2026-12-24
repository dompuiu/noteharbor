import CloseIcon from "./close-icon";
import type { JSX } from "react";

interface TableFindActionsProperties {
  readonly onClose: () => void;
  readonly onStep: (direction: number) => void;
  readonly singleMatch: boolean;
}

interface FindStepButtonProperties {
  readonly direction: number;
  readonly disabled: boolean;
  readonly icon: LockedReactNode;
  readonly label: string;
  readonly onStep: (direction: number) => void;
  readonly title: string;
}

interface FindStepProperties {
  readonly disabled: boolean;
  readonly onStep: (direction: number) => void;
}

interface FindCloseButtonProperties {
  readonly onClose: () => void;
}

const FindPreviousIcon = function FindPreviousIcon(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        fill="none"
        focusable="false"
        height="14"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        viewBox="0 0 24 24"
        width="14"
      >
        <path d="m18 15-6-6-6 6" />
      </svg>
    );
  },
  FindNextIcon = function FindNextIcon(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        fill="none"
        focusable="false"
        height="14"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        viewBox="0 0 24 24"
        width="14"
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    );
  },
  createStepClickHandler = function createStepClickHandler(
    onStep: (direction: number) => void,
    direction: number,
  ): () => void {
    return (): void => {
      onStep(direction);
    };
  },
  FindStepButton = function FindStepButton(
    properties: FindStepButtonProperties,
  ): JSX.Element {
    return (
      <button
        aria-label={properties.label}
        className="table-find-button"
        disabled={properties.disabled}
        onClick={createStepClickHandler(
          properties.onStep,
          properties.direction,
        )}
        title={properties.title}
        type="button"
      >
        {properties.icon}
      </button>
    );
  },
  FindPreviousStepButton = function FindPreviousStepButton({
    disabled,
    onStep,
  }: FindStepProperties): JSX.Element {
    return (
      <FindStepButton
        direction={-1}
        disabled={disabled}
        icon={<FindPreviousIcon />}
        label="Previous match"
        onStep={onStep}
        title="Previous match (Shift+Enter)"
      />
    );
  },
  FindNextStepButton = function FindNextStepButton({
    disabled,
    onStep,
  }: FindStepProperties): JSX.Element {
    return (
      <FindStepButton
        direction={1}
        disabled={disabled}
        icon={<FindNextIcon />}
        label="Next match"
        onStep={onStep}
        title="Next match (Enter)"
      />
    );
  },
  FindCloseButton = function FindCloseButton({
    onClose,
  }: FindCloseButtonProperties): JSX.Element {
    return (
      <button
        aria-label="Close find"
        className="table-find-button"
        onClick={onClose}
        title="Close find (Esc)"
        type="button"
      >
        <CloseIcon size={14} />
      </button>
    );
  },
  TableFindActions = function TableFindActions({
    onClose,
    onStep,
    singleMatch,
  }: TableFindActionsProperties): JSX.Element {
    return (
      <span className="table-find-actions">
        <FindPreviousStepButton disabled={singleMatch} onStep={onStep} />
        <FindNextStepButton disabled={singleMatch} onStep={onStep} />
        <FindCloseButton onClose={onClose} />
      </span>
    );
  },
  tableFindBarActionsModule = {
    TableFindActions,
  };

export default tableFindBarActionsModule;
