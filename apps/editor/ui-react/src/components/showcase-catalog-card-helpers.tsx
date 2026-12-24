import type CatalogCardImage from "./showcase-catalog-card-image";
import type CatalogGradeValue from "./showcase-catalog-card-grade-value";
import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import showcaseNoteLabelsModule from "../lib/showcase-note-labels";
import showcaseTreeModule from "../lib/showcase-tree";
import textValue from "../lib/text";

interface StateLabelCopy {
  readonly ariaLabel: string;
  readonly content: string;
  readonly focus: string;
  readonly title: string;
}

const { catalogEntryCaption, isCatalogEntry } = showcaseTreeModule,
  { formatShowcaseCatalogNumber, showcaseNoteTitleParts } =
    showcaseNoteLabelsModule,
  noteLabel = function noteLabel(
    note: { readonly catalog_number?: string } | undefined,
  ): string {
    return formatShowcaseCatalogNumber({
      compact: true,
      value: note?.catalog_number,
    });
  },
  // A card's visible identity: the entry's own catalog metadata, never the
  // Primary Note, because the position and the record are independent.
  cardLabel = function cardLabel(node: DomainTypes.ShowcaseNode): string {
    if (isCatalogEntry(node)) {
      return catalogEntryCaption({ entry: node.entry });
    }
    return showcaseNoteTitleParts(node.note).join(" · ") || "Untitled note";
  },
  text = function text(value: unknown): string {
    return textValue(value).trim();
  },
  resolveAriaPressed = function resolveAriaPressed(
    state: DomainTypes.OwnershipState,
    isPressed: boolean,
    isToggleable: boolean,
  ): boolean | undefined {
    if (state === "unseen" || !isToggleable) {
      return undefined;
    }
    return isPressed;
  },
  // The grade belongs to the note. An entry holds no note, so it has none.
  gradeOf = function gradeOf(
    note: DomainTypes.Note | undefined,
  ): CatalogGradeValue | undefined {
    const grade = text(note?.grade);

    if (!grade) {
      return undefined;
    }

    return { company: text(note?.grading_company), value: grade };
  },
  pluralWord = function pluralWord(
    value: number,
    singular: string,
    plural: string,
  ): string {
    if (value === 1) {
      return singular;
    }
    return plural;
  },
  resolveFrontPath = function resolveFrontPath(
    image: CatalogCardImage | undefined,
  ): string | undefined {
    if (image?.type === "front") {
      return image.path;
    }
    return undefined;
  },
  visibleAlt = function visibleAlt(isVisible: boolean, alt: string): string {
    if (isVisible) {
      return alt;
    }
    return "";
  },
  visibleAriaHidden = function visibleAriaHidden(
    isVisible: boolean,
  ): "true" | undefined {
    if (isVisible) {
      return undefined;
    }
    return "true";
  },
  visibleFaceClass = function visibleFaceClass(isVisible: boolean): string {
    if (isVisible) {
      return " showcase-card-face--visible";
    }
    return "";
  },
  renderCardFace = function renderCardFace(
    source: string,
    alt: string,
    isVisible: boolean,
  ): JSX.Element {
    return (
      <img
        alt={visibleAlt(isVisible, alt)}
        aria-hidden={visibleAriaHidden(isVisible)}
        className={`showcase-card-face${visibleFaceClass(isVisible)}`}
        src={source}
      />
    );
  },
  renderOptionalCardFace = function renderOptionalCardFace(
    source: string | undefined,
    alt: string,
    isVisible: boolean,
  ): JSX.Element | undefined {
    if (source === undefined || source.length === 0) {
      return undefined;
    }
    return renderCardFace(source, alt, isVisible);
  },
  resolveBackFaceAlt = function resolveBackFaceAlt(
    isSwapped: boolean,
    label: string,
  ): string {
    if (isSwapped) {
      return `${label} (back)`;
    }
    return label;
  },
  resolveStateLabelCopy = function resolveStateLabelCopy(
    isOwned: boolean,
  ): StateLabelCopy {
    if (isOwned) {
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
  cardSource = function cardSource(
    isEntry: boolean,
    node: DomainTypes.ShowcaseNode,
  ): DomainTypes.Note | DomainTypes.CatalogEntry | undefined {
    if (isEntry) {
      return node.entry;
    }
    return node.note;
  },
  resolveNotesDescriptionId = function resolveNotesDescriptionId(
    notes: string,
    placeholderNotes: string,
    notesId: string,
  ): string | undefined {
    if (notes || placeholderNotes) {
      return notesId;
    }
    return undefined;
  },
  resolveActivationLabel = function resolveActivationLabel(
    isEntry: boolean,
    label: string,
  ): string {
    if (isEntry) {
      return `Slideshow from ${label}`;
    }
    return label;
  },
  isPlainTabForward = function isPlainTabForward(
    event: LockedReactKeyboardEvent<LockedHTMLButtonElement>,
  ): boolean {
    return (
      event.key === "Tab" &&
      !event.shiftKey &&
      !event.ctrlKey &&
      !event.altKey &&
      !event.metaKey
    );
  },
  doesFocusCardMenu = function doesFocusCardMenu(
    event: LockedReactKeyboardEvent<LockedHTMLButtonElement>,
  ): boolean {
    const menu = event.currentTarget.parentElement?.querySelector<HTMLElement>(
      ".showcase-item-menu-trigger",
    );
    if (menu) {
      event.preventDefault();
      menu.focus();
      return true;
    }
    return false;
  },
  isFlipChord = function isFlipChord(
    event: LockedReactKeyboardEvent<LockedHTMLButtonElement>,
  ): boolean {
    return (
      (event.key === "ArrowLeft" || event.key === "ArrowRight") &&
      (event.shiftKey || event.ctrlKey) &&
      !event.metaKey &&
      !event.altKey
    );
  },
  showcaseCatalogCardHelpers = {
    cardLabel,
    cardSource,
    doesFocusCardMenu,
    gradeOf,
    isFlipChord,
    isPlainTabForward,
    noteLabel,
    pluralWord,
    renderOptionalCardFace,
    resolveActivationLabel,
    resolveAriaPressed,
    resolveBackFaceAlt,
    resolveFrontPath,
    resolveNotesDescriptionId,
    resolveStateLabelCopy,
    text,
  };

export default showcaseCatalogCardHelpers;
