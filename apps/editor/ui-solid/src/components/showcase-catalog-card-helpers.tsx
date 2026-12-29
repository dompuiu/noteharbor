/* oxlint-disable typescript/no-unsafe-type-assertion -- The showcase-catalog-card-helpers module keeps the ported React structure and co-located handlers. */
import type CatalogCardImage from "./showcase-catalog-card-image";
import type CatalogGradeValue from "./showcase-catalog-card-grade-value";
import type DomainTypes from "../types/domain";
import type { JSX } from "@solidjs/web";
import showcaseNoteLabelsModule from "../lib/showcase-note-labels";
import showcaseTreeModule from "../lib/showcase-tree";
import textValue from "../lib/text";

interface StateLabelCopy {
  readonly ariaLabel: string;
  readonly content: string;
  readonly focus: string;
  readonly title: string;
}

const {
    catalogEntryCaption: catalogEntryCaptionSolid,
    isCatalogEntry: isCatalogEntrySolid,
  } = showcaseTreeModule,
  {
    formatShowcaseCatalogNumber: formatShowcaseCatalogNumberSolid,
    showcaseNoteTitleParts: showcaseNoteTitlePartsSolid,
  } = showcaseNoteLabelsModule,
  noteLabelSolid = function noteLabelSolid(
    noteSolid: { readonly catalog_number?: string } | undefined,
  ): string {
    return formatShowcaseCatalogNumberSolid({
      compact: true,
      value: noteSolid?.catalog_number,
    });
  },
  // A card's visible identity: the entry's own catalog metadata, never the
  // Primary Note, because the position and the record are independent.
  cardLabelSolid = function cardLabelSolid(
    nodeSolid: DomainTypes.ShowcaseNode,
  ): string {
    if (isCatalogEntrySolid(nodeSolid)) {
      return catalogEntryCaptionSolid({ entry: nodeSolid.entry });
    }
    return (
      showcaseNoteTitlePartsSolid(nodeSolid.note).join(" · ") || "Untitled note"
    );
  },
  textSolid = function textSolid(valueSolid: unknown): string {
    return textValue(valueSolid).trim();
  },
  resolveAriaPressedSolid = function resolveAriaPressedSolid(
    stateSolid: DomainTypes.OwnershipState,
    isPressedSolid: boolean,
    isToggleableSolid: boolean,
  ): boolean | undefined {
    if (stateSolid === "unseen" || !isToggleableSolid) {
      return undefined;
    }
    return isPressedSolid;
  },
  // The grade belongs to the note. An entry holds no note, so it has none.
  gradeOfSolid = function gradeOfSolid(
    noteSolid: DomainTypes.Note | undefined,
  ): CatalogGradeValue | undefined {
    const gradeSolid = textSolid(noteSolid?.grade);

    if (!gradeSolid) {
      return undefined;
    }

    return {
      company: textSolid(noteSolid?.grading_company),
      value: gradeSolid,
    };
  },
  pluralWordSolid = function pluralWordSolid(
    valueSolid: number,
    singularSolid: string,
    pluralSolid: string,
  ): string {
    if (valueSolid === 1) {
      return singularSolid;
    }
    return pluralSolid;
  },
  resolveFrontPathSolid = function resolveFrontPathSolid(
    imageSolid: CatalogCardImage | undefined,
  ): string | undefined {
    if (imageSolid?.type === "front") {
      return imageSolid.path;
    }
    return undefined;
  },
  renderOptionalCardFaceSolid = function renderOptionalCardFaceSolid(
    sourceSolid: string | undefined,
    altSolid: string,
  ): JSX.Element | undefined {
    if (sourceSolid === undefined || sourceSolid.length === 0) {
      return undefined;
    }
    return (
      <img
        alt={altSolid}
        class="showcase-card-face showcase-card-face--visible"
        decoding="async"
        loading="lazy"
        src={sourceSolid}
      />
    );
  },
  resolveBackFaceAltSolid = function resolveBackFaceAltSolid(
    isSwappedSolid: boolean,
    labelSolid: string,
  ): string {
    if (isSwappedSolid) {
      return `${labelSolid} (back)`;
    }
    return labelSolid;
  },
  resolveStateLabelCopySolid = function resolveStateLabelCopySolid(
    isOwnedSolid: boolean,
  ): StateLabelCopy {
    if (isOwnedSolid) {
      return {
        ariaLabel: "not owned",
        content: "Owned",
        focus: "check",
        title: "Owned — mark as not owned",
      };
    }
    return {
      ariaLabel: "owned",
      content: "Seen",
      focus: "ownership",
      title: "Seen — mark as owned",
    };
  },
  cardSourceSolid = function cardSourceSolid(
    isEntrySolid: boolean,
    nodeSolid: DomainTypes.ShowcaseNode,
  ): DomainTypes.Note | DomainTypes.CatalogEntry | undefined {
    if (isEntrySolid) {
      return nodeSolid.entry;
    }
    return nodeSolid.note;
  },
  resolveNotesDescriptionIdSolid = function resolveNotesDescriptionIdSolid(
    notesSolid: string,
    placeholderNotesSolid: string,
    notesIdSolid: string,
  ): string | undefined {
    if (notesSolid || placeholderNotesSolid) {
      return notesIdSolid;
    }
    return undefined;
  },
  resolveActivationLabelSolid = function resolveActivationLabelSolid(
    isEntrySolid: boolean,
    labelSolid: string,
  ): string {
    if (isEntrySolid) {
      return `Slideshow from ${labelSolid}`;
    }
    return labelSolid;
  },
  isPlainTabForwardSolid = function isPlainTabForwardSolid(
    eventSolid: LockedDOMKeyboardEvent<LockedHTMLButtonElement>,
  ): boolean {
    return (
      eventSolid.key === "Tab" &&
      !eventSolid.shiftKey &&
      !eventSolid.ctrlKey &&
      !eventSolid.altKey &&
      !eventSolid.metaKey
    );
  },
  doesFocusCardMenuSolid = function doesFocusCardMenuSolid(
    eventSolid: LockedDOMKeyboardEvent<LockedHTMLButtonElement>,
  ): boolean {
    const currentTargetSolid =
        eventSolid.currentTarget as LockedHTMLButtonElement | null,
      menuSolid = currentTargetSolid?.parentElement?.querySelector<HTMLElement>(
        ".showcase-item-menu-trigger",
      );
    if (menuSolid) {
      eventSolid.preventDefault();
      menuSolid.focus();
      return true;
    }
    return false;
  },
  isFlipChordSolid = function isFlipChordSolid(
    eventSolid: LockedDOMKeyboardEvent<LockedHTMLButtonElement>,
  ): boolean {
    return (
      (eventSolid.key === "ArrowLeft" || eventSolid.key === "ArrowRight") &&
      (eventSolid.shiftKey || eventSolid.ctrlKey) &&
      !eventSolid.metaKey &&
      !eventSolid.altKey
    );
  },
  showcaseCatalogCardHelpersSolid = {
    cardLabel: cardLabelSolid,
    cardSource: cardSourceSolid,
    doesFocusCardMenu: doesFocusCardMenuSolid,
    gradeOf: gradeOfSolid,
    isFlipChord: isFlipChordSolid,
    isPlainTabForward: isPlainTabForwardSolid,
    noteLabel: noteLabelSolid,
    pluralWord: pluralWordSolid,
    renderOptionalCardFace: renderOptionalCardFaceSolid,
    resolveActivationLabel: resolveActivationLabelSolid,
    resolveAriaPressed: resolveAriaPressedSolid,
    resolveBackFaceAlt: resolveBackFaceAltSolid,
    resolveFrontPath: resolveFrontPathSolid,
    resolveNotesDescriptionId: resolveNotesDescriptionIdSolid,
    resolveStateLabelCopy: resolveStateLabelCopySolid,
    text: textSolid,
  };

export default showcaseCatalogCardHelpersSolid;
