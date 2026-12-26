// CSS value parsing shared by the virtualized Showcase grid. The browser
// Resolves the real grid tracks and row heights; these helpers only read the
// Numbers it reports back.

const DEFAULT_COLUMNS = 4,
  DEFAULT_GAP = 16,
  DEFAULT_ROW_HEIGHT = 320,
  DEFAULT_OVERSCAN_ROWS = 2,
  INITIAL_RENDER_ROWS = 3,
  VIRTUALIZE_THRESHOLD = 50,
  CSS_PIXEL_PATTERN = /^(?<pixels>-?\d+(?:\.\d+)?)px$/,
  REPEAT_COUNT_PATTERN = /^repeat\(\s*(?<repeat>\d+)\s*,/,
  WHITESPACE_PATTERN = /\s+/,
  parsePixels = function parsePixels(value: string): number {
    const match = CSS_PIXEL_PATTERN.exec(value.trim()),
      pixels = match?.groups?.pixels;
    if (pixels === undefined) {
      return Number.NaN;
    }
    return Number(pixels);
  },
  parseCssPixels = function parseCssPixels(
    value: string,
    fallback: number,
  ): number {
    const text = value.trim(),
      parsed = parsePixels(text),
      loose = Number(text);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return parsed;
    }
    if (text !== "" && Number.isFinite(loose) && loose >= 0) {
      return loose;
    }
    return fallback;
  },
  repeatCountFor = function repeatCountFor(
    template: string,
  ): number | undefined {
    const repeat = REPEAT_COUNT_PATTERN.exec(template)?.groups?.repeat;
    if (repeat === undefined) {
      return undefined;
    }
    return Number(repeat);
  },
  parseGridColumnCount = function parseGridColumnCount(
    template: string,
  ): number {
    const trimmed = template.trim(),
      repeatCount = repeatCountFor(trimmed);
    if (trimmed === "" || trimmed === "none") {
      return 0;
    }
    if (repeatCount !== undefined) {
      return repeatCount;
    }
    if (trimmed.includes("(")) {
      return 0;
    }
    return trimmed.split(WHITESPACE_PATTERN).filter(Boolean).length;
  },
  countGridRows = function countGridRows(
    itemCount: number,
    columns: number,
  ): number {
    if (columns <= 0 || itemCount <= 0) {
      return 0;
    }
    return Math.ceil(itemCount / columns);
  },
  overscanFor = function overscanFor(rowHeight: number, gap: number): number {
    return DEFAULT_OVERSCAN_ROWS * (rowHeight + gap);
  },
  showcaseGridMetricsModule = {
    DEFAULT_COLUMNS,
    DEFAULT_GAP,
    DEFAULT_ROW_HEIGHT,
    INITIAL_RENDER_ROWS,
    VIRTUALIZE_THRESHOLD,
    countGridRows,
    overscanFor,
    parseCssPixels,
    parseGridColumnCount,
  };

export default showcaseGridMetricsModule;
