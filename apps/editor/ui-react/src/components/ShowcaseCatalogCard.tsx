import type { Note, OwnershipState, ShowcaseNode } from "../types/domain";
import type {
  FocusEvent as ReactFocusEvent,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  ReactNode,
  Ref,
} from "react";
import {
  catalogEntryCaption,
  isCatalogEntry,
  nodeCatalogState,
} from "../lib/showcaseTree";
import { firstAvailableNoteImage, pickBackImage } from "../lib/showcaseImages";
import {
  formatShowcaseCatalogNumber,
  showcaseNoteTitleParts,
} from "../lib/showcaseNoteLabels";
import { useId, useRef, useState } from "react";
import { ShowcaseCardNotes } from "./ShowcaseCardNotes";
import { ShowcaseCatalogWell } from "./ShowcaseCatalogWell";
import { ShowcaseFlipControl } from "./ShowcaseFlipControl";
import { textValue } from "../lib/text";

interface CatalogCardImage {
  path: string;
  type: string;
  variant: string;
}

interface CatalogGradeValue {
  company: string;
  value: string;
}

interface SiblingChipProps {
  count?: number;
  node: ShowcaseNode;
  onOpen?: (node: ShowcaseNode) => void;
}

interface StateLabelProps {
  label: string;
  node: ShowcaseNode;
  note: Note | undefined;
  onToggleOwned?: (
    note: Note | undefined,
    owned: boolean,
    nodeId: number,
  ) => void;
  state: OwnershipState;
}

interface CatalogGradeProps {
  grade: CatalogGradeValue | undefined;
  layout: string;
}

interface CardPhotoProps {
  backPath: string | undefined;
  image: CatalogCardImage | undefined;
  label: string;
  onFlipToggle: (viaPointer: boolean) => void;
  showFlip: boolean;
  swapped: boolean;
}

interface CatalogCardFrameProps {
  buttonRef?: Ref<HTMLButtonElement>;
  children: ReactNode;
  describedBy?: string;
  label: string;
  onClick?: (event: ReactMouseEvent<HTMLButtonElement>) => void;
  onKeyDown?: (event: ReactKeyboardEvent<HTMLButtonElement>) => void;
  node: ShowcaseNode;
  pressed?: boolean;
  state: OwnershipState;
  toggleable?: boolean;
  variant: string;
}

