import type { JSX } from "react";
import filterCommitModeModule from "../lib/filter-commit-mode";
import tableFiltersModule from "../lib/table-filters";

type FilterCommitMode = ReturnType<
  typeof filterCommitModeModule.loadFilterCommitMode
>;

interface ModeButtonProperties {
  readonly onClick: () => void;
  readonly onMouseDown: (
    event: LockedReactMouseEvent<LockedHTMLButtonElement>,
  ) => void;
  readonly title: string;
}

interface ModeView {
  readonly flipButtonName: string;
  readonly modeButtonName: string;
  readonly modeButtonProps: ModeButtonProperties;
}

interface ResolveModeViewOptions {
  readonly commitMode: FilterCommitMode;
  readonly toggleCommitMode: () => void;
}

interface FilterModeStatusProperties {
  readonly commitMode: FilterCommitMode;
  readonly filterDraft: string;
  readonly modeView: ModeView;
  readonly rangeRefused: boolean;
}

interface FilterEmptyHintProperties {
  readonly commitMode: FilterCommitMode;
}

const { commitModeLabel, otherCommitMode } = filterCommitModeModule,
  { maxRangeValues } = tableFiltersModule,
  modeButtonProperties = function modeButtonProperties(
    toggleCommitMode: () => void,
    title: string,
  ): ModeButtonProperties {
    return {
      onClick: toggleCommitMode,
      onMouseDown: (
        event: LockedReactMouseEvent<LockedHTMLButtonElement>,
      ): void => {
        event.preventDefault();
      },
      title,
    };
  },
  resolveModeView = function resolveModeView({
    commitMode,
    toggleCommitMode,
  }: ResolveModeViewOptions): ModeView {
    const nextModeLabel = commitModeLabel(otherCommitMode(commitMode)),
      currentLabel = commitModeLabel(commitMode),
      modeButtonTitle = `Click or Shift+Enter to switch to ${nextModeLabel}`;
    return {
      flipButtonName: `Flip: switch commit mode to ${nextModeLabel} (currently ${currentLabel})`,
      modeButtonName: `Switch commit mode to ${nextModeLabel} (currently ${currentLabel})`,
      modeButtonProps: modeButtonProperties(toggleCommitMode, modeButtonTitle),
    };
  },
  FilterModeStatusIcon = function FilterModeStatusIcon(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        className="table-filter-mode-icon"
        fill="none"
        focusable="false"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.6"
        viewBox="0 0 12 12"
      >
        <path d="M1 4h8.5L7.5 2M11 8H2.5L4.5 10" />
      </svg>
    );
  },
  TableSearchIcon = function TableSearchIcon(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        className="table-search-icon"
        fill="none"
        focusable="false"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.9"
        viewBox="0 0 24 24"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
    );
  },
  FilterFlipButton = function FilterFlipButton({
    modeView,
  }: {
    readonly modeView: ModeView;
  }): JSX.Element {
    return (
      <button
        aria-label={modeView.flipButtonName}
        className="table-filter-mode"
        type="button"
        {...modeView.modeButtonProps}
      >
        flip
      </button>
    );
  },
  FilterDraftStatus = function FilterDraftStatus({
    commitMode,
    modeView,
  }: {
    readonly commitMode: FilterCommitMode;
    readonly modeView: ModeView;
  }): JSX.Element {
    return (
      <span className="table-filter-enter">
        <kbd className="table-search-hint">⏎</kbd> {commitMode}
        <span aria-hidden="true">·</span>
        <FilterFlipButton modeView={modeView} />
        <kbd className="table-search-hint">⇧⏎</kbd>
      </span>
    );
  },
  FilterIdleButton = function FilterIdleButton({
    commitMode,
    modeView,
  }: {
    readonly commitMode: FilterCommitMode;
    readonly modeView: ModeView;
  }): JSX.Element {
    return (
      <button
        aria-label={modeView.modeButtonName}
        className="table-filter-mode"
        type="button"
        {...modeView.modeButtonProps}
      >
        <FilterModeStatusIcon />
        {commitMode}
      </button>
    );
  },
  FilterIdleStatus = function FilterIdleStatus({
    commitMode,
    modeView,
  }: {
    readonly commitMode: FilterCommitMode;
    readonly modeView: ModeView;
  }): JSX.Element {
    return (
      <>
        <FilterIdleButton commitMode={commitMode} modeView={modeView} />
        <kbd className="table-search-hint">/</kbd>
      </>
    );
  },
  FilterModeStatus = function FilterModeStatus({
    commitMode,
    filterDraft,
    modeView,
    rangeRefused,
  }: FilterModeStatusProperties): JSX.Element {
    if (rangeRefused) {
      return (
        <span className="table-filter-note" role="status">
          Up to {maxRangeValues} values per range
        </span>
      );
    }
    if (filterDraft.trim()) {
      return <FilterDraftStatus commitMode={commitMode} modeView={modeView} />;
    }
    return <FilterIdleStatus commitMode={commitMode} modeView={modeView} />;
  },
  FilterEmptyHint = function FilterEmptyHint({
    commitMode,
  }: FilterEmptyHintProperties): JSX.Element {
    let content = <span>New values replace every filter</span>;
    if (commitMode === "add") {
      content = (
        <span>
          Pick a field, type, press <kbd>⏎</kbd>. Same field ORs, different
          fields AND.
        </span>
      );
    }
    return <p className="table-filter-hint">{content}</p>;
  },
  tableFilterBarStatusModule = {
    FilterEmptyHint,
    FilterModeStatus,
    TableSearchIcon,
    resolveModeView,
  };

export default tableFilterBarStatusModule;
