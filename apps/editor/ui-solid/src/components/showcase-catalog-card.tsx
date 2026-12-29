import type { ComponentProps } from "solid-js";
import type { JSX } from "@solidjs/web";
import catalogCardLayoutsModule from "./showcase-catalog-card-layouts";
import useCatalogCardState from "./showcase-catalog-card-state";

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
type ShowcaseCatalogCardProperties = ComponentProps<
  typeof catalogCardLayoutsModule.CatalogCardContent
>["properties"];

const { CatalogCardContent } = catalogCardLayoutsModule,
  ShowcaseCatalogCard = function ShowcaseCatalogCard(
    properties: ShowcaseCatalogCardProperties,
  ): JSX.Element {
    const model = useCatalogCardState({
      get node(): ShowcaseCatalogCardProperties["node"] {
        return properties.node;
      },
      get onOpenNote(): ShowcaseCatalogCardProperties["onOpenNote"] {
        return properties.onOpenNote;
      },
      get onPresent(): ShowcaseCatalogCardProperties["onPresent"] {
        return properties.onPresent;
      },
    });
    return <CatalogCardContent model={model} properties={properties} />;
  };

export default ShowcaseCatalogCard;
