/* oxlint-disable eslint/max-lines-per-function -- Showcase grid exposes photo size and catalog layout as data attributes for card chrome. */
import type { JSX } from "@solidjs/web";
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
  readonly children: ReadonlyContent;
  readonly elementClass?: string;
  readonly gridRef?: (element: LockedHTMLElement | null) => void;
  readonly size?: string;
  readonly virtualized?: boolean;
}

const { minWidthForPhotoSize, normalizePhotoSize } = photoSizeModule,
  { normalizeCatalogLayout } = catalogLayoutModule,
  resolveCatalogLayoutSolid = function resolveCatalogLayoutSolid(
    catalogLayoutSolid: string | undefined,
  ): string | undefined {
    if (catalogLayoutSolid !== undefined && catalogLayoutSolid.length > 0) {
      return normalizeCatalogLayout(catalogLayoutSolid);
    }
    return undefined;
  },
  resolveShowcaseGridClassNameSolid =
    function resolveShowcaseGridClassNameSolid(
      elementClassSolid: string,
    ): string {
      if (elementClassSolid.length > 0) {
        return `showcase-grid ${elementClassSolid}`;
      }
      return "showcase-grid";
    },
  resolveShowcaseGridStyleSolid = function resolveShowcaseGridStyleSolid(
    sizeSolid: string,
  ): JSX.CSSProperties & { readonly "--showcase-card-min": string } {
    return {
      "--showcase-card-min": `${minWidthForPhotoSize(sizeSolid)}px`,
    };
  },
  resolveVirtualizedFlagSolid = function resolveVirtualizedFlagSolid(
    isVirtualizedSolid: boolean | undefined,
  ): string | undefined {
    if (isVirtualizedSolid === true) {
      return "true";
    }
    return undefined;
  },
  ShowcaseGrid = function ShowcaseGrid(
    properties: ShowcaseGridProperties,
  ): JSX.Element {
    const sizeSolid = (): string => properties.size ?? "small",
      catalogLayoutSolid = (): string | undefined =>
        resolveCatalogLayoutSolid(properties.catalogLayout),
      virtualizedSolid = (): string | undefined =>
        resolveVirtualizedFlagSolid(properties.virtualized);
    return (
      <div
        class={resolveShowcaseGridClassNameSolid(properties.elementClass ?? "")}
        data-catalog-layout={catalogLayoutSolid() ?? undefined}
        data-photo-size={normalizePhotoSize(sizeSolid())}
        data-showcase-virtual-grid={virtualizedSolid()}
        data-testid="showcase-grid"
        ref={(element: LockedHTMLElement | null): void => {
          properties.gridRef?.(element);
        }}
        style={resolveShowcaseGridStyleSolid(sizeSolid())}
      >
        {properties.children}
      </div>
    );
  };

export default ShowcaseGrid;
