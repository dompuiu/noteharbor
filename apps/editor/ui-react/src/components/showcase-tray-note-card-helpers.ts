import type DomainTypes from "../types/domain";
import showcaseImagesModule from "../lib/showcase-images";
import textValue from "../lib/text";

const { firstAvailableNoteImage } = showcaseImagesModule,
  text = function text(value: unknown): string {
    return textValue(value ?? "").trim();
  },
  gradeLabel = function gradeLabel(note: DomainTypes.Note | undefined): string {
    const grade = text(note?.grade),
      company = text(note?.grading_company);

    return [grade, company].filter(Boolean).join(" ") || "No grade";
  },
  tagNames = function tagNames(
    note: DomainTypes.Note | undefined,
  ): readonly string[] {
    let value: DomainTypes.Note["tags"] = [];
    if (Array.isArray(note?.tags)) {
      value = note.tags;
    }
    return value
      .map((tag) => {
        if (typeof tag === "string") {
          return tag;
        }
        return tag.name;
      })
      .filter((tag): tag is string => Boolean(tag));
  },
  ownershipLabel = function ownershipLabel(note: DomainTypes.Note): string {
    if (note.owned) {
      return "Owned";
    }
    return "Seen";
  },
  selectionStatus = function selectionStatus(
    isCurrent: boolean,
    isInShowcase: boolean,
    isSelected: boolean,
  ): string {
    if (isCurrent) {
      return "Current note";
    }
    if (isInShowcase) {
      return "In this showcase";
    }
    if (isSelected) {
      return "Selected";
    }
    return "Select";
  },
  cardClassName = function cardClassName(
    isCurrent: boolean,
    isSelected: boolean,
    isInShowcase: boolean,
  ): string {
    let elementClass = "";
    if (isCurrent) {
      elementClass += " showcase-tray-card--current";
    }
    if (isSelected) {
      elementClass += " is-selected";
    }
    if (isInShowcase) {
      elementClass += " is-in-showcase";
    }
    return elementClass;
  },
  photoButtonClassName = function photoButtonClassName(
    isCurrent: boolean,
  ): string {
    if (isCurrent) {
      return " showcase-tray-current-photo";
    }
    return "";
  },
  photoAriaLabel = function photoAriaLabel(
    isCurrent: boolean,
    label: string,
  ): string {
    if (isCurrent) {
      return "View images of the current note";
    }
    return `View images of ${label}`;
  },
  photoTrayStop = function photoTrayStop(
    isCurrent: boolean,
  ): string | undefined {
    if (isCurrent) {
      return "";
    }
    return undefined;
  },
  collectionName = function collectionName(
    collections: readonly DomainTypes.Collection[] | undefined,
    id: number | undefined,
  ): string {
    return (
      collections?.find((collection) => collection.id === id)?.name ??
      "Collection"
    );
  },
  selectButtonAriaLabel = function selectButtonAriaLabel(
    isInShowcase: boolean,
    isSelected: boolean,
    label: string,
  ): string {
    if (isInShowcase) {
      return `${label} is in this showcase`;
    }
    if (isSelected) {
      return `${label} selected`;
    }
    return `Select ${label}`;
  },
  showcaseTrayNoteCardHelpersModule = {
    cardClassName,
    collectionName,
    firstAvailableNoteImage,
    gradeLabel,
    ownershipLabel,
    photoAriaLabel,
    photoButtonClassName,
    photoTrayStop,
    selectButtonAriaLabel,
    selectionStatus,
    tagNames,
    text,
  };

export default showcaseTrayNoteCardHelpersModule;
