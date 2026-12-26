"use no memo";

import CloseIcon from "./close-icon";
import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import type showcasePreviewModule from "../lib/showcase-preview";
import showcaseTrayNoteCardModule from "./showcase-tray-note-card";

type SiblingPreviewItem = ReturnType<
  typeof showcasePreviewModule.getSiblingPreviewItems
>[number];

interface TraySubtitleArguments {
  readonly alreadyHere: number;
  readonly available: readonly DomainTypes.Note[];
  readonly error: string;
  readonly loading: boolean;
  readonly siblings: readonly DomainTypes.Note[];
}

interface TrayHeaderProperties {
  readonly note: DomainTypes.Note;
  readonly onClose: () => void;
  readonly subtitle: string;
  readonly titleId: string;
}

interface TrayCloseButtonProperties {
  readonly onClose: () => void;
}

interface TrayActionsProperties {
  readonly onClose: () => void;
  readonly onConfirm: () => void;
  readonly replaceButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly replacing: boolean;
  readonly selected: DomainTypes.Note | undefined;
}

interface TrayReplaceButtonProperties {
  readonly isReplacing: boolean;
  readonly onConfirm: () => void;
  readonly replaceButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly selected: DomainTypes.Note | undefined;
}

interface TrayCancelButtonProperties {
  readonly onClose: () => void;
}

interface TrayHeaderCopyProperties {
  readonly note: DomainTypes.Note;
  readonly subtitle: string;
  readonly titleId: string;
}

const { noteLabel } = showcaseTrayNoteCardModule,
  siblingNoun = function siblingNoun(count: number): string {
    if (count === 1) {
      return "sibling";
    }

    return "siblings";
  },
  alreadyHereText = function alreadyHereText(
    alreadyHere: number,
  ): string | undefined {
    if (alreadyHere) {
      return `${alreadyHere} already in this showcase`;
    }

    return undefined;
  },
  traySubtitleParts = function traySubtitleParts({
    alreadyHere,
    available,
    siblings,
  }: TraySubtitleArguments): string {
    return [
      `${siblings.length} ${siblingNoun(siblings.length)}`,
      `${available.length} available`,
      alreadyHereText(alreadyHere),
    ]
      .filter(Boolean)
      .join(" · ");
  },
  traySubtitle = function traySubtitle(
    properties: TraySubtitleArguments,
  ): string {
    if (properties.loading) {
      return "Loading siblings…";
    }
    if (properties.error !== "") {
      return "Could not load the siblings.";
    }
    return traySubtitleParts(properties);
  },
  replaceButtonLabel = function replaceButtonLabel(
    isReplacing: boolean,
  ): string {
    if (isReplacing) {
      return "Replacing…";
    }

    return "Replace note";
  },
  resolvePreviewItem = function resolvePreviewItem(
    previewItems: readonly SiblingPreviewItem[],
    previewIndex: number | undefined,
  ): SiblingPreviewItem | undefined {
    if (previewIndex === undefined) {
      return undefined;
    }

    return previewItems[previewIndex] ?? undefined;
  },
  TrayCloseButton = function TrayCloseButton({
    onClose,
  }: TrayCloseButtonProperties): JSX.Element {
    return (
      <button
        aria-label="Close compare tray"
        className="showcase-tray-close"
        onClick={onClose}
        type="button"
      >
        <CloseIcon />
      </button>
    );
  },
  TrayHeaderCopy = function TrayHeaderCopy({
    note,
    subtitle,
    titleId,
  }: TrayHeaderCopyProperties): JSX.Element {
    return (
      <div>
        <p className="showcase-tray-kicker">Siblings</p>
        <h2 className="showcase-tray-title" id={titleId}>
          {noteLabel(note)}
        </h2>
        <p className="showcase-tray-sub" role="status">
          {subtitle}
        </p>
      </div>
    );
  },
  ShowcaseTrayHeader = function ShowcaseTrayHeader({
    note,
    onClose,
    subtitle,
    titleId,
  }: TrayHeaderProperties): JSX.Element {
    return (
      <header className="showcase-tray-head">
        <TrayHeaderCopy note={note} subtitle={subtitle} titleId={titleId} />
        <TrayCloseButton onClose={onClose} />
      </header>
    );
  },
  createButtonReferenceSetter = function createButtonReferenceSetter(
    reference: LockedReferenceObject<LockedHTMLButtonElement | null>,
  ): (element: LockedHTMLButtonElement | null) => void {
    return (element): void => {
      Reflect.set(reference, "current", element);
    };
  },
  TrayReplaceButton = function TrayReplaceButton({
    isReplacing,
    onConfirm,
    replaceButtonRef,
    selected,
  }: TrayReplaceButtonProperties): JSX.Element {
    return (
      <button
        className="button button-primary"
        disabled={!selected || isReplacing}
        onClick={onConfirm}
        ref={createButtonReferenceSetter(replaceButtonRef)}
        type="button"
      >
        {replaceButtonLabel(isReplacing)}
      </button>
    );
  },
  TrayCancelButton = function TrayCancelButton({
    onClose,
  }: TrayCancelButtonProperties): JSX.Element {
    return (
      <button className="button" onClick={onClose} type="button">
        Cancel
      </button>
    );
  },
  ShowcaseTrayActions = function ShowcaseTrayActions({
    onClose,
    onConfirm,
    replaceButtonRef,
    replacing,
    selected,
  }: TrayActionsProperties): JSX.Element {
    return (
      <div className="showcase-tray-actions">
        <TrayCancelButton onClose={onClose} />
        <TrayReplaceButton
          isReplacing={replacing}
          onConfirm={onConfirm}
          replaceButtonRef={replaceButtonRef}
          selected={selected}
        />
      </div>
    );
  },
  showcaseSiblingTrayChromeModule = {
    ShowcaseTrayActions,
    ShowcaseTrayHeader,
    resolvePreviewItem,
    traySubtitle,
  };

export default showcaseSiblingTrayChromeModule;
