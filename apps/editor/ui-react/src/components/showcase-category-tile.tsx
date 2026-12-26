"use no memo";

import type { JSX } from "react";
import ShowcaseGhostAdd from "./showcase-ghost-add";

// The `+ New category` control. It opens the shared name dialog, which offers
// The label pool as suggestions and creates a new label from a typed name.
// `centered` constrains the control inside the empty-state dashed box.
interface ShowcaseCategoryTileProperties {
  readonly centered?: boolean;
  readonly onOpen: () => void;
}

const ShowcaseCategoryTile = function ShowcaseCategoryTile({
  centered = false,
  onOpen,
}: ShowcaseCategoryTileProperties): JSX.Element {
  let resolvedVariant: "centered" | "bar" = "bar";
  if (centered) {
    resolvedVariant = "centered";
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
