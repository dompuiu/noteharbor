/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Glyph components share one shell and a few paths. */
import type { JSX } from "@solidjs/web";

interface GlyphProperties {
  readonly children?: ReadonlyContent;
  readonly strokeWidth?: number;
}

const DEFAULT_GLYPH_STROKE_WIDTH = 1.7,
  /* Shared line-art shell: every glyph on the Import screen draws on the same
     24px grid, so only the paths and the stroke weight differ. */
  GlyphSolid = function GlyphSolid(
    propertiesSolid: GlyphProperties,
  ): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        stroke-linecap="round"
        stroke-linejoin="round"
        stroke-width={propertiesSolid.strokeWidth ?? DEFAULT_GLYPH_STROKE_WIDTH}
        viewBox="0 0 24 24"
      >
        {propertiesSolid.children}
      </svg>
    );
  },
  ImportGlyphSolid = function ImportGlyphSolid(): JSX.Element {
    return (
      <GlyphSolid>
        <path d="M12 3v10.5" />
        <path d="m8 9.5 4 4 4-4" />
        <path d="M4 15.5V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3.5" />
      </GlyphSolid>
    );
  },
  ExportGlyphSolid = function ExportGlyphSolid(): JSX.Element {
    return (
      <GlyphSolid>
        <path d="M12 13.5V3" />
        <path d="m8 7 4-4 4 4" />
        <path d="M4 15.5V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3.5" />
      </GlyphSolid>
    );
  },
  ArchiveGlyphSolid = function ArchiveGlyphSolid(): JSX.Element {
    return (
      <GlyphSolid strokeWidth={1.6}>
        <path d="M4 7.5h16v12a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19.5Z" />
        <path d="M3 4h18v3.5H3z" />
        <path d="M10 12h4" />
      </GlyphSolid>
    );
  },
  archiveGlyphsModuleSolid = {
    ArchiveGlyph: ArchiveGlyphSolid,
    ExportGlyph: ExportGlyphSolid,
    ImportGlyph: ImportGlyphSolid,
  };

export default archiveGlyphsModuleSolid;
