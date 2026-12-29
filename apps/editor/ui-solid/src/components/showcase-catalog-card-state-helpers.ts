/* oxlint-disable eslint/capitalized-comments, eslint/max-lines-per-function, eslint/sort-imports, unicorn-js/no-adjacent-block-comments -- The showcase-catalog-card-state-helpers module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import type { Setter } from "solid-js";
import type CatalogCardImage from "./showcase-catalog-card-image";
import type CatalogGradeValue from "./showcase-catalog-card-grade-value";
import type DomainTypes from "../types/domain";
import showcaseCatalogCardHelpers from "./showcase-catalog-card-helpers";
import showcaseImagesModule from "../lib/showcase-images";
import showcaseTreeModule from "../lib/showcase-tree";

interface CatalogCardStateOptions {
  readonly node: DomainTypes.ShowcaseNode;
  readonly onOpenNote?: (
    nodeSolid: DomainTypes.ShowcaseNode,
    side: "front" | "back",
  ) => void;
  /* jscpd:ignore-start */
  readonly onPresent?: (nodeSolid: DomainTypes.ShowcaseNode) => void;
}

interface CatalogCardModel {
  readonly backPath: string | undefined;
  readonly code: string;
  readonly date: string;
  readonly denomination: string;
  readonly entry: boolean;
  readonly grade: CatalogGradeValue | undefined;
  readonly hasDistinctBack: boolean;
  readonly image: CatalogCardImage | undefined;
  readonly label: string;
  readonly metaLine: string;
  readonly note: DomainTypes.Note | undefined;
  readonly notes: string;
  readonly notesDescriptionId: string | undefined;
  readonly placeholderNotes: string;
  readonly state: DomainTypes.OwnershipState;
}

interface CatalogCardFlipState {
  readonly flipped: boolean;
  readonly focused: boolean;
  readonly hovered: boolean;
  readonly setFlipped: Setter<boolean>;
  /* jscpd:ignore-end */
  readonly setFocused: Setter<boolean>;
  readonly setHovered: Setter<boolean>;
}

interface CatalogCardFocusAccessors {
  readonly blurPointerFocused: () => void;
  readonly cardButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly clearPointerFocus: () => void;
  readonly focusCardButton: () => void;
}

type CatalogCardControls = CatalogCardFlipState & CatalogCardFocusAccessors;

interface CatalogCardHandlers {
  readonly handleBlur: (
    eventSolid: LockedDOMFocusEvent<LockedHTMLDivElement>,
  ) => void;
  readonly handleFlipToggle: (isViaPointerSolid: boolean) => void;
  readonly handleFocus: () => void;
  readonly handleKeyDown: (
    eventSolid: LockedDOMKeyboardEvent<LockedHTMLButtonElement>,
  ) => void;
  readonly handleMouseEnter: () => void;
  readonly handleMouseLeave: () => void;
  readonly openBody: () => void;
}

type CatalogCardSourceFields = Pick<
  CatalogCardModel,
  "code" | "date" | "denomination" | "entry" | "label" | "metaLine" | "note"
>;
type CatalogCardNotesFields = Pick<
  CatalogCardModel,
  "grade" | "notes" | "notesDescriptionId" | "placeholderNotes"
>;

