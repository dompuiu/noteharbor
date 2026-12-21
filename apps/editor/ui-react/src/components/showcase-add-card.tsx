import ShowcaseGhostAdd from "./showcase-ghost-add";

// The one add action at the end of a level. It closes the grid as a slim bar
// Rather than a card-sized empty tile: a giant placeholder looked like a
// Missing specimen. The label names the things the collector adds, never the
// Screen's internal "level".
interface ShowcaseAddCardProperties {
  onAdd: () => void;
}

const ShowcaseAddCard = function ShowcaseAddCard({
  onAdd,
}: ShowcaseAddCardProperties) {
  return (
    <ShowcaseGhostAdd
      ariaLabel="Add a note or placeholder"
      hint="Groupings too"
      label="Add a note or placeholder"
      onClick={onAdd}
    />
  );
};

export default ShowcaseAddCard;
