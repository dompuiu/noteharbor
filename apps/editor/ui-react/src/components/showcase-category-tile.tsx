import ShowcaseGhostAdd from "./showcase-ghost-add";

// The `+ New category` control. It opens the shared name dialog, which offers
// The label pool as suggestions and creates a new label from a typed name.
// `centered` constrains the control inside the empty-state dashed box.
interface ShowcaseCategoryTileProperties {
  centered?: boolean;
  onOpen: () => void;
}

const ShowcaseCategoryTile = function ShowcaseCategoryTile({
  centered = false,
  onOpen,
}: ShowcaseCategoryTileProperties) {
  let resolvedVariant: "centered" | "bar";
  if (centered) {
    resolvedVariant = "centered";
  } else {
    resolvedVariant = "bar";
  }
  return (
    <ShowcaseGhostAdd
      ariaLabel="New category"
      hint="Reuse a category from the pool or type a new name"
      label="New category"
      onClick={onOpen}
      variant={resolvedVariant}
    />
  );
};

export default ShowcaseCategoryTile;