const {
    cardLabel: cardLabelSolid,
    cardSource: cardSourceSolid,
    doesFocusCardMenu: doesFocusCardMenuSolid,
    gradeOf: gradeOfSolid,
    isFlipChord: isFlipChordSolid,
    isPlainTabForward: isPlainTabForwardSolid,
    noteLabel: noteLabelSolid,
    resolveNotesDescriptionId: resolveNotesDescriptionIdSolid,
    text: textSolid,
  } = showcaseCatalogCardHelpers,
  {
    firstThumbnailNoteImage: firstThumbnailNoteImageSolid,
    pickBackImage: pickBackImageSolid,
  } = showcaseImagesModule,
  {
    isCatalogEntry: isCatalogEntrySolid,
    nodeCatalogState: nodeCatalogStateSolid,
  } = showcaseTreeModule,
  resolveCatalogCardSourceSolid = function resolveCatalogCardSourceSolid(
    nodeSolid: DomainTypes.ShowcaseNode,
  ): CatalogCardSourceFields {
    const entrySolid = isCatalogEntrySolid(nodeSolid),
      { note: noteSolid } = nodeSolid,
      sourceSolid = cardSourceSolid(entrySolid, nodeSolid),
      codeSolid = noteLabelSolid(sourceSolid),
      dateSolid = textSolid(sourceSolid?.issue_date),
      denominationSolid = textSolid(sourceSolid?.denomination);
    return {
      code: codeSolid,
      date: dateSolid,
      denomination: denominationSolid,
      entry: entrySolid,
      label: cardLabelSolid(nodeSolid),
      metaLine: [denominationSolid, dateSolid].filter(Boolean).join(" · "),
      note: noteSolid,
    };
  },
  resolveCatalogCardNotesSolid = function resolveCatalogCardNotesSolid(
    nodeSolid: DomainTypes.ShowcaseNode,
    notesIdSolid: string,
  ): CatalogCardNotesFields {
    const { note: noteSolid } = nodeSolid,
      notesSolid = textSolid(noteSolid?.notes),
      placeholderNotesSolid = textSolid(nodeSolid.entry?.notes);
    return {
      grade: gradeOfSolid(noteSolid),
      notes: notesSolid,
      notesDescriptionId: resolveNotesDescriptionIdSolid(
        notesSolid,
        placeholderNotesSolid,
        notesIdSolid,
      ),
      placeholderNotes: placeholderNotesSolid,
    };
  },
  resolveCatalogCardModelSolid = function resolveCatalogCardModelSolid(
    nodeSolid: DomainTypes.ShowcaseNode,
    notesIdSolid: string,
  ): CatalogCardModel {
    const sourceSolid = resolveCatalogCardSourceSolid(nodeSolid),
      notesSolid = resolveCatalogCardNotesSolid(nodeSolid, notesIdSolid),
      imageSolid = firstThumbnailNoteImageSolid(nodeSolid.note),
      backPathSolid = pickBackImageSolid(nodeSolid.note),
      stateSolid = nodeCatalogStateSolid(nodeSolid) ?? "unseen",
      hasDistinctBackSolid =
        imageSolid?.type === "front" && Boolean(backPathSolid);
    return {
      ...sourceSolid,
      ...notesSolid,
      backPath: backPathSolid,
      hasDistinctBack: hasDistinctBackSolid,
      image: imageSolid,
      state: stateSolid,
    };
  },
  createOpenBodyHandlerSolid = function createOpenBodyHandlerSolid(
    optionsSolid: Readonly<CatalogCardStateOptions>,
    modelSolid: LockNode<CatalogCardModel>,
    controlsSolid: LockNode<CatalogCardControls>,
  ): () => void {
    return function openBodySolid(): void {
      if (modelSolid.entry) {
        optionsSolid.onPresent?.(optionsSolid.node);
        return;
      }
      let valueSolid: "back" | "front" = "front";
      if (modelSolid.hasDistinctBack && controlsSolid.flipped) {
        valueSolid = "back";
      }
      optionsSolid.onOpenNote?.(optionsSolid.node, valueSolid);
    };
  },
  createMouseEnterHandlerSolid = function createMouseEnterHandlerSolid(
    controlsSolid: LockNode<CatalogCardControls>,
  ): () => void {
    return function handleMouseEnterSolid(): void {
      controlsSolid.setHovered(true);
    };
  },
  createMouseLeaveHandlerSolid = function createMouseLeaveHandlerSolid(
    controlsSolid: LockNode<CatalogCardControls>,
  ): () => void {
    return function handleMouseLeaveSolid(): void {
      controlsSolid.setHovered(false);
      controlsSolid.setFlipped(false);
      controlsSolid.blurPointerFocused();
    };
  },
  createFocusHandlerSolid = function createFocusHandlerSolid(
    controlsSolid: LockNode<CatalogCardControls>,
  ): () => void {
    return function handleFocusSolid(): void {
      controlsSolid.setFocused(true);
    };
  },
  createBlurHandlerSolid = function createBlurHandlerSolid(
    controlsSolid: LockNode<CatalogCardControls>,
  ): (eventSolid: LockedDOMFocusEvent<LockedHTMLDivElement>) => void {
    return function handleBlurSolid(eventSolid): void {
      if (
        eventSolid.relatedTarget instanceof Node &&
        eventSolid.currentTarget.contains(eventSolid.relatedTarget)
      ) {
        return;
      }
      controlsSolid.clearPointerFocus();
      controlsSolid.setFocused(false);
      controlsSolid.setFlipped(false);
    };
  },
  createFlipToggleHandlerSolid = function createFlipToggleHandlerSolid(
    modelSolid: LockNode<CatalogCardModel>,
    controlsSolid: LockNode<CatalogCardControls>,
  ): (isViaPointerSolid: boolean) => void {
    return function handleFlipToggleSolid(isViaPointerSolid): void {
      if (!modelSolid.hasDistinctBack) {
        return;
      }
      controlsSolid.setFlipped((currentSolid) => !currentSolid);
      if (isViaPointerSolid) {
        controlsSolid.focusCardButton();
      }
    };
  },
  createKeyDownHandlerSolid = function createKeyDownHandlerSolid(
    modelSolid: LockNode<CatalogCardModel>,
    controlsSolid: LockNode<CatalogCardControls>,
  ): (eventSolid: LockedDOMKeyboardEvent<LockedHTMLButtonElement>) => void {
    return function handleKeyDownSolid(eventSolid): void {
      if (eventSolid.defaultPrevented) {
        return;
      }
      if (
        isPlainTabForwardSolid(eventSolid) &&
        doesFocusCardMenuSolid(eventSolid)
      ) {
        return;
      }
      if (!isFlipChordSolid(eventSolid) || !modelSolid.hasDistinctBack) {
        return;
      }
      eventSolid.preventDefault();
      eventSolid.stopPropagation();
      controlsSolid.setFlipped((currentSolid) => !currentSolid);
    };
  },
  createCatalogCardHandlersSolid = function createCatalogCardHandlersSolid(
    optionsSolid: Readonly<CatalogCardStateOptions>,
    modelSolid: LockNode<CatalogCardModel>,
    controlsSolid: LockNode<CatalogCardControls>,
  ): CatalogCardHandlers {
    return {
      handleBlur: createBlurHandlerSolid(controlsSolid),
      handleFlipToggle: createFlipToggleHandlerSolid(modelSolid, controlsSolid),
      handleFocus: createFocusHandlerSolid(controlsSolid),
      handleKeyDown: createKeyDownHandlerSolid(modelSolid, controlsSolid),
      handleMouseEnter: createMouseEnterHandlerSolid(controlsSolid),
      handleMouseLeave: createMouseLeaveHandlerSolid(controlsSolid),
      openBody: createOpenBodyHandlerSolid(
        optionsSolid,
        modelSolid,
        controlsSolid,
      ),
    };
  },
  catalogCardStateHelpersModuleSolid = {
    createCatalogCardHandlers: createCatalogCardHandlersSolid,
    resolveCatalogCardModel: resolveCatalogCardModelSolid,
  };

// eslint-disable-next-line import/no-named-export -- Shared catalog card state types ride beside the module default.
export type {
  CatalogCardFlipState,
  CatalogCardFocusAccessors,
  CatalogCardHandlers,
  CatalogCardModel,
  CatalogCardStateOptions,
};

export default catalogCardStateHelpersModuleSolid;