interface ShowcaseCatalogCardProps {
  node: ShowcaseNode;
  grip?: ReactNode;
  layout?: string;
  menu?: ReactNode;
  onOpenFinder?: (node: ShowcaseNode) => void;
  onOpenNote?: (node: ShowcaseNode, side: "front" | "back") => void;
  onOpenSiblings?: (node: ShowcaseNode) => void;
  onPresent?: (node: ShowcaseNode) => void;
  onToggleOwned?: (
    note: Note | undefined,
    owned: boolean,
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
const noteLabel = function noteLabel(
    note: { catalog_number?: string } | undefined,
  ) {
    return formatShowcaseCatalogNumber(note?.catalog_number, { compact: true });
  },
  // A card's visible identity: the entry's own catalog metadata, never the
  // Primary Note, because the position and the record are independent.
  cardLabel = function cardLabel(node: ShowcaseNode) {
    if (isCatalogEntry(node)) {
      return catalogEntryCaption(node.entry);
    }
    return showcaseNoteTitleParts(node.note).join(" · ") || "Untitled note";
  },
  text = function text(value: unknown) {
    return textValue(value).trim();
  },
  // The grade belongs to the note. An entry holds no note, so it has none.
  gradeOf = function gradeOf(
    note: Note | undefined,
  ): CatalogGradeValue | undefined {
    const grade = text(note?.grade);

    if (!grade) {
      return undefined;
    }

    return { company: text(note?.grading_company), value: grade };
  },
  CheckIcon = function CheckIcon() {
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
  StackIcon = function StackIcon() {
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
  }: SiblingChipProps) {
    const value = Number(count) || 0;

    if (value <= 0) {
      return undefined;
    }

    let resolvedAriaLabel, resolvedTitle, content;
    if (value === 1) {
      resolvedAriaLabel = "note";
    } else {
      resolvedAriaLabel = "notes";
    }

    if (value === 1) {
      resolvedTitle = "sibling";
    } else {
      resolvedTitle = "siblings";
    }

    if (value === 1) {
      content = "sibling";
    } else {
      content = "siblings";
    }
    return (
      <button
        aria-label={`Show ${value} sibling ${resolvedAriaLabel} with the same catalog number, denomination, and date`}
        className="showcase-card-siblings"
        data-showcase-focus="siblings"
        onClick={() => onOpen?.(node)}
        title={`${value} ${resolvedTitle}`}
        type="button"
      >
        <StackIcon />
        <span>
          {value} {content}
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
  }: StateLabelProps) {
    const owned = state === "owned";

    let resolvedAriaLabel, resolvedDataShowcaseFocus, resolvedTitle, content;
    if (owned) {
      resolvedAriaLabel = "not owned";
    } else {
      resolvedAriaLabel = "owned";
    }

    if (owned) {
      resolvedDataShowcaseFocus = "check";
    } else {
      resolvedDataShowcaseFocus = "ownership";
    }

    if (owned) {
      resolvedTitle = "Owned — mark as not owned";
    } else {
      resolvedTitle = "Seen — mark as owned";
    }

    if (owned) {
      content = "Owned";
    } else {
      content = "Seen";
    }
    return (
      <button
        aria-label={`${label} is ${state}. Mark as ${resolvedAriaLabel}`}
        className={`showcase-card-state showcase-card-state--${state} showcase-card-state--footer`}
        data-showcase-focus={resolvedDataShowcaseFocus}
        onClick={() => onToggleOwned?.(note, !owned, node.id)}
        title={resolvedTitle}
        type="button"
      >
        {Boolean(owned) && <CheckIcon />}
        {content}
      </button>
    );
  },
  CatalogGrade = function CatalogGrade({ grade, layout }: CatalogGradeProps) {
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
  }: CardPhotoProps) {
    let frontPath,
      soleBack,
      frontVisible,
      backVisible,
      backLabel,
      content,
      content2;
    if (image?.type === "front") {
      frontPath = image.path;
    } else {
      frontPath = undefined;
    }

    soleBack = image?.type === "back";
    frontVisible = Boolean(frontPath) && !swapped;
    backVisible = Boolean(backPath) && (swapped || soleBack);
    backLabel = `${label} (back)`;

    if (frontPath) {
      let resolvedAlt,
        resolvedAriaHidden: "true" | undefined,
        resolvedClassName;
      if (frontVisible) {
        resolvedAlt = label;
      } else {
        resolvedAlt = "";
      }

      if (frontVisible) {
        resolvedAriaHidden = undefined;
      } else {
        resolvedAriaHidden = "true";
      }

      if (frontVisible) {
        resolvedClassName = " showcase-card-face--visible";
      } else {
        resolvedClassName = "";
      }
      content = (
        <img
          alt={resolvedAlt}
          aria-hidden={resolvedAriaHidden}
          className={`showcase-card-face${resolvedClassName}`}
          src={frontPath}
        />
      );
    } else {
      content = undefined;
    }

    if (backPath) {
      let resolvedAlt2,
        resolvedAriaHidden2: "true" | undefined,
        resolvedClassName2;
      if (backVisible) {
        if (swapped) {
          resolvedAlt2 = backLabel;
        } else {
          resolvedAlt2 = label;
        }
      } else {
        resolvedAlt2 = "";
      }

      if (backVisible) {
        resolvedAriaHidden2 = undefined;
      } else {
        resolvedAriaHidden2 = "true";
      }

      if (backVisible) {
        resolvedClassName2 = " showcase-card-face--visible";
      } else {
        resolvedClassName2 = "";
      }
      content2 = (
        <img
          alt={resolvedAlt2}
          aria-hidden={resolvedAriaHidden2}
          className={`showcase-card-face${resolvedClassName2}`}
          src={backPath}
        />
      );
    } else {
      content2 = undefined;
    }
    return (
      <span className="showcase-card-image showcase-catalog-photo">
        {content}
        {content2}
        {!image && <span className="showcase-card-no-image">No image</span>}
        {Boolean(showFlip) && (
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
  }: CatalogCardFrameProps) {
    let resolvedAriaPressed, resolvedClassName;
    if (state === "unseen" || !toggleable) {
      resolvedAriaPressed = undefined;
    } else {
      resolvedAriaPressed = pressed;
    }

    if (pressed) {
      resolvedClassName = " showcase-card--back";
    } else {
      resolvedClassName = "";
    }
    return (
      <button
        aria-describedby={describedBy}
        aria-label={label}
        ref={buttonRef}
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
  }: ShowcaseCatalogCardProps) {
    const [hovered, setHovered] = useState(false),
      [focused, setFocused] = useState(false),
      [flipped, setFlipped] = useState(false),
      // The card button a pointer click on the flip control parked focus on. On
      // Pointer leave we blur only that button, so a mouse click never leaves the
      // Chip behind, while a keyboard-focused card keeps it.
      pointerFocusRef = useRef<HTMLButtonElement | undefined>(undefined),
      cardButtonRef = useRef<HTMLButtonElement | null>(null),
      notesId = useId(),
      entry = isCatalogEntry(node),
      // Cards render catalog entries and notes only; a container never reaches
      // This component, so the undefined state never reaches the DOM.
      state: OwnershipState = nodeCatalogState(node) ?? "unseen",
      { note } = node,
      image = firstAvailableNoteImage(note),
      backPath = pickBackImage(note),
      // A distinct back is a front primary with a back beside it. A back-only note
      // Shows its sole image and never flips.
      hasDistinctBack = image?.type === "front" && Boolean(backPath),
      swapped = hasDistinctBack && flipped,
      flipVisible = hasDistinctBack && (hovered || focused || flipped),
      label = cardLabel(node);
    let source,
      code,
      date,
      denomination,
      metaLine,
      grade,
      notes,
      placeholderNotes,
      notesDescriptionId,
      handleMouseEnter,
      handleMouseLeave,
      handleFocus,
      handleBlur,
      handleFlipToggle,
      handleKeyDown;
    if (entry) {
      source = node.entry;
    } else {
      source = note;
    }

    code = noteLabel(source);
    date = text(source?.issue_date);
    denomination = text(source?.denomination);
    metaLine = [denomination, date].filter(Boolean).join(" · ");
    grade = gradeOf(note);
    notes = text(note?.notes);
    // A placeholder's own reminder is not the specimen's notes: it lives on the
    // Entry and reads only while the slot is unseen. It shares the block above.
    placeholderNotes = text(node.entry?.notes);
    if (notes || placeholderNotes) {
      notesDescriptionId = notesId;
    } else {
      notesDescriptionId = undefined;
    }

    handleMouseEnter = function handleMouseEnter() {
      setHovered(true);
    };
    handleMouseLeave = function handleMouseLeave() {
      setHovered(false);
      // Leaving the card returns to the front, however the back was reached.
      setFlipped(false);

      const pointerFocused = pointerFocusRef.current;
      if (pointerFocused && pointerFocused === document.activeElement) {
        pointerFocused.blur();
      }
      pointerFocusRef.current = undefined;
    };
    handleFocus = function handleFocus() {
      setFocused(true);
    };
    handleBlur = function handleBlur(event: ReactFocusEvent<HTMLDivElement>) {
      // Focus moving between the card, the dots and the ownership footer is
      // Still "inside the card"; only leaving the cell returns to the front.
      if (
        event.relatedTarget instanceof Node &&
        event.currentTarget.contains(event.relatedTarget)
      ) {
        return;
      }

      pointerFocusRef.current = undefined;
      setFocused(false);
      setFlipped(false);
    };
    handleFlipToggle = function handleFlipToggle(viaPointer: boolean) {
      if (!hasDistinctBack) {
        return;
      }

      setFlipped((current) => !current);

      if (!viaPointer) {
        return;
      }

      const cardButton = cardButtonRef.current;
      cardButton?.focus();
      pointerFocusRef.current = cardButton ?? undefined;
    };
    handleKeyDown = function handleKeyDown(
      event: ReactKeyboardEvent<HTMLButtonElement>,
    ) {
      if (event.defaultPrevented) {
        return;
      }

      // A focused card hands Tab to its actions menu first; the menu then hands
      // It to Show back, so the photo control never precedes Item actions.
      if (
        event.key === "Tab" &&
        !event.shiftKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.metaKey
      ) {
        const menu =
          event.currentTarget.parentElement?.querySelector<HTMLElement>(
            ".showcase-item-menu-trigger",
          );

        if (menu) {
          event.preventDefault();
          menu.focus();
          return;
        }
      }

      const chord =
        (event.key === "ArrowLeft" || event.key === "ArrowRight") &&
        (event.shiftKey || event.ctrlKey) &&
        !event.metaKey &&
        !event.altKey;

      if (!chord || !hasDistinctBack) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      setFlipped((current) => !current);
    };

    if (state === "unseen") {
      const openFinder = () => onOpenFinder?.(node);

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
              <span className="showcase-catalog-body">
                <span className="showcase-catalog-wellshot">
                  <ShowcaseCatalogWell />
                </span>
                <span className="showcase-catalog-rail">
                  <span className="showcase-catalog-railtop">{grip}</span>
                  <span className="showcase-catalog-kicker">Catalog</span>
                  {Boolean(code) && (
                    <span className="showcase-catalog-code">{code}</span>
                  )}
                  {Boolean(denomination) && (
                    <span className="showcase-catalog-denom">
                      {denomination}
                    </span>
                  )}
                  {Boolean(date) && (
                    <span className="showcase-catalog-date">{date}</span>
                  )}
                  <ShowcaseCardNotes
                    id={notesDescriptionId}
                    layout="rail"
                    text={placeholderNotes}
                  />
                  {!placeholderNotes && (
                    <span className="showcase-catalog-empty">
                      No specimen recorded yet.
                    </span>
                  )}
                </span>
              </span>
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
            <span className="showcase-catalog-topline">
              {grip}
              {Boolean(code) && (
                <span className="showcase-catalog-code">{code}</span>
              )}
            </span>
            <span className="showcase-catalog-wellshot">
              <ShowcaseCatalogWell />
            </span>
            <span className="showcase-catalog-meta">
              <span className="showcase-catalog-line">{metaLine}</span>
            </span>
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

    {
      const openBody = () => {
        if (entry) {
          onPresent?.(node);
          return;
        }

        let value: "back" | "front";
        if (swapped) {
          value = "back";
        } else {
          value = "front";
        }
        onOpenNote?.(node, value);
      };
      let activationLabel;
      if (entry) {
        activationLabel = `Slideshow from ${label}`;
      } else {
        activationLabel = label;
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
              label={activationLabel}
              node={node}
              onClick={openBody}
              onKeyDown={handleKeyDown}
              pressed={swapped}
              state={state}
              toggleable={hasDistinctBack}
              variant="rail"
            >
              <span className="showcase-catalog-body">
                <CardPhoto
                  backPath={backPath}
                  image={image}
                  label={label}
                  onFlipToggle={handleFlipToggle}
                  showFlip={flipVisible}
                  swapped={swapped}
                />
                <span className="showcase-catalog-rail">
                  <span className="showcase-catalog-railtop">{grip}</span>
                  <span className="showcase-catalog-kicker">Catalog</span>
                  {Boolean(code) && (
                    <span className="showcase-catalog-code">{code}</span>
                  )}
                  {Boolean(denomination) && (
                    <span className="showcase-catalog-denom">
                      {denomination}
                    </span>
                  )}
                  {Boolean(date) && (
                    <span className="showcase-catalog-date">{date}</span>
                  )}
                  <ShowcaseCardNotes
                    id={notesDescriptionId}
                    layout="rail"
                    text={notes}
                  />
                  <CatalogGrade grade={grade} layout="rail" />
                </span>
              </span>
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
            label={activationLabel}
            node={node}
            onClick={openBody}
            onKeyDown={handleKeyDown}
            pressed={swapped}
            state={state}
            toggleable={hasDistinctBack}
            variant="labels"
          >
            <span className="showcase-catalog-topline">
              {grip}
              {Boolean(code) && (
                <span className="showcase-catalog-code">{code}</span>
              )}
            </span>
            <CardPhoto
              backPath={backPath}
              image={image}
              label={label}
              onFlipToggle={handleFlipToggle}
              showFlip={flipVisible}
              swapped={swapped}
            />
            <span className="showcase-catalog-meta">
              <span className="showcase-catalog-line">{metaLine}</span>
              <CatalogGrade grade={grade} layout="labels" />
            </span>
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
    }
  };

export { ShowcaseCatalogCard };
