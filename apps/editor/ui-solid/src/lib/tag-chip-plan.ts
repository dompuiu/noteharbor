import type DomainTypes from "../types/domain";

interface TagPlan {
  readonly hiddenTags: readonly DomainTypes.Tag[];
  readonly visibleTags: readonly DomainTypes.Tag[];
}

interface TextContextState {
  context: CanvasRenderingContext2D | undefined;
  hasProbed: boolean;
}

const tagClass = "tag table-tag",
  CHIP_PAD = 16,
  MORE_PAD = 14,
  GAP = 5,
  SAFETY = 2,
  FALLBACK_CHAR = 8,
  LIMIT = 500,
  widths = new Map<string, number>(),
  contextState: TextContextState = { context: undefined, hasProbed: false },
  createTextProbe = function createTextProbe(): HTMLButtonElement {
    const probe = document.createElement("button");
    probe.setAttribute("class", tagClass);
    probe.style.position = "absolute";
    probe.style.visibility = "hidden";
    probe.style.pointerEvents = "none";
    probe.textContent = "x";
    document.body.append(probe);
    return probe;
  },
  probeContext = function probeContext(): CanvasRenderingContext2D | undefined {
    const probe = createTextProbe(),
      style = getComputedStyle(probe),
      canvas = document.createElement("canvas"),
      found = canvas.getContext("2d"),
      context = found ?? undefined;
    if (context !== undefined) {
      context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    }
    probe.remove();
    return context;
  },
  textContext = function textContext(): CanvasRenderingContext2D | undefined {
    if (contextState.context !== undefined) {
      return contextState.context;
    }
    if (!contextState.hasProbed && typeof document === "undefined") {
      return undefined;
    }
    contextState.context = probeContext();
    contextState.hasProbed = true;
    return contextState.context;
  },
  measureUncached = function measureUncached(
    name: string,
    padding: number,
  ): number {
    const context = textContext();
    if (context === undefined) {
      return name.length * FALLBACK_CHAR + padding;
    }
    return Math.ceil(context.measureText(name).width) + padding + SAFETY;
  },
  storeWidth = function storeWidth(key: string, width: number): number {
    if (widths.size >= LIMIT) {
      widths.clear();
    }
    widths.set(key, width);
    return width;
  },
  measure = function measure(name: string, padding: number): number {
    const key = `${String(padding)}:${name}`,
      cached = widths.get(key);
    if (cached !== undefined) {
      return cached;
    }
    return storeWidth(key, measureUncached(name, padding));
  },
  tagPlan = function tagPlan(
    tags: readonly DomainTypes.Tag[],
    count: number,
  ): TagPlan {
    return {
      hiddenTags: tags.slice(count),
      visibleTags: tags.slice(0, count),
    };
  },
  fullTagWidth = function fullTagWidth(chipWidths: readonly number[]): number {
    let total = 0;
    for (const [index, width] of chipWidths.entries()) {
      if (index > 0) {
        total += GAP;
      }
      total += width;
    }
    return total;
  },
  rowWidthFor = function rowWidthFor(
    chipWidths: readonly number[],
    count: number,
  ): number {
    const hidden = chipWidths.length - count;
    let row = measure(`+${String(hidden)}`, MORE_PAD);
    for (let index = 0; index < count; index += 1) {
      row += chipWidths[index] + GAP;
    }
    return row;
  },
  fitPlan = function fitPlan(
    tags: readonly DomainTypes.Tag[],
    chipWidths: readonly number[],
    availableWidth: number,
  ): TagPlan {
    let count = tags.length - 1;
    for (;;) {
      if (rowWidthFor(chipWidths, count) <= availableWidth || count === 0) {
        return tagPlan(tags, count);
      }
      count -= 1;
    }
  },
  planFor = function planFor(
    tags: readonly DomainTypes.Tag[],
    availableWidth: number,
  ): TagPlan {
    if (
      tags.length === 0 ||
      !Number.isFinite(availableWidth) ||
      availableWidth <= 0
    ) {
      return tagPlan(tags, tags.length);
    }
    const chipWidths = tags.map((tag) => measure(tag.name, CHIP_PAD));
    if (fullTagWidth(chipWidths) <= availableWidth) {
      return tagPlan(tags, tags.length);
    }
    return fitPlan(tags, chipWidths, availableWidth);
  },
  tagChipPlanModule = {
    computeVisibleTagPlan: planFor,
    tableTagClass: tagClass,
  };

export default tagChipPlanModule;
