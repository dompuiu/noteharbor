/* oxlint-disable eslint/arrow-body-style, eslint/capitalized-comments, eslint/max-lines-per-function, eslint/sort-imports, unicorn-js/no-adjacent-block-comments -- Catalog card parts render the shared photo, sibling chip, grade, and ownership footer. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import { Show } from "solid-js";
/* jscpd:ignore-start */
import type { JSX } from "@solidjs/web";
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
/* jscpd:ignore-end */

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
        stroke-linecap="round"
        stroke-linejoin="round"
        stroke-width="3.2"
      />
    );
  },
  CheckIcon = function CheckIcon(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        class="showcase-card-state-icon"
        {...{ focusable: "false" }}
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
        class="showcase-card-siblings-icon"
        {...{ focusable: "false" }}
        height="11"
        viewBox="0 0 24 24"
        width="11"
      >
        <path
          d="M7 4h10a2 2 0 0 1 2 2v9M4 8h10a2 2 0 0 1 2 2v10H6a2 2 0 0 1-2-2V8Z"
          fill="none"
          stroke="currentColor"
          stroke-linejoin="round"
          stroke-width="2"
        />
      </svg>
    );
  },
  // The sibling chip lives in the footer row, ahead of the ownership toggle, so
  // It adds no card height. It renders only for a Note with siblings; a zero
  // Count leaves the footer exactly as it was.
  resolveSiblingChipCopySolid = function resolveSiblingChipCopySolid(
    countSolid: number | undefined,
  ): SiblingChipCopy | undefined {
    const valueSolid = Number(countSolid) || 0,
      nounSolid = pluralWord(valueSolid, "note", "notes"),
      siblingWordSolid = pluralWord(valueSolid, "sibling", "siblings");
    if (valueSolid <= 0) {
      return undefined;
    }
    return {
      ariaLabel: `Show ${valueSolid} sibling ${nounSolid} with the same catalog number, denomination, and date`,
      siblingWord: siblingWordSolid,
      title: `${valueSolid} ${siblingWordSolid}`,
      value: valueSolid,
    };
  },
  createSiblingOpenHandlerSolid = function createSiblingOpenHandlerSolid(
    propertiesSolid: SiblingChipProperties,
  ): () => void {
    return function handleSiblingOpenSolid(): void {
      propertiesSolid.onOpen?.(propertiesSolid.node);
    };
  },
  SiblingChipButton = function SiblingChipButton(
    properties: SiblingChipProperties,
  ): JSX.Element {
    const copySolid = (): SiblingChipCopy | undefined =>
      resolveSiblingChipCopySolid(properties.count);
    return (
      <Show when={copySolid()}>
        {(copyAccessor) => {
          return (
            <button
              aria-label={copyAccessor().ariaLabel}
              class="showcase-card-siblings"
              data-showcase-focus="siblings"
              onClick={createSiblingOpenHandlerSolid(properties)}
              title={copyAccessor().title}
              type="button"
            >
              <StackIcon />
              <span>
                {copyAccessor().value} {copyAccessor().siblingWord}
              </span>
            </button>
          );
        }}
      </Show>
    );
  },
  SiblingChip = function SiblingChip(
    properties: SiblingChipProperties,
  ): JSX.Element {
    return <SiblingChipButton {...properties} />;
  },
  // The Seen and Owned labels are the toggle: clicking the picture never changes
  // Ownership, clicking the label always does. `data-showcase-focus` keeps the
  // Screen's post-write focus restore landing on the same control. The footer
  // Form spans the card under the photo; the state colour, not a fill, carries
  // The ownership at rest.
  StateLabel = function StateLabel(
    properties: StateLabelProperties,
  ): JSX.Element {
    const isOwnedSolid = (): boolean => properties.state === "owned",
      copySolid = (): ReturnType<typeof resolveStateLabelCopy> =>
        resolveStateLabelCopy(isOwnedSolid());
    return (
      <button
        aria-label={`${properties.label} is ${properties.state}. Mark as ${copySolid().ariaLabel}`}
        class={`showcase-card-state showcase-card-state--${properties.state} showcase-card-state--footer`}
        data-showcase-focus={copySolid().focus}
        onClick={(): void => {
          properties.onToggleOwned?.(
            properties.note,
            !isOwnedSolid(),
            properties.node.id,
          );
        }}
        title={copySolid().title}
        type="button"
      >
        <Show when={isOwnedSolid()}>
          <CheckIcon />
        </Show>
        {copySolid().content}
      </button>
    );
  },
  CatalogGrade = function CatalogGrade(
    properties: CatalogGradeProperties,
  ): JSX.Element {
    return (
      <Show when={properties.grade}>
        {(gradeAccessor) => {
          return (
            <span
              class={`showcase-catalog-grade showcase-catalog-grade--${properties.layout}`}
            >
              <b>{gradeAccessor().value}</b>
              <Show when={Boolean(gradeAccessor().company)}>
                <span>{gradeAccessor().company}</span>
              </Show>
            </span>
          );
        }}
      </Show>
    );
  },
  resolveCardPhotoVisibilitySolid = function resolveCardPhotoVisibilitySolid(
    propertiesSolid: CardPhotoProperties,
  ): CardPhotoVisibility {
    const frontPathSolid = resolveFrontPath(propertiesSolid.image),
      isSoleBackSolid = propertiesSolid.image?.type === "back";
    return {
      backVisible:
        Boolean(propertiesSolid.backPath) &&
        (propertiesSolid.swapped || isSoleBackSolid),
      frontPath: frontPathSolid,
      frontVisible: Boolean(frontPathSolid) && !propertiesSolid.swapped,
    };
  },
  renderCardPhotoFrontSolid = function renderCardPhotoFrontSolid(
    propertiesSolid: CardPhotoProperties,
    visibilitySolid: CardPhotoVisibility,
  ): JSX.Element | undefined {
    if (!visibilitySolid.frontVisible) {
      return undefined;
    }
    return renderOptionalCardFace(
      visibilitySolid.frontPath,
      propertiesSolid.label,
    );
  },
  renderCardPhotoBackSolid = function renderCardPhotoBackSolid(
    propertiesSolid: CardPhotoProperties,
    visibilitySolid: CardPhotoVisibility,
  ): JSX.Element | undefined {
    if (!visibilitySolid.backVisible) {
      return undefined;
    }
    return renderOptionalCardFace(
      propertiesSolid.backPath,
      resolveBackFaceAlt(propertiesSolid.swapped, propertiesSolid.label),
    );
  },
  CardPhoto = function CardPhoto(properties: CardPhotoProperties): JSX.Element {
    const visibilitySolid = (): CardPhotoVisibility =>
      resolveCardPhotoVisibilitySolid(properties);
    return (
      <span class="showcase-card-image showcase-catalog-photo">
        {renderCardPhotoFrontSolid(properties, visibilitySolid())}
        {renderCardPhotoBackSolid(properties, visibilitySolid())}
        <Show when={!properties.image}>
          <span class="showcase-card-no-image">No image</span>
        </Show>
        <Show when={properties.showFlip}>
          <ShowcaseFlipControl
            onToggle={properties.onFlipToggle}
            swapped={properties.swapped}
          />
        </Show>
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
