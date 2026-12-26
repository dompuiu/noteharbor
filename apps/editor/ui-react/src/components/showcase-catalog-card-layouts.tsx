"use no memo";
import type { ComponentProps, JSX } from "react";
import type DomainTypes from "../types/domain";
import ShowcaseCardNotes from "./showcase-card-notes";
import showcaseCatalogCardHelpers from "./showcase-catalog-card-helpers";
import showcaseCatalogCardParts from "./showcase-catalog-card-parts";
import showcaseCatalogCardRail from "./showcase-catalog-card-rail";
import type useCatalogCardState from "./showcase-catalog-card-state";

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

type CatalogCardModel = ReturnType<typeof useCatalogCardState>;

interface CatalogCardContentProperties {
  readonly model: CatalogCardModel;
  readonly properties: ShowcaseCatalogCardProperties;
}

type CardFrameProperties = Omit<
  ComponentProps<typeof showcaseCatalogCardParts.CatalogCardFrame>,
  "children"
>;
type UnseenRailBodyProperties = ComponentProps<
  typeof showcaseCatalogCardRail.UnseenCatalogRailBody
>;
type CatalogRailBodyProperties = ComponentProps<
  typeof showcaseCatalogCardRail.CatalogRailBody
>;
type CardPhotoProperties = ComponentProps<
  typeof showcaseCatalogCardParts.CardPhoto
>;

