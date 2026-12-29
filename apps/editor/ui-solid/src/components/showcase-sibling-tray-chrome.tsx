/* oxlint-disable eslint/capitalized-comments, eslint/sort-imports, typescript/prefer-readonly-parameter-types, unicorn-js/no-adjacent-block-comments -- Sibling tray header and action chrome preserve the compare tray copy and controls. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import type { JSX } from "@solidjs/web";
import CloseIcon from "./close-icon";
/* jscpd:ignore-start */
import type DomainTypes from "../types/domain";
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

const { noteLabel: noteLabelSolid } = showcaseTrayNoteCardModule,
  /* jscpd:ignore-end */
  siblingNounSolid = function siblingNounSolid(count: number): string {
    if (count === 1) {
      return "sibling";
    }

    return "siblings";
  },
  alreadyHereTextSolid = function alreadyHereTextSolid(
    alreadyHere: number,
  ): string | undefined {
    if (alreadyHere) {
      return `${alreadyHere} already in this showcase`;
    }

    return undefined;
  },
  traySubtitlePartsSolid = function traySubtitlePartsSolid(
    properties: TraySubtitleArguments,
  ): string {
    return [
      `${properties.siblings.length} ${siblingNounSolid(properties.siblings.length)}`,
      `${properties.available.length} available`,
      alreadyHereTextSolid(properties.alreadyHere),
    ]
      .filter(Boolean)
      .join(" · ");
  },
  traySubtitleSolid = function traySubtitleSolid(
    properties: TraySubtitleArguments,
  ): string {
    if (properties.loading) {
      return "Loading siblings…";
    }
    if (properties.error !== "") {
      return "Could not load the siblings.";
    }
    return traySubtitlePartsSolid(properties);
  },
  replaceButtonLabelSolid = function replaceButtonLabelSolid(
    isReplacing: boolean,
  ): string {
    if (isReplacing) {
      return "Replacing…";
    }

    return "Replace note";
  },
  resolvePreviewItemSolid = function resolvePreviewItemSolid(
    previewItems: readonly SiblingPreviewItem[],
    previewIndex: number | undefined,
  ): SiblingPreviewItem | undefined {
    if (previewIndex === undefined) {
      return undefined;
    }

    return previewItems[previewIndex] ?? undefined;
  },
  TrayCloseButton = function TrayCloseButton(
    properties: TrayCloseButtonProperties,
  ): JSX.Element {
    return (
      <button
        aria-label="Close compare tray"
        class="showcase-tray-close"
        onClick={(): void => {
          properties.onClose();
        }}
        type="button"
      >
        <CloseIcon />
      </button>
    );
  },
  TrayHeaderCopy = function TrayHeaderCopy(
    properties: TrayHeaderCopyProperties,
  ): JSX.Element {
    return (
      <div>
        <p class="showcase-tray-kicker">Siblings</p>
        <h2 class="showcase-tray-title" id={properties.titleId}>
          {noteLabelSolid(properties.note)}
        </h2>
        <p class="showcase-tray-sub" role="status">
          {properties.subtitle}
        </p>
      </div>
    );
  },
  ShowcaseTrayHeader = function ShowcaseTrayHeader(
    properties: TrayHeaderProperties,
  ): JSX.Element {
    return (
      <header class="showcase-tray-head">
        <TrayHeaderCopy
          note={properties.note}
          subtitle={properties.subtitle}
          titleId={properties.titleId}
        />
        <TrayCloseButton onClose={properties.onClose} />
      </header>
    );
  },
  createButtonReferenceSetterSolid = function createButtonReferenceSetterSolid(
    reference: LockedReferenceObject<LockedHTMLButtonElement | null>,
  ): (element: LockedHTMLButtonElement | null) => void {
    return (element): void => {
      Reflect.set(reference, "current", element);
    };
  },
  TrayReplaceButton = function TrayReplaceButton(
    properties: TrayReplaceButtonProperties,
  ): JSX.Element {
    return (
      <button
        class="button button-primary"
        disabled={!properties.selected || properties.isReplacing}
        onClick={(): void => {
          properties.onConfirm();
        }}
        ref={createButtonReferenceSetterSolid(properties.replaceButtonRef)}
        type="button"
      >
        {replaceButtonLabelSolid(properties.isReplacing)}
      </button>
    );
  },
  TrayCancelButton = function TrayCancelButton(
    properties: TrayCancelButtonProperties,
  ): JSX.Element {
    return (
      <button
        class="button"
        onClick={(): void => {
          properties.onClose();
        }}
        type="button"
      >
        Cancel
      </button>
    );
  },
  ShowcaseTrayActions = function ShowcaseTrayActions(
    properties: TrayActionsProperties,
  ): JSX.Element {
    return (
      <div class="showcase-tray-actions">
        <TrayCancelButton onClose={properties.onClose} />
        <TrayReplaceButton
          isReplacing={properties.replacing}
          onConfirm={properties.onConfirm}
          replaceButtonRef={properties.replaceButtonRef}
          selected={properties.selected}
        />
      </div>
    );
  },
  showcaseSiblingTrayChromeModuleSolid = {
    ShowcaseTrayActions,
    ShowcaseTrayHeader,
    resolvePreviewItem: resolvePreviewItemSolid,
    traySubtitle: traySubtitleSolid,
  };

export default showcaseSiblingTrayChromeModuleSolid;
