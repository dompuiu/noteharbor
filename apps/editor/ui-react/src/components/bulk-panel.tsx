"use no memo";

import type { JSX, ReactPortal } from "react";
import CloseIcon from "./close-icon";
import bulkPanelModelModule from "./bulk-panel-model";
import { createPortal } from "react-dom";

// The shared shell for the panels the selection bar opens (Tags, Ownership).
// They hang above the bar instead of covering the table as a modal: the rows
// The change will touch stay visible and the bar underneath stays in place.
// The shell owns placement, the close button, Escape and the Tab trap; each
// Panel owns only its staged value and the Table screen owns the write.
interface BulkPanelProperties {
  readonly anchorRef: LockedReferenceObject<LockedElement | null>;
  readonly announcer?: string;
  readonly children: LockedReactNode;
  readonly error?: string;
  readonly focusRef: LockedReferenceObject<{
    readonly focus: () => void;
  } | null>;
  readonly id: string;
  readonly onClose: () => void;
  readonly onPrimary: () => void;
  readonly primaryDisabled?: boolean;
  readonly primaryLabel: string;
  readonly saving?: boolean;
  readonly scope?: string;
  readonly secondary?: LockedReactNode;
  readonly title: string;
  readonly width?: number;
}

type BulkPanelKeyDownHandler = ReturnType<
  typeof useBulkPanelState
>["handleKeyDown"];
type BulkPanelLayout = ReturnType<typeof useBulkPanelState>["layout"];

interface BulkPanelHeaderOptions {
  readonly properties: BulkPanelProperties;
  readonly titleId: string;
}

interface BulkPanelFooterOptions {
  readonly content: string;
  readonly properties: BulkPanelProperties;
}

interface BulkPanelDialogOptions extends BulkPanelHeaderOptions {
  readonly content: string;
  readonly handleKeyDown: BulkPanelKeyDownHandler;
  readonly layout: BulkPanelLayout;
  readonly panelReference: LockedReferenceObject<LockedHTMLDivElement | null>;
}

interface BulkPanelShellProperties {
  readonly children: LockedReactNode;
  readonly options: BulkPanelDialogOptions;
}

const { createPanelReferenceSetter, resolvePrimaryContent, useBulkPanelState } =
    bulkPanelModelModule,
  BulkPanelHeaderCopy = function BulkPanelHeaderCopy({
    options,
  }: {
    readonly options: BulkPanelHeaderOptions;
  }): JSX.Element {
    return (
      <div>
        <h2 className="bulk-panel-title" id={options.titleId}>
          {options.properties.title}
        </h2>
        <p className="bulk-panel-scope">{options.properties.scope ?? ""}</p>
      </div>
    );
  },
  BulkPanelCloseButton = function BulkPanelCloseButton({
    options,
  }: {
    readonly options: BulkPanelHeaderOptions;
  }): JSX.Element {
    return (
      <button
        aria-label="Close"
        className="bulk-panel-close"
        disabled={options.properties.saving ?? false}
        onClick={options.properties.onClose}
        type="button"
      >
        <CloseIcon size={14} strokeLinejoin="round" />
      </button>
    );
  },
  BulkPanelHeader = function BulkPanelHeader({
    options,
  }: {
    readonly options: BulkPanelHeaderOptions;
  }): JSX.Element {
    return (
      <div className="bulk-panel-header">
        <BulkPanelHeaderCopy options={options} />
        <BulkPanelCloseButton options={options} />
      </div>
    );
  },
  BulkPanelAnnouncer = function BulkPanelAnnouncer({
    announcer,
  }: {
    readonly announcer: string;
  }): JSX.Element {
    return (
      <span aria-live="polite" className="bulk-panel-announcer">
        {announcer}
      </span>
    );
  },
  BulkPanelError = function BulkPanelError({
    error,
  }: {
    readonly error: string;
  }): JSX.Element | undefined {
    if (!error) {
      return undefined;
    }
    return (
      <p className="error-text bulk-panel-error" role="alert">
        {error}
      </p>
    );
  },
  BulkPanelCancelButton = function BulkPanelCancelButton({
    options,
  }: {
    readonly options: BulkPanelFooterOptions;
  }): JSX.Element {
    return (
      <button
        className="button"
        disabled={options.properties.saving ?? false}
        onClick={options.properties.onClose}
        type="button"
      >
        Cancel
      </button>
    );
  },
  BulkPanelPrimaryButton = function BulkPanelPrimaryButton({
    options,
  }: {
    readonly options: BulkPanelFooterOptions;
  }): JSX.Element {
    const { properties } = options,
      disabled =
        (properties.primaryDisabled ?? false) || (properties.saving ?? false);
    return (
      <button
        className="button button-primary"
        disabled={disabled}
        onClick={properties.onPrimary}
        type="button"
      >
        {options.content}
      </button>
    );
  },
  BulkPanelFooter = function BulkPanelFooter({
    options,
  }: {
    readonly options: BulkPanelFooterOptions;
  }): JSX.Element {
    return (
      <div className="bulk-panel-footer">
        {options.properties.secondary}
        <span className="bulk-panel-spacer" />
        <BulkPanelCancelButton options={options} />
        <BulkPanelPrimaryButton options={options} />
      </div>
    );
  },
  BulkPanelShell = function BulkPanelShell(
    properties: BulkPanelShellProperties,
  ): JSX.Element {
    return (
      <div
        aria-labelledby={properties.options.titleId}
        aria-modal="false"
        className="bulk-panel"
        id={properties.options.properties.id}
        onKeyDown={properties.options.handleKeyDown}
        ref={createPanelReferenceSetter(properties.options.panelReference)}
        role="dialog"
        style={properties.options.layout}
        tabIndex={-1}
      >
        {properties.children}
      </div>
    );
  },
  BulkPanelDialog = function BulkPanelDialog(
    options: BulkPanelDialogOptions,
  ): JSX.Element {
    return (
      <BulkPanelShell options={options}>
        <BulkPanelHeader options={options} />
        <div className="bulk-panel-body">{options.properties.children}</div>
        <BulkPanelAnnouncer announcer={options.properties.announcer ?? ""} />
        <BulkPanelError error={options.properties.error ?? ""} />
        <BulkPanelFooter options={options} />
      </BulkPanelShell>
    );
  },
  BulkPanel = function BulkPanel(properties: BulkPanelProperties): ReactPortal {
    const state = useBulkPanelState(properties),
      content = resolvePrimaryContent(
        properties.primaryLabel,
        properties.saving ?? false,
      );
    return createPortal(
      <BulkPanelDialog
        content={content}
        handleKeyDown={state.handleKeyDown}
        layout={state.layout}
        panelReference={state.panelReference}
        properties={properties}
        titleId={state.titleId}
      />,
      document.body,
    );
  };

export default BulkPanel;
