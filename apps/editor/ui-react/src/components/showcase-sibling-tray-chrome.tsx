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
  traySubtitle = function traySubtitle({
    alreadyHere,
    available,
    error,
    loading,
    siblings,
  }: TraySubtitleArguments): string {
    if (loading) {
      return "Loading siblings…";
    }

    if (error) {
      return "Could not load the siblings.";
    }

    return [
      `${siblings.length} ${siblingNoun(siblings.length)}`,
      `${available.length} available`,
      alreadyHereText(alreadyHere),
    ]
      .filter(Boolean)
      .join(" · ");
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
  ShowcaseTrayHeader = function ShowcaseTrayHeader({
    note,
    onClose,
    subtitle,
    titleId,
  }: {
    readonly note: DomainTypes.Note;
    readonly onClose: () => void;
    readonly subtitle: string;
    readonly titleId: string;
  }): JSX.Element {
    return (
      <header className="showcase-tray-head">
        <div>
          <p className="showcase-tray-kicker">Siblings</p>
          <h2 className="showcase-tray-title" id={titleId}>
            {noteLabel(note)}
          </h2>
          <p className="showcase-tray-sub" role="status">
            {subtitle}
          </p>
        </div>
        <button
          aria-label="Close compare tray"
          className="showcase-tray-close"
          onClick={onClose}
          type="button"
        >
          <CloseIcon />
        </button>
      </header>
    );
  },
  ShowcaseTrayActions = function ShowcaseTrayActions({
    onClose,
    onConfirm,
    replaceButtonRef,
    replacing,
    selected,
  }: {
    readonly onClose: () => void;
    readonly onConfirm: () => void;
    readonly replaceButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
    readonly replacing: boolean;
    readonly selected: DomainTypes.Note | undefined;
  }): JSX.Element {
    return (
      <div className="showcase-tray-actions">
        <button className="button" onClick={onClose} type="button">
          Cancel
        </button>
        <button
          className="button button-primary"
          disabled={!selected || replacing}
          onClick={onConfirm}
          ref={(element: LockedHTMLButtonElement | null): void => {
            Reflect.set(replaceButtonRef, "current", element);
          }}
          type="button"
        >
          {replaceButtonLabel(replacing)}
        </button>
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
