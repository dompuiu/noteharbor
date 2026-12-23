import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import ShowcaseCardNotes from "./showcase-card-notes";
import showcaseCatalogCardHelpers from "./showcase-catalog-card-helpers";
import showcaseCatalogCardParts from "./showcase-catalog-card-parts";
import showcaseCatalogCardRail from "./showcase-catalog-card-rail";
import useCatalogCardState from "./showcase-catalog-card-state";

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
