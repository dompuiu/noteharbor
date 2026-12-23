import { type JSX, type RefObject, useId, useRef, useState } from "react";
import type DomainTypes from "../types/domain";
import ShowcaseCardNotes from "./showcase-card-notes";
import ShowcaseCatalogWell from "./showcase-catalog-well";
import ShowcaseFlipControl from "./showcase-flip-control";
import showcaseImagesModule from "../lib/showcase-images";
import showcaseNoteLabelsModule from "../lib/showcase-note-labels";
import showcaseTreeModule from "../lib/showcase-tree";
import textValue from "../lib/text";

interface CatalogCardImage {
  readonly path: string;
  readonly type: string;
  readonly variant: string;
}

interface CatalogGradeValue {
  readonly company: string;
  readonly value: string;
}

interface SiblingChipProperties {
  readonly count?: number;
  readonly node: DomainTypes.ShowcaseNode;
  readonly onOpen?: (node: DomainTypes.ShowcaseNode) => void;
}

interface StateLabelProperties {
  readonly label: string;
  readonly node: DomainTypes.ShowcaseNode;
  readonly note: DomainTypes.Note | undefined;
  readonly onToggleOwned?: (
    note: DomainTypes.Note | undefined,
    isOwned: boolean,
    nodeId: number,
  ) => void;
  readonly state: DomainTypes.OwnershipState;
}

interface CatalogGradeProperties {
  readonly grade: CatalogGradeValue | undefined;
  readonly layout: string;
}

interface CardPhotoProperties {
  readonly backPath: string | undefined;
  readonly image: CatalogCardImage | undefined;
  readonly label: string;
  readonly onFlipToggle: (isViaPointer: boolean) => void;
  readonly showFlip: boolean;
  readonly swapped: boolean;
}

interface UnseenCatalogRailBodyProperties {
  readonly code: string;
  readonly date: string;
  readonly denomination: string;
  readonly grip: LockedReactNode;
  readonly notesDescriptionId: string | undefined;
  readonly placeholderNotes: string;
}

interface CatalogRailBodyProperties extends CardPhotoProperties {
  readonly code: string;
  readonly date: string;
  readonly denomination: string;
  readonly grade: CatalogGradeValue | undefined;
  readonly grip: LockedReactNode;
  readonly notes: string;
  readonly notesDescriptionId: string | undefined;
}

interface CatalogRailDetailsProperties {
  readonly code: string;
  readonly date: string;
  readonly denomination: string;
  readonly grade: CatalogGradeValue | undefined;
  readonly grip: LockedReactNode;
  readonly notes: string;
  readonly notesDescriptionId: string | undefined;
  readonly showEmptyNotice: boolean;
}

interface CatalogCardFrameProperties {
  readonly buttonRef?: LockedReference<LockedHTMLButtonElement>;
  readonly children: LockedReactNode;
  readonly describedBy?: string;
  readonly label: string;
  readonly onClick?: (
    event: LockedReactMouseEvent<LockedHTMLButtonElement>,
  ) => void;
  readonly onKeyDown?: (
    event: LockedReactKeyboardEvent<LockedHTMLButtonElement>,
  ) => void;
  readonly node: DomainTypes.ShowcaseNode;
  readonly pressed?: boolean;
  readonly state: DomainTypes.OwnershipState;
  readonly toggleable?: boolean;
  readonly variant: string;
}

interface ShowcaseCatalogCardProperties {
  readonly node: DomainTypes.ShowcaseNode;
  readonly grip?: LockedReactNode;
  readonly layout?: string;
  readonly menu?: LockedReactNode;
  readonly onOpenFinder?: (node: DomainTypes.ShowcaseNode) => void;
  readonly onOpenNote?: (
    node: DomainTypes.ShowcaseNode,
    side: "front" | "back",
  ) => void;
  readonly onOpenSiblings?: (node: DomainTypes.ShowcaseNode) => void;
  readonly onPresent?: (node: DomainTypes.ShowcaseNode) => void;
  readonly onToggleOwned?: (
    note: DomainTypes.Note | undefined,
    isOwned: boolean,
    nodeId: number,
  ) => void;
}

