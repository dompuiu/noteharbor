"use no memo";

import type { ComponentProps, JSX } from "react";
import type CatalogCardImage from "./showcase-catalog-card-image";
import type CatalogGradeValue from "./showcase-catalog-card-grade-value";
import type DomainTypes from "../types/domain";
import ShowcaseFlipControl from "./showcase-flip-control";
import showcaseCatalogCardFrameModule from "./showcase-catalog-card-frame";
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

interface CardPhotoVisibility {
  readonly backVisible: boolean;
  readonly frontPath: string | undefined;
  readonly frontVisible: boolean;
}

interface SiblingChipCopy {
  readonly ariaLabel: string;
  readonly siblingWord: string;
  readonly title: string;
  readonly value: number;
}

type SiblingChipButtonProperties = Omit<
  ComponentProps<"button">,
  "children" | "className" | "type"
> & { readonly "data-showcase-focus": string };

const { CatalogCardFrame } = showcaseCatalogCardFrameModule,
  {
    pluralWord,
    renderOptionalCardFace,
    resolveBackFaceAlt,
    resolveFrontPath,
    resolveStateLabelCopy,
  } = showcaseCatalogCardHelpers,
  CheckIconPath = function CheckIconPath(): JSX.Element {
    return (
      <path
        d="m5 12.5 4.5 4.5L19 7"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="3.2"
      />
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
        <CheckIconPath />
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
  resolveSiblingChipCopy = function resolveSiblingChipCopy(
    count: number | undefined,
  ): SiblingChipCopy | undefined {
    const value = Number(count) || 0,
      noun = pluralWord(value, "note", "notes"),
      siblingWord = pluralWord(value, "sibling", "siblings");
    if (value <= 0) {
      return undefined;
    }
    return {
      ariaLabel: `Show ${value} sibling ${noun} with the same catalog number, denomination, and date`,
      siblingWord,
      title: `${value} ${siblingWord}`,
      value,
    };
  },
  createSiblingOpenHandler = function createSiblingOpenHandler(
    properties: SiblingChipProperties,
  ): () => void {
    return function handleSiblingOpen(): void {
      properties.onOpen?.(properties.node);
    };
  },
  buildSiblingChipButtonProperties = function buildSiblingChipButtonProperties(
    properties: SiblingChipProperties,
    copy: SiblingChipCopy,
  ): SiblingChipButtonProperties {
    return {
      "aria-label": copy.ariaLabel,
      "data-showcase-focus": "siblings",
      onClick: createSiblingOpenHandler(properties),
      title: copy.title,
    };
  },
  SiblingChipButton = function SiblingChipButton(
    properties: SiblingChipProperties,
  ): JSX.Element | undefined {
    const copy = resolveSiblingChipCopy(properties.count);
    if (copy === undefined) {
      return undefined;
    }
    return (
      <button
        {...buildSiblingChipButtonProperties(properties, copy)}
        className="showcase-card-siblings"
        type="button"
      >
        <StackIcon />
        <span>
          {copy.value} {copy.siblingWord}
        </span>
      </button>
    );
  },
  SiblingChip = function SiblingChip(
    properties: SiblingChipProperties,
  ): JSX.Element | undefined {
    return <SiblingChipButton {...properties} />;
  },
  // The Seen and Owned labels are the toggle: clicking the picture never changes
  // Ownership, clicking the label always does. `data-showcase-focus` keeps the
  // Screen's post-write focus restore landing on the same control. The footer
  // Form spans the card under the photo; the state colour, not a fill, carries
  // The ownership at rest.
  createStateToggleHandler = function createStateToggleHandler(
    properties: StateLabelProperties,
    isOwned: boolean,
  ): () => void {
    return function handleStateToggle(): void {
      properties.onToggleOwned?.(properties.note, !isOwned, properties.node.id);
    };
  },
  StateLabel = function StateLabel(
    properties: StateLabelProperties,
  ): JSX.Element {
    const isOwned = properties.state === "owned",
      { ariaLabel, content, focus, title } = resolveStateLabelCopy(isOwned);
    return (
      <button
        aria-label={`${properties.label} is ${properties.state}. Mark as ${ariaLabel}`}
        className={`showcase-card-state showcase-card-state--${properties.state} showcase-card-state--footer`}
        data-showcase-focus={focus}
        onClick={createStateToggleHandler(properties, isOwned)}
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
  resolveCardPhotoVisibility = function resolveCardPhotoVisibility(
    properties: CardPhotoProperties,
  ): CardPhotoVisibility {
    const frontPath = resolveFrontPath(properties.image),
      isSoleBack = properties.image?.type === "back";
    return {
      backVisible:
        Boolean(properties.backPath) && (properties.swapped || isSoleBack),
      frontPath,
      frontVisible: Boolean(frontPath) && !properties.swapped,
    };
  },
  renderCardPhotoFront = function renderCardPhotoFront(
    properties: CardPhotoProperties,
    visibility: CardPhotoVisibility,
  ): JSX.Element | undefined {
    if (!visibility.frontVisible) {
      return undefined;
    }
    return renderOptionalCardFace(visibility.frontPath, properties.label);
  },
  renderCardPhotoBack = function renderCardPhotoBack(
    properties: CardPhotoProperties,
    visibility: CardPhotoVisibility,
  ): JSX.Element | undefined {
    if (!visibility.backVisible) {
      return undefined;
    }
    return renderOptionalCardFace(
      properties.backPath,
      resolveBackFaceAlt(properties.swapped, properties.label),
    );
  },
  CardPhoto = function CardPhoto(properties: CardPhotoProperties): JSX.Element {
    const visibility = resolveCardPhotoVisibility(properties);
    return (
      <span className="showcase-card-image showcase-catalog-photo">
        {renderCardPhotoFront(properties, visibility)}
        {renderCardPhotoBack(properties, visibility)}
        {!properties.image && (
          <span className="showcase-card-no-image">No image</span>
        )}
        {properties.showFlip && (
          <ShowcaseFlipControl
            onToggle={properties.onFlipToggle}
            swapped={properties.swapped}
          />
        )}
      </span>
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
