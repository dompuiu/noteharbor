import type DomainTypes from "../types/domain";
import showcaseImagesModule from "../lib/showcase-images";
import textValue from "../lib/text";

const { firstAvailableNoteImage: firstAvailableNoteImageSolid } =
    showcaseImagesModule,
  textSolid = function textSolid(valueSolid: unknown): string {
    return textValue(valueSolid ?? "").trim();
  },
  gradeLabelSolid = function gradeLabelSolid(
    noteSolid: DomainTypes.Note | undefined,
  ): string {
    const gradeSolid = textSolid(noteSolid?.grade),
      companySolid = textSolid(noteSolid?.grading_company);

    return [gradeSolid, companySolid].filter(Boolean).join(" ") || "No grade";
  },
  tagNamesSolid = function tagNamesSolid(
    noteSolid: DomainTypes.Note | undefined,
  ): readonly string[] {
    let valueSolid: DomainTypes.Note["tags"] = [];
    if (Array.isArray(noteSolid?.tags)) {
      valueSolid = noteSolid.tags;
    }
    return valueSolid
      .map((tagSolid) => {
        if (typeof tagSolid === "string") {
          return tagSolid;
        }
        return tagSolid.name;
      })
      .filter((tagSolid): tagSolid is string => Boolean(tagSolid));
  },
  ownershipLabelSolid = function ownershipLabelSolid(
    noteSolid: DomainTypes.Note,
  ): string {
    if (noteSolid.owned) {
      return "Owned";
    }
    return "Seen";
  },
  selectionStatusSolid = function selectionStatusSolid(
    isCurrentSolid: boolean,
    isInShowcaseSolid: boolean,
    isSelectedSolid: boolean,
  ): string {
    if (isCurrentSolid) {
      return "Current note";
    }
    if (isInShowcaseSolid) {
      return "In this showcase";
    }
    if (isSelectedSolid) {
      return "Selected";
    }
    return "Select";
  },
  cardClassNameSolid = function cardClassNameSolid(
    isCurrentSolid: boolean,
    isSelectedSolid: boolean,
    isInShowcaseSolid: boolean,
  ): string {
    let elementClassSolid = "";
    if (isCurrentSolid) {
      elementClassSolid += " showcase-tray-card--current";
    }
    if (isSelectedSolid) {
      elementClassSolid += " is-selected";
    }
    if (isInShowcaseSolid) {
      elementClassSolid += " is-in-showcase";
    }
    return elementClassSolid;
  },
  photoButtonClassNameSolid = function photoButtonClassNameSolid(
    isCurrentSolid: boolean,
  ): string {
    if (isCurrentSolid) {
      return " showcase-tray-current-photo";
    }
    return "";
  },
  photoAriaLabelSolid = function photoAriaLabelSolid(
    isCurrentSolid: boolean,
    labelSolid: string,
  ): string {
    if (isCurrentSolid) {
      return "View images of the current note";
    }
    return `View images of ${labelSolid}`;
  },
  photoTrayStopSolid = function photoTrayStopSolid(
    isCurrentSolid: boolean,
  ): string | undefined {
    if (isCurrentSolid) {
      return "";
    }
    return undefined;
  },
  collectionNameSolid = function collectionNameSolid(
    collectionsSolid: readonly DomainTypes.Collection[] | undefined,
    idSolid: number | undefined,
  ): string {
    return (
      collectionsSolid?.find(
        (collectionSolid) => collectionSolid.id === idSolid,
      )?.name ?? "Collection"
    );
  },
  selectButtonAriaLabelSolid = function selectButtonAriaLabelSolid(
    isInShowcaseSolid: boolean,
    isSelectedSolid: boolean,
    labelSolid: string,
  ): string {
    if (isInShowcaseSolid) {
      return `${labelSolid} is in this showcase`;
    }
    if (isSelectedSolid) {
      return `${labelSolid} selected`;
    }
    return `Select ${labelSolid}`;
  },
  showcaseTrayNoteCardHelpersModuleSolid = {
    cardClassName: cardClassNameSolid,
    collectionName: collectionNameSolid,
    firstAvailableNoteImage: firstAvailableNoteImageSolid,
    gradeLabel: gradeLabelSolid,
    ownershipLabel: ownershipLabelSolid,
    photoAriaLabel: photoAriaLabelSolid,
    photoButtonClassName: photoButtonClassNameSolid,
    photoTrayStop: photoTrayStopSolid,
    selectButtonAriaLabel: selectButtonAriaLabelSolid,
    selectionStatus: selectionStatusSolid,
    tagNames: tagNamesSolid,
    text: textSolid,
  };

export default showcaseTrayNoteCardHelpersModuleSolid;
