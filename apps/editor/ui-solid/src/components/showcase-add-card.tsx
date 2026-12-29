import type { JSX } from "@solidjs/web";
import ShowcaseGhostAdd from "./showcase-ghost-add";

// The one add action at the end of a level. It closes the grid as a slim bar
// Rather than a card-sized empty tile: a giant placeholder looked like a
// Missing specimen. The label names the things the collector adds, never the
// Screen's internal "level".
interface ShowcaseAddCardProperties {
  readonly onAdd: () => void;
}

const ShowcaseAddCard = function ShowcaseAddCard(
  properties: ShowcaseAddCardProperties,
): JSX.Element {
  return (
    <ShowcaseGhostAdd
      ariaLabel="Add a note or placeholder"
      hint="Groupings too"
      label="Add a note or placeholder"
      onClick={properties.onAdd}
    />
  );
};

export default ShowcaseAddCard;