// One card in a catalog Showcase. A note leaf is owned or seen; a catalog shell
// Is always unseen. The card body is one button that opens the note (or the
// Shell's finder), so keyboard navigation still sees one card per grid cell.
// A note with a distinct back reveals a two-arrow flip control in the photo's
// Bottom-right on hover or focus; clicking it (or Shift/Ctrl + ←/→ on the
// Focused card) shows the back until the pointer or focus leaves. Activating a
// Note leaf keeps the visible face, so the image preview opens at the back when
// The back is showing.
// The actions menu sits after the card body in the DOM and before the ownership
// Footer, so Tab walks card → dots → Show back → sibling chip → ownership; the
// Menu never nests inside a button.
//
// Two layouts share one state language:
//
// - `labels` (Library label): the rail sits at the top with the grip and the
//   Compact catalog code, the photo keeps a hairline well, and a metadata row
//   Carries the denomination, date and grade.
// - `rail` (Auction rail): the photo takes the left width while the identity
//   Rail stacks catalog code, denomination, date and grade on the right.
//
// Both put ownership in a quiet full-width footer action, so Seen and Owned
// Read the same in either layout. The state label is the ownership toggle and
// A sibling of the card button (buttons cannot nest); the photo never changes
// Opacity or colour, because only the label says whether the record is owned.
// Both leaves read their own free text through the same notes block, in the
// Same place: two lines under the metadata in the Library label, four lines in
// The identity rail. A note's text is its record's notes; a placeholder's is
// The reminder the collector wrote while planning the card.
const { catalogEntryCaption, isCatalogEntry, nodeCatalogState } =
    showcaseTreeModule,
  { firstAvailableNoteImage, pickBackImage } = showcaseImagesModule,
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
  resolveStateLabelCopy = function resolveStateLabelCopy(isOwned: boolean): {
    ariaLabel: string;
    content: string;
    focus: string;
    title: string;
  } {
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
  CheckIcon = function CheckIcon(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        className="showcase-card-state-icon"
        focusable="false"
        height="11"
        viewBox="0 0 24 24"
        width="11"
      >
        <path
          d="m5 12.5 4.5 4.5L19 7"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="3.2"
        />
      </svg>
    );
  },
  // A quiet stack mark for the sibling chip: three offset notes, not an action
  // Glyph. It reads as "more of this" without competing with the card's photo.
  StackIcon = function StackIcon(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        className="showcase-card-siblings-icon"
        focusable="false"
        height="11"
        viewBox="0 0 24 24"
        width="11"
      >
        <path
          d="M7 4h10a2 2 0 0 1 2 2v9M4 8h10a2 2 0 0 1 2 2v10H6a2 2 0 0 1-2-2V8Z"
          fill="none"
          stroke="currentColor"
          strokeLinejoin="round"
          strokeWidth="2"
        />
      </svg>
    );
  },
  // The sibling chip lives in the footer row, ahead of the ownership toggle, so
  // It adds no card height. It renders only for a Note with siblings; a zero
  // Count leaves the footer exactly as it was.
  SiblingChip = function SiblingChip({
    count,
    node,
    onOpen,
  }: SiblingChipProperties): JSX.Element | undefined {
    const value = Number(count) || 0,
      noun = pluralWord(value, "note", "notes"),
      siblingWord = pluralWord(value, "sibling", "siblings");

    if (value <= 0) {
      return undefined;
    }

    return (
      <button
        aria-label={`Show ${value} sibling ${noun} with the same catalog number, denomination, and date`}
        className="showcase-card-siblings"
        data-showcase-focus="siblings"
        onClick={() => onOpen?.(node)}
        title={`${value} ${siblingWord}`}
        type="button"
      >
        <StackIcon />
        <span>
          {value} {siblingWord}
        </span>
      </button>
    );
  },
  // The Seen and Owned labels are the toggle: clicking the picture never changes
  // Ownership, clicking the label always does. `data-showcase-focus` keeps the
  // Screen's post-write focus restore landing on the same control. The footer
  // Form spans the card under the photo; the state colour, not a fill, carries
  // The ownership at rest.
  StateLabel = function StateLabel({
    label,
    node,
    note,
    onToggleOwned,
    state,
  }: StateLabelProperties): JSX.Element {
    const isOwned = state === "owned",
      { ariaLabel, content, focus, title } = resolveStateLabelCopy(isOwned);
    return (
      <button
        aria-label={`${label} is ${state}. Mark as ${ariaLabel}`}
        className={`showcase-card-state showcase-card-state--${state} showcase-card-state--footer`}
        data-showcase-focus={focus}
        onClick={() => onToggleOwned?.(note, !isOwned, node.id)}
        title={title}
        type="button"
      >
        {isOwned && <CheckIcon />}
        {content}
      </button>
    );
  },
  CatalogGrade = function CatalogGrade({
    grade,
    layout,
  }: CatalogGradeProperties): JSX.Element | undefined {
    if (!grade) {
      return undefined;
    }

    return (
      <span
        className={`showcase-catalog-grade showcase-catalog-grade--${layout}`}
      >
        <b>{grade.value}</b>
        {Boolean(grade.company) && <span>{grade.company}</span>}
      </span>
    );
  },
  CardPhoto = function CardPhoto({
    backPath,
    image,
    label,
    onFlipToggle,
    showFlip,
    swapped,
  }: CardPhotoProperties): JSX.Element {
    const frontPath = resolveFrontPath(image),
      isSoleBack = image?.type === "back",
      frontVisible = Boolean(frontPath) && !swapped,
      backVisible = Boolean(backPath) && (swapped || isSoleBack);
    return (
      <span className="showcase-card-image showcase-catalog-photo">
        {renderOptionalCardFace(frontPath, label, frontVisible)}
        {renderOptionalCardFace(
          backPath,
          resolveBackFaceAlt(swapped, label),
          backVisible,
        )}
        {!image && <span className="showcase-card-no-image">No image</span>}
        {showFlip && (
          <ShowcaseFlipControl onToggle={onFlipToggle} swapped={swapped} />
        )}
      </span>
    );
  },
  CatalogCardFrame = function CatalogCardFrame({
    buttonRef,
    children,
    describedBy,
    label,
    onClick,
    onKeyDown,
    node,
    pressed = false,
    state,
    toggleable = false,
    variant,
  }: CatalogCardFrameProperties): JSX.Element {
    const resolvedAriaPressed = resolveAriaPressed(state, pressed, toggleable);
    let resolvedClassName = "";
    if (pressed) {
      resolvedClassName = " showcase-card--back";
    }
    return (
      <button
        aria-describedby={describedBy}
        aria-label={label}
        ref={(element: LockedHTMLButtonElement | null): void => {
          const reference = buttonRef;
          if (typeof reference === "function") {
            reference(element);
          } else if (reference !== null && reference !== undefined) {
            Reflect.set(reference, "current", element);
          }
        }}
        // Only a card with a distinct back is a face toggle; a card that can
        // Only open the viewer must not announce a pressed state it cannot
        // Change.
        aria-pressed={resolvedAriaPressed}
        className={`showcase-card showcase-card--catalog showcase-card--${variant} showcase-card--${state}${resolvedClassName}`}
        data-showcase-node-id={node.id}
        onClick={onClick}
        onKeyDown={onKeyDown}
        type="button"
      >
        {children}
      </button>
    );
  },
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
    image: { path: string; type: string; variant: string } | undefined;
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
  },
  CatalogRailDetails = function CatalogRailDetails({
    code,
    date,
    denomination,
    grade,
    grip,
    notes,
    notesDescriptionId,
    showEmptyNotice,
  }: CatalogRailDetailsProperties): JSX.Element {
    return (
      <span className="showcase-catalog-rail">
        <span className="showcase-catalog-railtop">{grip}</span>
        <span className="showcase-catalog-kicker">Catalog</span>
        {Boolean(code) && <span className="showcase-catalog-code">{code}</span>}
        {Boolean(denomination) && (
          <span className="showcase-catalog-denom">{denomination}</span>
        )}
        {Boolean(date) && <span className="showcase-catalog-date">{date}</span>}
        <ShowcaseCardNotes id={notesDescriptionId} layout="rail" text={notes} />
        <CatalogGrade grade={grade} layout="rail" />
        {showEmptyNotice && !notes && (
          <span className="showcase-catalog-empty">
            No specimen recorded yet.
          </span>
        )}
      </span>
    );
  },
  UnseenCatalogRailBody = function UnseenCatalogRailBody({
    code,
    date,
    denomination,
    grip,
    notesDescriptionId,
    placeholderNotes,
  }: UnseenCatalogRailBodyProperties): JSX.Element {
    return (
      <span className="showcase-catalog-body">
        <span className="showcase-catalog-wellshot">
          <ShowcaseCatalogWell />
        </span>
        <CatalogRailDetails
          code={code}
          date={date}
          denomination={denomination}
          grade={undefined}
          grip={grip}
          notes={placeholderNotes}
          notesDescriptionId={notesDescriptionId}
          showEmptyNotice
        />
      </span>
    );
  },
  CatalogRailBody = function CatalogRailBody({
    backPath,
    code,
    date,
    denomination,
    grade,
    grip,
    image,
    label,
    notes,
    notesDescriptionId,
    onFlipToggle,
    showFlip,
    swapped,
  }: CatalogRailBodyProperties): JSX.Element {
    return (
      <span className="showcase-catalog-body">
        <CardPhoto
          backPath={backPath}
          image={image}
          label={label}
          onFlipToggle={onFlipToggle}
          showFlip={showFlip}
          swapped={swapped}
        />
        <CatalogRailDetails
          code={code}
          date={date}
          denomination={denomination}
          grade={grade}
          grip={grip}
          notes={notes}
          notesDescriptionId={notesDescriptionId}
          showEmptyNotice={false}
        />
      </span>
    );
  },
  CatalogTopline = function CatalogTopline({
    code,
    grip,
  }: {
    readonly code: string;
    readonly grip: LockedReactNode;
  }): JSX.Element {
    return (
      <span className="showcase-catalog-topline">
        {grip}
        {Boolean(code) && <span className="showcase-catalog-code">{code}</span>}
      </span>
    );
  },
  CatalogWellshot = function CatalogWellshot(): JSX.Element {
    return (
      <span className="showcase-catalog-wellshot">
        <ShowcaseCatalogWell />
      </span>
    );
  },
  CatalogMetaLine = function CatalogMetaLine({
    metaLine,
  }: {
    readonly metaLine: string;
  }): JSX.Element {
    return (
      <span className="showcase-catalog-meta">
        <span className="showcase-catalog-line">{metaLine}</span>
      </span>
    );
  },
  CatalogLabelMeta = function CatalogLabelMeta({
    grade,
    metaLine,
  }: {
    readonly grade: CatalogGradeValue | undefined;
    readonly metaLine: string;
  }): JSX.Element {
    return (
      <span className="showcase-catalog-meta">
        <span className="showcase-catalog-line">{metaLine}</span>
        <CatalogGrade grade={grade} layout="labels" />
      </span>
    );
  },
  ShowcaseCatalogCard = function ShowcaseCatalogCard({
    node,
    grip,
    layout = "labels",
    menu,
    onOpenFinder,
    onOpenNote,
    onOpenSiblings,
    onPresent,
    onToggleOwned,
  }: ShowcaseCatalogCardProperties): JSX.Element {
    const {
      backPath,
      cardButtonRef,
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
    } = useCatalogCardState({ node, onOpenNote, onPresent });

    if (state === "unseen") {
      const openFinder = (): void => {
        onOpenFinder?.(node);
      };

      if (layout === "rail") {
        return (
          <div
            className="showcase-cell showcase-catalog-cell"
            data-showcase-node-id={node.id}
          >
            <CatalogCardFrame
              describedBy={notesDescriptionId}
              label={`${label} is unseen. Replace with note`}
              node={node}
              onClick={openFinder}
              state={state}
              variant="rail"
            >
              <UnseenCatalogRailBody
                code={code}
                date={date}
                denomination={denomination}
                grip={grip}
                notesDescriptionId={notesDescriptionId}
                placeholderNotes={placeholderNotes}
              />
              <span className="showcase-catalog-add">Replace with note →</span>
            </CatalogCardFrame>
            {menu}
          </div>
        );
      }

      return (
        <div
          className="showcase-cell showcase-catalog-cell"
          data-showcase-node-id={node.id}
        >
          <CatalogCardFrame
            describedBy={notesDescriptionId}
            label={`${label} is unseen. Replace with note`}
            node={node}
            onClick={openFinder}
            state={state}
            variant="labels"
          >
            <CatalogTopline code={code} grip={grip} />
            <CatalogWellshot />
            <CatalogMetaLine metaLine={metaLine} />
            <ShowcaseCardNotes
              id={notesDescriptionId}
              text={placeholderNotes}
            />
            <span className="showcase-catalog-add">Replace with note →</span>
          </CatalogCardFrame>
          {menu}
        </div>
      );
    }

    if (layout === "rail") {
      return (
        <div
          className="showcase-cell showcase-catalog-cell"
          data-showcase-node-id={node.id}
          onBlur={handleBlur}
          onFocus={handleFocus}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        >
          <CatalogCardFrame
            buttonRef={cardButtonRef}
            describedBy={notesDescriptionId}
            label={resolveActivationLabel(entry, label)}
            node={node}
            onClick={openBody}
            onKeyDown={handleKeyDown}
            pressed={swapped}
            state={state}
            toggleable={hasDistinctBack}
            variant="rail"
          >
            <CatalogRailBody
              backPath={backPath}
              code={code}
              date={date}
              denomination={denomination}
              grade={grade}
              grip={grip}
              image={image}
              label={label}
              notes={notes}
              notesDescriptionId={notesDescriptionId}
              onFlipToggle={handleFlipToggle}
              showFlip={flipVisible}
              swapped={swapped}
            />
          </CatalogCardFrame>
          {menu}
          <div className="showcase-card-footer">
            <SiblingChip
              count={node.sibling_count}
              node={node}
              onOpen={onOpenSiblings}
            />
            <StateLabel
              label={label}
              node={node}
              note={note}
              onToggleOwned={onToggleOwned}
              state={state}
            />
          </div>
        </div>
      );
    }

    return (
      <div
        className="showcase-cell showcase-catalog-cell"
        data-showcase-node-id={node.id}
        onBlur={handleBlur}
        onFocus={handleFocus}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <CatalogCardFrame
          buttonRef={cardButtonRef}
          describedBy={notesDescriptionId}
          label={resolveActivationLabel(entry, label)}
          node={node}
          onClick={openBody}
          onKeyDown={handleKeyDown}
          pressed={swapped}
          state={state}
          toggleable={hasDistinctBack}
          variant="labels"
        >
          <CatalogTopline code={code} grip={grip} />
          <CardPhoto
            backPath={backPath}
            image={image}
            label={label}
            onFlipToggle={handleFlipToggle}
            showFlip={flipVisible}
            swapped={swapped}
          />
          <CatalogLabelMeta grade={grade} metaLine={metaLine} />
          <ShowcaseCardNotes id={notesDescriptionId} text={notes} />
        </CatalogCardFrame>
        {menu}
        <div className="showcase-card-footer">
          <SiblingChip
            count={node.sibling_count}
            node={node}
            onOpen={onOpenSiblings}
          />
          <StateLabel
            label={label}
            node={node}
            note={note}
            onToggleOwned={onToggleOwned}
            state={state}
          />
        </div>
      </div>
    );
  };

export default ShowcaseCatalogCard;
