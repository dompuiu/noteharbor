import { type RefObject, useId, useRef, useState } from "react";
import type CatalogCardImage from "./showcase-catalog-card-image";
import type CatalogGradeValue from "./showcase-catalog-card-grade-value";
import type DomainTypes from "../types/domain";
import showcaseCatalogCardHelpers from "./showcase-catalog-card-helpers";
import showcaseImagesModule from "../lib/showcase-images";
import showcaseTreeModule from "../lib/showcase-tree";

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
  useCatalogCardState = function useCatalogCardState({
    node,
    onOpenNote,
    onPresent,
  }: {
    readonly node: DomainTypes.ShowcaseNode;
    readonly onOpenNote?: (
      node: DomainTypes.ShowcaseNode,
      side: "front" | "back",
    ) => void;
    readonly onPresent?: (node: DomainTypes.ShowcaseNode) => void;
  }): {
    backPath: string;
    cardButtonRef: RefObject<HTMLButtonElement | null>;
    code: string;
    date: string;
    denomination: string;
    entry: boolean;
    flipVisible: boolean;
    grade: CatalogGradeValue | undefined;
    handleBlur: (event: LockedReactFocusEvent<LockedHTMLDivElement>) => void;
    handleFlipToggle: (isViaPointer: boolean) => void;
    handleFocus: () => void;
    handleKeyDown: (
      event: LockedReactKeyboardEvent<LockedHTMLButtonElement>,
    ) => void;
    handleMouseEnter: () => void;
    handleMouseLeave: () => void;
    hasDistinctBack: boolean;
    image: CatalogCardImage | undefined;
    label: string;
    metaLine: string;
    note: DomainTypes.Note | undefined;
    notes: string;
    notesDescriptionId: string | undefined;
    openBody: () => void;
    placeholderNotes: string;
    state: DomainTypes.OwnershipState;
    swapped: boolean;
  } {
    const [hovered, setHovered] = useState(false),
      [focused, setFocused] = useState(false),
      [flipped, setFlipped] = useState(false),
      // The card button a pointer click on the flip control parked focus on. On
      // Pointer leave we blur only that button, so a mouse click never leaves the
      // Chip behind, while a keyboard-focused card keeps it.
      pointerFocusReference = useRef<HTMLButtonElement | undefined>(undefined),
      cardButtonReference = useRef<HTMLButtonElement | null>(null),
      notesId = useId(),
      entry = isCatalogEntry(node),
      // Cards render catalog entries and notes only; a container never reaches
      // This component, so the undefined state never reaches the DOM.
      state: DomainTypes.OwnershipState = nodeCatalogState(node) ?? "unseen",
      { note } = node,
      image = firstAvailableNoteImage(note),
      backPath = pickBackImage(note),
      // A distinct back is a front primary with a back beside it. A back-only note
      // Shows its sole image and never flips.
      hasDistinctBack = image?.type === "front" && Boolean(backPath),
      swapped = hasDistinctBack && flipped,
      flipVisible = hasDistinctBack && (hovered || focused || flipped),
      label = cardLabel(node),
      source = cardSource(entry, node),
      code = noteLabel(source),
      date = text(source?.issue_date),
      denomination = text(source?.denomination),
      metaLine = [denomination, date].filter(Boolean).join(" · "),
      grade = gradeOf(note),
      notes = text(note?.notes),
      // A placeholder's own reminder is not the specimen's notes: it lives on the
      // Entry and reads only while the slot is unseen. It shares the block above.
      placeholderNotes = text(node.entry?.notes),
      notesDescriptionId = resolveNotesDescriptionId(
        notes,
        placeholderNotes,
        notesId,
      ),
      openBody = function openBody(): void {
        if (entry) {
          onPresent?.(node);
          return;
        }

        let value: "back" | "front" = "front";
        if (swapped) {
          value = "back";
        }
        onOpenNote?.(node, value);
      },
      handleMouseEnter = function handleMouseEnter(): void {
        setHovered(true);
      },
      handleMouseLeave = function handleMouseLeave(): void {
        setHovered(false);
        // Leaving the card returns to the front, however the back was reached.
        setFlipped(false);

        const pointerFocused = pointerFocusReference.current;
        if (pointerFocused && pointerFocused === document.activeElement) {
          pointerFocused.blur();
        }
        pointerFocusReference.current = undefined;
      },
      handleFocus = function handleFocus(): void {
        setFocused(true);
      },
      handleBlur = function handleBlur(
        event: LockedReactFocusEvent<LockedHTMLDivElement>,
      ): void {
        // Focus moving between the card, the dots and the ownership footer is
        // Still "inside the card"; only leaving the cell returns to the front.
        if (
          event.relatedTarget instanceof Node &&
          event.currentTarget.contains(event.relatedTarget)
        ) {
          return;
        }

        pointerFocusReference.current = undefined;
        setFocused(false);
        setFlipped(false);
      },
      handleFlipToggle = function handleFlipToggle(
        isViaPointer: boolean,
      ): void {
        if (!hasDistinctBack) {
          return;
        }

        setFlipped((current) => !current);

        if (!isViaPointer) {
          return;
        }

        const cardButton = cardButtonReference.current;
        cardButton?.focus();
        pointerFocusReference.current = cardButton ?? undefined;
      },
      handleKeyDown = function handleKeyDown(
        event: LockedReactKeyboardEvent<LockedHTMLButtonElement>,
      ): void {
        if (event.defaultPrevented) {
          return;
        }

        // A focused card hands Tab to its actions menu first; the menu then hands
        // It to Show back, so the photo control never precedes Item actions.
        if (isPlainTabForward(event) && doesFocusCardMenu(event)) {
          return;
        }

        if (!isFlipChord(event) || !hasDistinctBack) {
          return;
        }

        event.preventDefault();
        event.stopPropagation();
        setFlipped((current) => !current);
      };

    return {
      backPath,
      cardButtonRef: cardButtonReference,
      code,
      date,
      denomination,
      entry,
      flipVisible,
      grade,
      handleBlur,
      handleFlipToggle,
      handleFocus,
      handleKeyDown,
      handleMouseEnter,
      handleMouseLeave,
      hasDistinctBack,
      image,
      label,
      metaLine,
      note,
      notes,
      notesDescriptionId,
      openBody,
      placeholderNotes,
      state,
      swapped,
    };
  };

export default useCatalogCardState;
