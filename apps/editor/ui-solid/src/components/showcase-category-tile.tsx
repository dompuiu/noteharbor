/* oxlint-disable eslint/no-ternary -- Component markup and controller setup keep the DOM contract and handlers together. */
import type { JSX } from "@solidjs/web";
import ShowcaseGhostAdd from "./showcase-ghost-add";

// The `+ New category` control. It opens the shared name dialog, which offers
// The label pool as suggestions and creates a new label from a typed name.
// `centered` constrains the control inside the empty-state dashed box.
interface ShowcaseCategoryTileProperties {
  readonly centered?: boolean;
  readonly onOpen: () => void;
}

const ShowcaseCategoryTile = function ShowcaseCategoryTile(
  properties: ShowcaseCategoryTileProperties,
): JSX.Element {
  const resolvedVariantSolid = (): "centered" | "bar" =>
    properties.centered === true ? "centered" : "bar";
  return (
    <ShowcaseGhostAdd
      ariaLabel="New category"
      hint="Reuse a category from the pool or type a new name"
      label="New category"
      onClick={properties.onOpen}
      variant={resolvedVariantSolid()}
    />
  );
};

export default ShowcaseCategoryTile;
