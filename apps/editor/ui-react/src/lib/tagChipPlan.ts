import type { Tag } from "../types/domain";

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
  getTagTextMeasureContext =
    function getTagTextMeasureContext(): CanvasRenderingContext2D | null {
      if (tagTextMeasureContext || typeof document === "undefined") {
        return tagTextMeasureContext;
      }

      const probe = document.createElement("button");
      probe.className = tableTagClass;
      probe.style.position = "absolute";
      probe.style.visibility = "hidden";
      probe.style.pointerEvents = "none";
      probe.textContent = "x";
      document.body.append(probe);
      {
        const computed = window.getComputedStyle(probe),
          canvas = document.createElement("canvas"),
          context = canvas.getContext("2d");

        if (context) {
          context.font = `${computed.fontStyle} ${computed.fontWeight} ${computed.fontSize} ${computed.fontFamily}`;
        }

        probe.remove();

        tagTextMeasureContext = context;
      }
      return tagTextMeasureContext;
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

    if (cached != null) {
      return cached;
    }

    {
      const context = getTagTextMeasureContext();
      let width;
      if (context) {
        width =
          Math.ceil(context.measureText(text).width) +
          horizontalPadding +
          tagChipMeasureSafetyMargin;
      } else {
        width = text.length * tagChipFallbackCharWidth + horizontalPadding;
      }

      if (chipWidthCache.size >= measurementCacheLimit) {
        chipWidthCache.clear();
      }

      chipWidthCache.set(cacheKey, width);
      return width;
    }
  },
  computeVisibleTagPlan = function computeVisibleTagPlan(
    tags: Tag[],
    availableWidth: number,
  ): { visibleTags: Tag[]; hiddenTags: Tag[] } {
    if (tags.length === 0) {
      return { hiddenTags: [], visibleTags: [] };
    }

    if (!Number.isFinite(availableWidth) || availableWidth <= 0) {
      return { hiddenTags: [], visibleTags: tags };
    }

    const chipWidths = tags.map((tag) => measureTagChipWidth(tag.name));
    let fullWidth = 0;
    for (const [index, width] of chipWidths.entries()) {
      fullWidth += width;
      if (index > 0) {
        fullWidth += tagListGap;
      }
    }

    if (fullWidth <= availableWidth) {
      return { hiddenTags: [], visibleTags: tags };
    }

    for (
      let visibleCount = tags.length - 1;
      visibleCount >= 0;
      visibleCount -= 1
    ) {
      const hiddenCount = tags.length - visibleCount;
      let width = measureTagChipWidth(
        `+${hiddenCount}`,
        tagMoreChipHorizontalPadding,
      );

      for (let i = 0; i < visibleCount; i += 1) {
        width += chipWidths[i] + tagListGap;
      }

      // At visibleCount 0 we always accept, so the "+N" counter is never
      // Itself pushed out of view with no indicator left behind.
      if (width <= availableWidth || visibleCount === 0) {
        return {
          hiddenTags: tags.slice(visibleCount),
          visibleTags: tags.slice(0, visibleCount),
        };
      }
    }

    // Unreachable: the loop always returns at visibleCount 0.
    return { hiddenTags: tags, visibleTags: [] };
  };
export { tableTagClass };

let tagTextMeasureContext: CanvasRenderingContext2D | null = null;

export { computeVisibleTagPlan };