const { resolveActivationLabel } = showcaseCatalogCardHelpers,
  { CardPhoto, CatalogCardFrame, SiblingChip, StateLabel } =
    showcaseCatalogCardParts,
  {
    CatalogLabelMeta,
    CatalogMetaLine,
    CatalogRailBody,
    CatalogTopline,
    CatalogWellshot,
    UnseenCatalogRailBody,
  } = showcaseCatalogCardRail,
  createOpenFinderHandler = function createOpenFinderHandler(
    properties: Readonly<ShowcaseCatalogCardProperties>,
  ): () => void {
    return function openFinder(): void {
      properties.onOpenFinder?.(properties.node);
    };
  },
  buildUnseenFrameProperties = function buildUnseenFrameProperties(
    properties: LockNode<CatalogCardContentProperties>,
    variant: string,
  ): CardFrameProperties {
    const { model } = properties;
    return {
      describedBy: model.notesDescriptionId,
      label: `${model.label} is unseen. Replace with note`,
      node: properties.properties.node,
      onClick: createOpenFinderHandler(properties.properties),
      state: model.state,
      variant,
    };
  },
  buildUnseenRailBodyProperties = function buildUnseenRailBodyProperties(
    properties: LockNode<CatalogCardContentProperties>,
  ): UnseenRailBodyProperties {
    const { model } = properties;
    return {
      code: model.code,
      date: model.date,
      denomination: model.denomination,
      grip: properties.properties.grip,
      notesDescriptionId: model.notesDescriptionId,
      placeholderNotes: model.placeholderNotes,
    };
  },
  UnseenRailCard = function UnseenRailCard(
    properties: LockNode<CatalogCardContentProperties>,
  ): JSX.Element {
    return (
      <div
        className="showcase-cell showcase-catalog-cell"
        data-showcase-node-id={properties.properties.node.id}
      >
        <CatalogCardFrame {...buildUnseenFrameProperties(properties, "rail")}>
          <UnseenCatalogRailBody
            {...buildUnseenRailBodyProperties(properties)}
          />
          <span className="showcase-catalog-add">Replace with note →</span>
        </CatalogCardFrame>
        {properties.properties.menu}
      </div>
    );
  },
  UnseenLabelsContent = function UnseenLabelsContent(
    properties: LockNode<CatalogCardContentProperties>,
  ): JSX.Element {
    const { model } = properties;
    return (
      <>
        <CatalogTopline code={model.code} grip={properties.properties.grip} />
        <CatalogWellshot />
        <CatalogMetaLine metaLine={model.metaLine} />
        <ShowcaseCardNotes
          id={model.notesDescriptionId}
          text={model.placeholderNotes}
        />
        <span className="showcase-catalog-add">Replace with note →</span>
      </>
    );
  },
  UnseenLabelsCard = function UnseenLabelsCard(
    properties: LockNode<CatalogCardContentProperties>,
  ): JSX.Element {
    return (
      <div
        className="showcase-cell showcase-catalog-cell"
        data-showcase-node-id={properties.properties.node.id}
      >
        <CatalogCardFrame {...buildUnseenFrameProperties(properties, "labels")}>
          <UnseenLabelsContent {...properties} />
        </CatalogCardFrame>
        {properties.properties.menu}
      </div>
    );
  },
  buildNoteFrameProperties = function buildNoteFrameProperties(
    properties: LockNode<CatalogCardContentProperties>,
    variant: string,
  ): CardFrameProperties {
    const { model } = properties;
    return {
      buttonRef: model.cardButtonRef,
      describedBy: model.notesDescriptionId,
      label: resolveActivationLabel(model.entry, model.label),
      node: properties.properties.node,
      onClick: model.openBody,
      onKeyDown: model.handleKeyDown,
      pressed: model.swapped,
      state: model.state,
      toggleable: model.hasDistinctBack,
      variant,
    };
  },
  buildCatalogRailBodyProperties = function buildCatalogRailBodyProperties(
    properties: LockNode<CatalogCardContentProperties>,
  ): CatalogRailBodyProperties {
    const { model } = properties;
    return {
      backPath: model.backPath,
      code: model.code,
      date: model.date,
      denomination: model.denomination,
      grade: model.grade,
      grip: properties.properties.grip,
      image: model.image,
      label: model.label,
      notes: model.notes,
      notesDescriptionId: model.notesDescriptionId,
      onFlipToggle: model.handleFlipToggle,
      showFlip: model.flipVisible,
      swapped: model.swapped,
    };
  },
  buildPhotoProperties = function buildPhotoProperties(
    model: LockNode<CatalogCardModel>,
  ): CardPhotoProperties {
    return {
      backPath: model.backPath,
      image: model.image,
      label: model.label,
      onFlipToggle: model.handleFlipToggle,
      showFlip: model.flipVisible,
      swapped: model.swapped,
    };
  },
  CatalogCardFooterContent = function CatalogCardFooterContent(
    properties: LockNode<CatalogCardContentProperties>,
  ): JSX.Element {
    return (
      <div className="showcase-card-footer">
        <SiblingChip
          count={properties.properties.node.sibling_count}
          node={properties.properties.node}
          onOpen={properties.properties.onOpenSiblings}
        />
        <StateLabel
          label={properties.model.label}
          node={properties.properties.node}
          note={properties.model.note}
          onToggleOwned={properties.properties.onToggleOwned}
          state={properties.model.state}
        />
      </div>
    );
  },
  CatalogCardFooter = function CatalogCardFooter(
    properties: LockNode<CatalogCardContentProperties>,
  ): JSX.Element {
    return (
      <>
        {properties.properties.menu}
        <CatalogCardFooterContent {...properties} />
      </>
    );
  },
  NoteRailCard = function NoteRailCard(
    properties: LockNode<CatalogCardContentProperties>,
  ): JSX.Element {
    const { model, properties: cardProperties } = properties;
    return (
      <div
        className="showcase-cell showcase-catalog-cell"
        data-showcase-node-id={cardProperties.node.id}
        onBlur={model.handleBlur}
        onFocus={model.handleFocus}
        onMouseEnter={model.handleMouseEnter}
        onMouseLeave={model.handleMouseLeave}
      >
        <CatalogCardFrame {...buildNoteFrameProperties(properties, "rail")}>
          <CatalogRailBody {...buildCatalogRailBodyProperties(properties)} />
        </CatalogCardFrame>
        <CatalogCardFooter {...properties} />
      </div>
    );
  },
  NoteLabelsContent = function NoteLabelsContent(
    properties: LockNode<CatalogCardContentProperties>,
  ): JSX.Element {
    const { model } = properties;
    return (
      <>
        <CatalogTopline code={model.code} grip={properties.properties.grip} />
        <CardPhoto {...buildPhotoProperties(model)} />
        <CatalogLabelMeta grade={model.grade} metaLine={model.metaLine} />
        <ShowcaseCardNotes id={model.notesDescriptionId} text={model.notes} />
      </>
    );
  },
  NoteLabelsCard = function NoteLabelsCard(
    properties: LockNode<CatalogCardContentProperties>,
  ): JSX.Element {
    const { model, properties: cardProperties } = properties;
    return (
      <div
        className="showcase-cell showcase-catalog-cell"
        data-showcase-node-id={cardProperties.node.id}
        onBlur={model.handleBlur}
        onFocus={model.handleFocus}
        onMouseEnter={model.handleMouseEnter}
        onMouseLeave={model.handleMouseLeave}
      >
        <CatalogCardFrame {...buildNoteFrameProperties(properties, "labels")}>
          <NoteLabelsContent {...properties} />
        </CatalogCardFrame>
        <CatalogCardFooter {...properties} />
      </div>
    );
  },
  UnseenCatalogCard = function UnseenCatalogCard(
    properties: LockNode<CatalogCardContentProperties>,
  ): JSX.Element {
    if ((properties.properties.layout ?? "labels") === "rail") {
      return <UnseenRailCard {...properties} />;
    }
    return <UnseenLabelsCard {...properties} />;
  },
  CatalogCardContent = function CatalogCardContent(
    properties: LockNode<CatalogCardContentProperties>,
  ): JSX.Element {
    if (properties.model.state === "unseen") {
      return <UnseenCatalogCard {...properties} />;
    }
    if ((properties.properties.layout ?? "labels") === "rail") {
      return <NoteRailCard {...properties} />;
    }
    return <NoteLabelsCard {...properties} />;
  },
  catalogCardLayoutsModule = {
    CatalogCardContent,
  };
export default catalogCardLayoutsModule;
