import type CatalogCardImage from "./showcase-catalog-card-image";
import type CatalogGradeValue from "./showcase-catalog-card-grade-value";
import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import ShowcaseFlipControl from "./showcase-flip-control";
import showcaseCatalogCardHelpers from "./showcase-catalog-card-helpers";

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

const {
    pluralWord,
    renderOptionalCardFace,
    resolveAriaPressed,
    resolveBackFaceAlt,
    resolveFrontPath,
    resolveStateLabelCopy,
  } = showcaseCatalogCardHelpers,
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
  showcaseCatalogCardParts = {
    CardPhoto,
    CatalogCardFrame,
    CatalogGrade,
    SiblingChip,
    StateLabel,
  };

export default showcaseCatalogCardParts;
