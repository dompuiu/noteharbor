import type { Dispatch, RefObject, SetStateAction } from "react";
import type CatalogCardImage from "./showcase-catalog-card-image";
import type CatalogGradeValue from "./showcase-catalog-card-grade-value";
import type DomainTypes from "../types/domain";
import showcaseCatalogCardHelpers from "./showcase-catalog-card-helpers";
import showcaseImagesModule from "../lib/showcase-images";
import showcaseTreeModule from "../lib/showcase-tree";

interface CatalogCardStateOptions {
  readonly node: DomainTypes.ShowcaseNode;
  readonly onOpenNote?: (
    node: DomainTypes.ShowcaseNode,
    side: "front" | "back",
  ) => void;
  readonly onPresent?: (node: DomainTypes.ShowcaseNode) => void;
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
  readonly setFlipped: Dispatch<SetStateAction<boolean>>;
  readonly setFocused: Dispatch<SetStateAction<boolean>>;
  readonly setHovered: Dispatch<SetStateAction<boolean>>;
}

interface CatalogCardFocusAccessors {
  readonly blurPointerFocused: () => void;
  readonly cardButtonRef: RefObject<LockedHTMLButtonElement | null>;
  readonly clearPointerFocus: () => void;
  readonly focusCardButton: () => void;
}

type CatalogCardControls = CatalogCardFlipState & CatalogCardFocusAccessors;

interface CatalogCardHandlers {
  readonly handleBlur: (
    event: LockedReactFocusEvent<LockedHTMLDivElement>,
  ) => void;
  readonly handleFlipToggle: (isViaPointer: boolean) => void;
  readonly handleFocus: () => void;
  readonly handleKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLButtonElement>,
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
    cardLabel,
    cardSource,
    doesFocusCardMenu,
    gradeOf,
    isFlipChord,
    isPlainTabForward,
    noteLabel,
    resolveNotesDescriptionId,
    text,
  } = showcaseCatalogCardHelpers,
  { firstAvailableNoteImage, pickBackImage } = showcaseImagesModule,
  { isCatalogEntry, nodeCatalogState } = showcaseTreeModule,
  resolveCatalogCardSource = function resolveCatalogCardSource(
    node: DomainTypes.ShowcaseNode,
  ): CatalogCardSourceFields {
    const entry = isCatalogEntry(node),
      { note } = node,
      source = cardSource(entry, node),
      code = noteLabel(source),
      date = text(source?.issue_date),
      denomination = text(source?.denomination);
    return {
      code,
      date,
      denomination,
      entry,
      label: cardLabel(node),
      metaLine: [denomination, date].filter(Boolean).join(" · "),
      note,
    };
  },
  resolveCatalogCardNotes = function resolveCatalogCardNotes(
    node: DomainTypes.ShowcaseNode,
    notesId: string,
  ): CatalogCardNotesFields {
    const { note } = node,
      notes = text(note?.notes),
      placeholderNotes = text(node.entry?.notes);
    return {
      grade: gradeOf(note),
      notes,
      notesDescriptionId: resolveNotesDescriptionId(
        notes,
        placeholderNotes,
        notesId,
      ),
      placeholderNotes,
    };
  },
  resolveCatalogCardModel = function resolveCatalogCardModel(
    node: DomainTypes.ShowcaseNode,
    notesId: string,
  ): CatalogCardModel {
    const source = resolveCatalogCardSource(node),
      notes = resolveCatalogCardNotes(node, notesId),
      image = firstAvailableNoteImage(node.note),
      backPath = pickBackImage(node.note),
      state = nodeCatalogState(node) ?? "unseen",
      hasDistinctBack = image?.type === "front" && Boolean(backPath);
    return {
      ...source,
      ...notes,
      backPath,
      hasDistinctBack,
      image,
      state,
    };
  },
  createOpenBodyHandler = function createOpenBodyHandler(
    options: Readonly<CatalogCardStateOptions>,
    model: LockNode<CatalogCardModel>,
    controls: LockNode<CatalogCardControls>,
  ): () => void {
    return function openBody(): void {
      if (model.entry) {
        options.onPresent?.(options.node);
        return;
      }
      let value: "back" | "front" = "front";
      if (model.hasDistinctBack && controls.flipped) {
        value = "back";
      }
      options.onOpenNote?.(options.node, value);
    };
  },
  createMouseEnterHandler = function createMouseEnterHandler(
    controls: LockNode<CatalogCardControls>,
  ): () => void {
    return function handleMouseEnter(): void {
      controls.setHovered(true);
    };
  },
  createMouseLeaveHandler = function createMouseLeaveHandler(
    controls: LockNode<CatalogCardControls>,
  ): () => void {
    return function handleMouseLeave(): void {
      controls.setHovered(false);
      controls.setFlipped(false);
      controls.blurPointerFocused();
    };
  },
  createFocusHandler = function createFocusHandler(
    controls: LockNode<CatalogCardControls>,
  ): () => void {
    return function handleFocus(): void {
      controls.setFocused(true);
    };
  },
  createBlurHandler = function createBlurHandler(
    controls: LockNode<CatalogCardControls>,
  ): (event: LockedReactFocusEvent<LockedHTMLDivElement>) => void {
    return function handleBlur(event): void {
      if (
        event.relatedTarget instanceof Node &&
        event.currentTarget.contains(event.relatedTarget)
      ) {
        return;
      }
      controls.clearPointerFocus();
      controls.setFocused(false);
      controls.setFlipped(false);
    };
  },
  createFlipToggleHandler = function createFlipToggleHandler(
    model: LockNode<CatalogCardModel>,
    controls: LockNode<CatalogCardControls>,
  ): (isViaPointer: boolean) => void {
    return function handleFlipToggle(isViaPointer): void {
      if (!model.hasDistinctBack) {
        return;
      }
      controls.setFlipped((current) => !current);
      if (isViaPointer) {
        controls.focusCardButton();
      }
    };
  },
  createKeyDownHandler = function createKeyDownHandler(
    model: LockNode<CatalogCardModel>,
    controls: LockNode<CatalogCardControls>,
  ): (event: LockedReactKeyboardEvent<LockedHTMLButtonElement>) => void {
    return function handleKeyDown(event): void {
      if (event.defaultPrevented) {
        return;
      }
      if (isPlainTabForward(event) && doesFocusCardMenu(event)) {
        return;
      }
      if (!isFlipChord(event) || !model.hasDistinctBack) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      controls.setFlipped((current) => !current);
    };
  },
  createCatalogCardHandlers = function createCatalogCardHandlers(
    options: Readonly<CatalogCardStateOptions>,
    model: LockNode<CatalogCardModel>,
    controls: LockNode<CatalogCardControls>,
  ): CatalogCardHandlers {
    return {
      handleBlur: createBlurHandler(controls),
      handleFlipToggle: createFlipToggleHandler(model, controls),
      handleFocus: createFocusHandler(controls),
      handleKeyDown: createKeyDownHandler(model, controls),
      handleMouseEnter: createMouseEnterHandler(controls),
      handleMouseLeave: createMouseLeaveHandler(controls),
      openBody: createOpenBodyHandler(options, model, controls),
    };
  },
  catalogCardStateHelpersModule = {
    createCatalogCardHandlers,
    resolveCatalogCardModel,
  };

export default catalogCardStateHelpersModule;
