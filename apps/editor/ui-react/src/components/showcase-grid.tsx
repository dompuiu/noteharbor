import type { CSSProperties, ReactNode } from "react";
import catalogLayoutModule from "../lib/catalog-layout";
import photoSizeModule from "../lib/photo-size";

// The shared card grid for a Showcase. It is presentation only: the photo size
// (Small / Medium / Large) arrives as a prop and sets the grid's minimum card
// Width, and view and edit mode render the same grid so the canvas looks like
// The presentation. Ticket 12 reuses this for the read-only browse view. The
// Size is also exposed as `data-photo-size`, so a narrow card can tighten its
// Own chrome without JavaScript reading the size again.
//
// A catalog Showcase also passes `catalogLayout`. It is exposed as
// `data-catalog-layout`, so the card chrome and the rail's column counts can
// Respond without reading the preference again. Presentation-only showcases
// Leave it undefined and keep the plain photo-size grid.
interface ShowcaseGridProperties {
  catalogLayout?: string;
  children: ReactNode;
  elementClass?: string;
  size?: string;
}

const { minWidthForPhotoSize, normalizePhotoSize } = photoSizeModule,
  { normalizeCatalogLayout } = catalogLayoutModule,
  ShowcaseGrid = function ShowcaseGrid({
    catalogLayout,
    children,
    elementClass = "",
    size = "small",
  }: ShowcaseGridProperties) {
    let layout, resolvedClassName;
    if (catalogLayout) {
      layout = normalizeCatalogLayout(catalogLayout);
    } else {
      layout = undefined;
    }

    const minWidth = minWidthForPhotoSize(size),
      style = { "--showcase-card-min": `${minWidth}px` } as CSSProperties;

    if (elementClass) {
      resolvedClassName = ` ${elementClass}`;
    } else {
      resolvedClassName = "";
    }
    return (
      <div
        className={`showcase-grid${resolvedClassName}`}
        data-catalog-layout={layout ?? undefined}
        data-photo-size={normalizePhotoSize(size)}
        data-testid="showcase-grid"
        style={style}
      >
        {children}
      </div>
    );
  };

export default ShowcaseGrid;
