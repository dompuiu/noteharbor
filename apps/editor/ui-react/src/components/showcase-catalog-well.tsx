"use no memo";

import type { JSX } from "react";

// The recessed "no specimen yet" well a catalog position shows before its first
// Note: the unseen eyebrow, a faint banknote glyph, and optionally the catalog
// Identity when the well is not already titled from elsewhere (the shell form's
// Preview). The card grid passes no identity because the cell's title bar
// Carries it.
interface ShowcaseCatalogWellProperties {
  readonly identity?: string;
}

const CatalogWellRect = function CatalogWellRect(): JSX.Element {
    return (
      <rect
        fill="none"
        height="31"
        rx="3"
        stroke="currentColor"
        strokeDasharray="3 3"
        strokeWidth="1.3"
        width="61"
        x="1.5"
        y="1.5"
      />
    );
  },
  CatalogWellCurve = function CatalogWellCurve(): JSX.Element {
    return (
      <path
        d="M8 26c4-6 9-9 15-9M56 8c-4 6-9 9-15 9"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
      />
    );
  },
  CatalogWellGlyph = function CatalogWellGlyph(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        className="showcase-catalog-glyph"
        focusable="false"
        viewBox="0 0 64 34"
      >
        <CatalogWellRect />
        <circle cx="32" cy="17" fill="none" r="8" stroke="currentColor" />
        <CatalogWellCurve />
      </svg>
    );
  },
  ShowcaseCatalogWell = function ShowcaseCatalogWell(
    properties: ShowcaseCatalogWellProperties,
  ): JSX.Element {
    return (
      <span className="showcase-catalog-well">
        <span className="showcase-catalog-eyebrow">Unseen</span>
        <CatalogWellGlyph />
        {Boolean(properties.identity) && (
          <span className="showcase-catalog-identity">
            {properties.identity}
          </span>
        )}
      </span>
    );
  };

export default ShowcaseCatalogWell;
