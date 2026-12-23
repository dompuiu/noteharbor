import type DomainTypes from "../types/domain";
import domTypeGuards from "./dom-guards";

// The class every tag chip wears. The chip plan below measures text with a
// Probe wearing it, so the component that renders chips and the plan that
// Sizes them have to agree on it — it lives here, next to the measurement.
const tableTagClass = "tag table-tag",
  tagChipHorizontalPadding = 16,
  tagMoreChipHorizontalPadding = 14,
  tagListGap = 5,
  tagChipMeasureSafetyMargin = 2,
  tagChipFallbackCharWidth = 8,
  measurementCacheLimit = 500,
  chipWidthCache = new Map<string, number>(),
  tagTextMeasureContext: { current?: CanvasRenderingContext2D } = {},
  createMeasureProbe = function createMeasureProbe(): HTMLButtonElement {
    const probe = document.createElement("button");
    probe.setAttribute("class", tableTagClass);
    probe.style.position = "absolute";
    probe.style.visibility = "hidden";
    probe.style.pointerEvents = "none";
    probe.textContent = "x";
    document.body.append(probe);
    return probe;
  },
  createMeasureContextForProbe = function createMeasureContextForProbe(
    probe: LockedHTMLButtonElement,
  ): CanvasRenderingContext2D | undefined {
    const computed = getComputedStyle(domTypeGuards.requireElement(probe)),
      canvas = document.createElement("canvas"),
      context = canvas.getContext("2d");

    if (context) {
      context.font = `${computed.fontStyle} ${computed.fontWeight} ${computed.fontSize} ${computed.fontFamily}`;
    }

    return context ?? undefined;
  },
  createTagTextMeasureContext = function createTagTextMeasureContext():
    | CanvasRenderingContext2D
    | undefined {
    const probe = createMeasureProbe();
    {
      const context = createMeasureContextForProbe(probe);
      probe.remove();
      return context;
    }
  },
  getTagTextMeasureContext = function getTagTextMeasureContext():
    | CanvasRenderingContext2D
    | undefined {
    if (tagTextMeasureContext.current || typeof document === "undefined") {
      return tagTextMeasureContext.current;
    }

    tagTextMeasureContext.current = createTagTextMeasureContext();
    return tagTextMeasureContext.current;
  },
  computeTagChipWidth = function computeTagChipWidth(
    text: string,
    horizontalPadding: number,
  ): number {
    const context = getTagTextMeasureContext();
    if (context) {
      return (
        Math.ceil(context.measureText(text).width) +
        horizontalPadding +
        tagChipMeasureSafetyMargin
      );
    }

    return text.length * tagChipFallbackCharWidth + horizontalPadding;
  },
  storeChipWidth = function storeChipWidth(
    cacheKey: string,
    width: number,
  ): void {
    if (chipWidthCache.size >= measurementCacheLimit) {
      chipWidthCache.clear();
    }

    chipWidthCache.set(cacheKey, width);
  },
  // Text measurement is the expensive part of a chip plan, and the same tag
  // Names repeat across rows. Cache the widths in a bounded map so a screen of
  // Notes with many shared tags measures each name and padding pair once.
  measureTagChipWidth = function measureTagChipWidth(
    text: string,
    horizontalPadding = tagChipHorizontalPadding,
  ): number {
    const cacheKey = `${horizontalPadding}:${text}`,
      cached = chipWidthCache.get(cacheKey);

    if (cached !== undefined) {
      return cached;
    }

    {
      const width = computeTagChipWidth(text, horizontalPadding);
      storeChipWidth(cacheKey, width);
      return width;
    }
  },
  totalChipRowWidth = function totalChipRowWidth(
    chipWidths: readonly number[],
  ): number {
    let fullWidth = 0;
    for (const [index, width] of chipWidths.entries()) {
      fullWidth += width;
      if (index > 0) {
        fullWidth += tagListGap;
      }
    }
    return fullWidth;
  },
  rowWidthForVisibleCount = function rowWidthForVisibleCount(
    chipWidths: readonly number[],
    visibleCount: number,
  ): number {
    const hiddenCount = chipWidths.length - visibleCount;
    let width = measureTagChipWidth(
      `+${hiddenCount}`,
      tagMoreChipHorizontalPadding,
    );

    for (let index = 0; index < visibleCount; index += 1) {
      width += chipWidths[index] + tagListGap;
    }

    return width;
  },
  findVisibleTagCount = function findVisibleTagCount(
    chipWidths: readonly number[],
    availableWidth: number,
  ): number {
    for (
      let visibleCount = chipWidths.length - 1;
      visibleCount >= 0;
      visibleCount -= 1
    ) {
      // At visibleCount 0 we always accept, so the "+N" counter is never
      // Itself pushed out of view with no indicator left behind.
      if (
        rowWidthForVisibleCount(chipWidths, visibleCount) <= availableWidth ||
        visibleCount === 0
      ) {
        return visibleCount;
      }
    }

    // Unreachable: the loop always returns at visibleCount 0.
    return 0;
  },
  computeVisibleTagPlan = function computeVisibleTagPlan(
    tags: readonly DomainTypes.Tag[],
    availableWidth: number,
  ): {
    visibleTags: readonly DomainTypes.Tag[];
    hiddenTags: readonly DomainTypes.Tag[];
  } {
    if (tags.length === 0) {
      return { hiddenTags: [], visibleTags: [] };
    }

    if (!Number.isFinite(availableWidth) || availableWidth <= 0) {
      return { hiddenTags: [], visibleTags: [...tags] };
    }

    const chipWidths = tags.map((tag) => measureTagChipWidth(tag.name));
    if (totalChipRowWidth(chipWidths) <= availableWidth) {
      return { hiddenTags: [], visibleTags: [...tags] };
    }

    {
      const visibleCount = findVisibleTagCount(chipWidths, availableWidth);
      return {
        hiddenTags: tags.slice(visibleCount),
        visibleTags: tags.slice(0, visibleCount),
      };
    }
  },
  tagChipPlanModule = {
    computeVisibleTagPlan,
    tableTagClass,
  };

export default tagChipPlanModule;
