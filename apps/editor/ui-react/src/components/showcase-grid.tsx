"use no memo";

import type { CSSProperties, JSX } from "react";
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
  readonly catalogLayout?: string;
  readonly children: LockedReactNode;
  readonly elementClass?: string;
  readonly size?: string;
}

const { minWidthForPhotoSize, normalizePhotoSize } = photoSizeModule,
  { normalizeCatalogLayout } = catalogLayoutModule,
  resolveCatalogLayout = function resolveCatalogLayout(
    catalogLayout: string | undefined,
  ): string | undefined {
    if (catalogLayout !== undefined && catalogLayout.length > 0) {
      return normalizeCatalogLayout(catalogLayout);
    }
    return undefined;
  },
  resolveShowcaseGridClassName = function resolveShowcaseGridClassName(
    elementClass: string,
  ): string {
    if (elementClass.length > 0) {
      return `showcase-grid ${elementClass}`;
    }
    return "showcase-grid";
  },
  resolveShowcaseGridStyle = function resolveShowcaseGridStyle(
    size: string,
  ): CSSProperties & { readonly "--showcase-card-min": string } {
    return {
      "--showcase-card-min": `${minWidthForPhotoSize(size)}px`,
    };
  },
  ShowcaseGrid = function ShowcaseGrid(
    properties: ShowcaseGridProperties,
  ): JSX.Element {
    const size = properties.size ?? "small";
    return (
      <div
        className={resolveShowcaseGridClassName(properties.elementClass ?? "")}
        data-catalog-layout={
          resolveCatalogLayout(properties.catalogLayout) ?? undefined
        }
        data-photo-size={normalizePhotoSize(size)}
        data-testid="showcase-grid"
        style={resolveShowcaseGridStyle(size)}
      >
        {properties.children}
      </div>
    );
  };

export default ShowcaseGrid;
