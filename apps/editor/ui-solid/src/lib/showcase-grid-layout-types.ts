/* oxlint-disable eslint/capitalized-comments, unicorn-js/no-adjacent-block-comments -- The showcase-grid-layout-types module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
/* jscpd:ignore-start */
interface GridGeometry {
  readonly columns: number;
  readonly gap: number;
}

interface GridViewport {
  readonly clientHeight: number;
  readonly gridContentTop: number;
  readonly localBottom: number;
  readonly localTop: number;
  readonly scrollTop: number;
  readonly scroller: LockedHTMLElement | undefined;
}

interface HeightLookup {
  readonly get: (row: number) => number | undefined;
}

interface RowStartOptions {
  readonly columns: number;
  readonly defaultHeight: number;
  readonly gap: number;
  readonly heights: HeightLookup;
  readonly itemCount: number;
}

interface RowStartLayout {
  readonly rowCount: number;
  readonly starts: readonly number[];
}

interface RowWindowOptions {
  readonly gap: number;
  readonly overscanPx: number;
  readonly rowCount: number;
  readonly starts: readonly number[];
  readonly viewportBottom: number;
  readonly viewportTop: number;
}

interface RowWindow {
  readonly bottomSpacerHeight: number;
  readonly endRow: number;
  readonly startRow: number;
  readonly topSpacerHeight: number;
}

interface RowRange {
  readonly endRow: number;
  readonly startRow: number;
}

interface RowContext {
  readonly gap: number;
  readonly rowCount: number;
  readonly starts: readonly number[];
}

interface ForcedRowOptions {
  readonly forcedRow: number | undefined;
  readonly gap: number;
  readonly rowCount: number;
  readonly starts: readonly number[];
  readonly windowRange: RowWindow;
}

interface WindowBuildOptions extends RowStartOptions {
  readonly forcedRow: number | undefined;
  readonly overscanPx: number;
  readonly viewportBottom: number;
  readonly viewportTop: number;
}

interface WindowState {
  readonly bottomSpacerHeight: number;
  readonly columns: number;
  readonly endIndex: number;
  readonly endRow: number;
  readonly gap: number;
  readonly startIndex: number;
  readonly startRow: number;
  readonly topSpacerHeight: number;
}

export default interface ShowcaseGridLayoutTypes {
  readonly GridGeometry: GridGeometry;
  readonly GridViewport: GridViewport;
  readonly HeightLookup: HeightLookup;
  readonly RowStartOptions: RowStartOptions;
  readonly RowStartLayout: RowStartLayout;
  readonly RowWindowOptions: RowWindowOptions;
  readonly RowWindow: RowWindow;
  readonly RowRange: RowRange;
  readonly RowContext: RowContext;
  readonly ForcedRowOptions: ForcedRowOptions;
  readonly WindowBuildOptions: WindowBuildOptions;
  readonly WindowState: WindowState;
}
/* jscpd:ignore-end */
