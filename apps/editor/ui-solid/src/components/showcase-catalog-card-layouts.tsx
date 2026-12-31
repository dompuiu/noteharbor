/* oxlint-disable eslint/capitalized-comments, eslint/max-lines, eslint/max-lines-per-function, eslint/sort-imports, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style, unicorn-js/no-adjacent-block-comments -- Catalog card layouts render the Library label and Auction rail faces for unseen and note cards with shared shell callbacks returning multiline JSX. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import { Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import type DomainTypes from "../types/domain";
import ShowcaseCardNotes from "./showcase-card-notes";
import showcaseCatalogCardHelpers from "./showcase-catalog-card-helpers";
import showcaseCatalogCardParts from "./showcase-catalog-card-parts";
import showcaseCatalogCardRail from "./showcase-catalog-card-rail";
import type useCatalogCardState from "./showcase-catalog-card-state";

interface ShowcaseCatalogCardProperties {
  readonly node: DomainTypes.ShowcaseNode;
  readonly grip?: ReadonlyContent;
  readonly layout?: string;
  /* jscpd:ignore-start */
  readonly menu?: ReadonlyContent;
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
/* jscpd:ignore-end */

const { resolveActivationLabel } = showcaseCatalogCardHelpers,
  { CardPhoto, CatalogCardFrame, SiblingChip, StateLabel } =
    showcaseCatalogCardParts,
  {
    CatalogLabelMeta,
    CatalogRailBody,
    CatalogTopline,
    CatalogWellshot,
    UnseenCatalogRailBody,
  } = showcaseCatalogCardRail,
  createOpenFinderHandlerSolid = function createOpenFinderHandlerSolid(
    propertiesSolid: Readonly<ShowcaseCatalogCardProperties>,
  ): () => void {
    return function openFinderSolid(): void {
      propertiesSolid.onOpenFinder?.(propertiesSolid.node);
    };
  },
  CatalogCardFooter = function CatalogCardFooter(
    properties: CatalogCardContentProperties,
  ): JSX.Element {
    return (
      <>
        {properties.properties.menu}
        <div class="showcase-card-footer">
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
      </>
    );
  },
  unseenCardShellSolid = function unseenCardShellSolid(
    properties: CatalogCardContentProperties,
    variant: "labels" | "rail",
    renderBodySolid: () => JSX.Element,
  ): JSX.Element {
    return (
      <div
        class="showcase-cell showcase-catalog-cell"
        data-showcase-node-id={properties.properties.node.id}
      >
        <CatalogCardFrame
          describedBy={properties.model.notesDescriptionId}
          label={`${properties.model.label} is unseen. Replace with note`}
          node={properties.properties.node}
          onClick={createOpenFinderHandlerSolid(properties.properties)}
          state={properties.model.state}
          variant={variant}
        >
          {renderBodySolid()}
        </CatalogCardFrame>
        {properties.properties.menu}
      </div>
    );
  },
  noteCardShellSolid = function noteCardShellSolid(
    properties: CatalogCardContentProperties,
    variant: "labels" | "rail",
    renderBodySolid: () => JSX.Element,
  ): JSX.Element {
    return (
      <div
        class="showcase-cell showcase-catalog-cell"
        data-showcase-node-id={properties.properties.node.id}
        onFocusOut={(event: LockedDOMFocusEvent): void => {
          properties.model.handleBlur(event);
        }}
        onFocusIn={(): void => {
          properties.model.handleFocus();
        }}
        onMouseEnter={(): void => {
          properties.model.handleMouseEnter();
        }}
        onMouseLeave={(): void => {
          properties.model.handleMouseLeave();
        }}
      >
        <CatalogCardFrame
          buttonRef={properties.model.cardButtonRef}
          describedBy={properties.model.notesDescriptionId}
          label={resolveActivationLabel(
            properties.model.entry,
            properties.model.label,
          )}
          node={properties.properties.node}
          onClick={properties.model.openBody}
          onKeyDown={properties.model.handleKeyDown}
          pressed={properties.model.swapped}
          state={properties.model.state}
          toggleable={properties.model.hasDistinctBack}
          variant={variant}
        >
          {renderBodySolid()}
        </CatalogCardFrame>
        <CatalogCardFooter
          model={properties.model}
          properties={properties.properties}
        />
      </div>
    );
  },
  UnseenRailCard = function UnseenRailCard(
    properties: CatalogCardContentProperties,
  ): JSX.Element {
    return unseenCardShellSolid(properties, "rail", (): JSX.Element => (
      <>
        <UnseenCatalogRailBody
          code={properties.model.code}
          date={properties.model.date}
          denomination={properties.model.denomination}
          grip={properties.properties.grip}
          notesDescriptionId={properties.model.notesDescriptionId}
          placeholderNotes={properties.model.placeholderNotes}
        />
        <span class="showcase-catalog-add">Replace with note →</span>
      </>
    ));
  },
  UnseenLabelsCard = function UnseenLabelsCard(
    properties: CatalogCardContentProperties,
  ): JSX.Element {
    return unseenCardShellSolid(properties, "labels", (): JSX.Element => (
      <>
        <CatalogTopline
          code={properties.model.code}
          grip={properties.properties.grip}
        />
        <CatalogWellshot />
        <CatalogLabelMeta
          grade={properties.model.grade}
          metaLine={properties.model.metaLine}
        />
        <ShowcaseCardNotes
          id={properties.model.notesDescriptionId}
          text={properties.model.placeholderNotes}
        />
        <span class="showcase-catalog-add">Replace with note →</span>
      </>
    ));
  },
  UnseenCatalogCard = function UnseenCatalogCard(
    properties: CatalogCardContentProperties,
  ): JSX.Element {
    const isRailSolid = (): boolean =>
      (properties.properties.layout ?? "labels") === "rail";
    return (
      <Show
        when={isRailSolid()}
        fallback={
          <UnseenLabelsCard
            model={properties.model}
            properties={properties.properties}
          />
        }
      >
        <UnseenRailCard
          model={properties.model}
          properties={properties.properties}
        />
      </Show>
    );
  },
  NoteLabelsCard = function NoteLabelsCard(
    properties: CatalogCardContentProperties,
  ): JSX.Element {
    return noteCardShellSolid(properties, "labels", (): JSX.Element => (
      <>
        <CatalogTopline
          code={properties.model.code}
          grip={properties.properties.grip}
        />
        <CardPhoto
          backPath={properties.model.backPath}
          image={properties.model.image}
          label={properties.model.label}
          onFlipToggle={properties.model.handleFlipToggle}
          showFlip={properties.model.flipVisible}
          swapped={properties.model.swapped}
        />
        <CatalogLabelMeta
          grade={properties.model.grade}
          metaLine={properties.model.metaLine}
        />
        <ShowcaseCardNotes
          id={properties.model.notesDescriptionId}
          text={properties.model.notes}
        />
      </>
    ));
  },
  NoteRailCard = function NoteRailCard(
    properties: CatalogCardContentProperties,
  ): JSX.Element {
    return noteCardShellSolid(properties, "rail", (): JSX.Element => (
      <CatalogRailBody
        backPath={properties.model.backPath}
        code={properties.model.code}
        date={properties.model.date}
        denomination={properties.model.denomination}
        grade={properties.model.grade}
        grip={properties.properties.grip}
        image={properties.model.image}
        label={properties.model.label}
        notes={properties.model.notes}
        notesDescriptionId={properties.model.notesDescriptionId}
        onFlipToggle={properties.model.handleFlipToggle}
        showFlip={properties.model.flipVisible}
        swapped={properties.model.swapped}
      />
    ));
  },
  CatalogCardContent = function CatalogCardContent(
    properties: CatalogCardContentProperties,
  ): JSX.Element {
    const isUnseenSolid = (): boolean => properties.model.state === "unseen",
      isRailSolid = (): boolean =>
        (properties.properties.layout ?? "labels") === "rail";
    return (
      <Show
        when={isUnseenSolid()}
        fallback={
          <Show
            when={isRailSolid()}
            fallback={
              <NoteLabelsCard
                model={properties.model}
                properties={properties.properties}
              />
            }
          >
            <NoteRailCard
              model={properties.model}
              properties={properties.properties}
            />
          </Show>
        }
      >
        <UnseenCatalogCard
          model={properties.model}
          properties={properties.properties}
        />
      </Show>
    );
  },
  catalogCardLayoutsModule = {
    CatalogCardContent,
  };

export default catalogCardLayoutsModule;
