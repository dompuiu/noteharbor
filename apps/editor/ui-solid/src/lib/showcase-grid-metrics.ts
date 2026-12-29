// CSS value parsing shared by the virtualized Showcase grid. The browser
// Resolves the real grid tracks and row heights; these helpers only read the
// Numbers it reports back.

const DEFAULT_COLUMNSSolid = 4,
  DEFAULT_GAPSolid = 16,
  DEFAULT_ROW_HEIGHTSolid = 320,
  DEFAULT_OVERSCAN_ROWSSolid = 4,
  INITIAL_RENDER_ROWSSolid = 3,
  VIRTUALIZE_THRESHOLDSolid = 50,
  CSS_PIXEL_PATTERNSolid = /^(?<pixels>-?\d+(?:\.\d+)?)px$/,
  REPEAT_COUNT_PATTERNSolid = /^repeat\(\s*(?<repeat>\d+)\s*,/,
  WHITESPACE_PATTERNSolid = /\s+/,
  parsePixelsSolid = function parsePixelsSolid(valueSolid: string): number {
    const matchSolid = CSS_PIXEL_PATTERNSolid.exec(valueSolid.trim()),
      pixelsSolid = matchSolid?.groups?.pixels;
    if (pixelsSolid === undefined) {
      return Number.NaN;
    }
    return Number(pixelsSolid);
  },
  parseCssPixelsSolid = function parseCssPixelsSolid(
    valueSolid: string,
    fallbackSolid: number,
  ): number {
    const textSolid = valueSolid.trim(),
      parsedSolid = parsePixelsSolid(textSolid),
      looseSolid = Number(textSolid);
    if (Number.isFinite(parsedSolid) && parsedSolid >= 0) {
      return parsedSolid;
    }
    if (textSolid !== "" && Number.isFinite(looseSolid) && looseSolid >= 0) {
      return looseSolid;
    }
    return fallbackSolid;
  },
  repeatCountForSolid = function repeatCountForSolid(
    templateSolid: string,
  ): number | undefined {
    const repeatSolid =
      REPEAT_COUNT_PATTERNSolid.exec(templateSolid)?.groups?.repeat;
    if (repeatSolid === undefined) {
      return undefined;
    }
    return Number(repeatSolid);
  },
  parseGridColumnCountSolid = function parseGridColumnCountSolid(
    templateSolid: string,
  ): number {
    const trimmedSolid = templateSolid.trim(),
      repeatCountSolid = repeatCountForSolid(trimmedSolid);
    if (trimmedSolid === "" || trimmedSolid === "none") {
      return 0;
    }
    if (repeatCountSolid !== undefined) {
      return repeatCountSolid;
    }
    if (trimmedSolid.includes("(")) {
      return 0;
    }
    return trimmedSolid.split(WHITESPACE_PATTERNSolid).filter(Boolean).length;
  },
  countGridRowsSolid = function countGridRowsSolid(
    itemCountSolid: number,
    columnsSolid: number,
  ): number {
    if (columnsSolid <= 0 || itemCountSolid <= 0) {
      return 0;
    }
    return Math.ceil(itemCountSolid / columnsSolid);
  },
  overscanForSolid = function overscanForSolid(
    rowHeightSolid: number,
    gapSolid: number,
  ): number {
    return DEFAULT_OVERSCAN_ROWSSolid * (rowHeightSolid + gapSolid);
  },
  showcaseGridMetricsModuleSolid = {
    DEFAULT_COLUMNS: DEFAULT_COLUMNSSolid,
    DEFAULT_GAP: DEFAULT_GAPSolid,
    DEFAULT_ROW_HEIGHT: DEFAULT_ROW_HEIGHTSolid,
    INITIAL_RENDER_ROWS: INITIAL_RENDER_ROWSSolid,
    VIRTUALIZE_THRESHOLD: VIRTUALIZE_THRESHOLDSolid,
    countGridRows: countGridRowsSolid,
    overscanFor: overscanForSolid,
    parseCssPixels: parseCssPixelsSolid,
    parseGridColumnCount: parseGridColumnCountSolid,
  };

export default showcaseGridMetricsModuleSolid;
