import DEFAULT_SUGGESTION_LIMIT from "../lib/tag-suggestions";
import tagsModule from "../lib/tags";

type TagPartDecision = "accept" | "continue" | "stop";

interface TagsFieldNotice {
  readonly kind: "duplicate" | "error";
  readonly text: string;
}

interface TagPartResult {
  readonly decision: TagPartDecision;
  readonly notice?: TagsFieldNotice;
}

interface TagContext {
  readonly batchKeySet: Readonly<Set<string>>;
  readonly accepted: readonly string[];
  readonly lengthLimit: number | undefined;
  readonly tagLimit: number | undefined;
  readonly chosenKeys: Readonly<ReadonlySet<string>>;
  readonly reportNotice: (notice: TagsFieldNotice | undefined) => void;
  readonly valueCount: number;
}

interface TagCollectSettings {
  readonly lengthLimit: number | undefined;
  readonly tagLimit: number | undefined;
  readonly chosenKeys: Readonly<ReadonlySet<string>>;
  readonly reportNotice: (notice: TagsFieldNotice | undefined) => void;
  readonly currentTags: readonly string[];
}

interface RankSettings {
  readonly maxResults?: number;
  readonly rawQuery: string;
  readonly chosenKeys: Readonly<ReadonlySet<string>>;
  readonly allTags: readonly string[];
}

// Shared tag-suggestion ranking and tag-part validation helpers.
const { normalizeTag } = tagsModule,
  TAG_SEARCH_DEBOUNCE_MS = 250,
  appendCreateOption = function appendCreateOption(
    baseList: readonly string[],
    trimmedQuery: string,
    shouldIncludeCreate: boolean,
  ): readonly string[] {
    if (shouldIncludeCreate) {
      return [...baseList, `__create:${trimmedQuery}`];
    }
    return baseList;
  },
  filterSuggestions = function filterSuggestions(
    suggestions: readonly string[],
    normalizedQuery: string,
  ): readonly string[] {
    if (!normalizedQuery) {
      return suggestions;
    }
    return suggestions.filter((candidate) =>
      candidate.toLowerCase().includes(normalizedQuery),
    );
  },
  compareText = function compareText(first: string, second: string): number {
    return Number(first > second) - Number(first < second);
  },
  splitByPrefix = function splitByPrefix(
    matches: readonly string[],
    normalizedQuery: string,
  ): { readonly contains: string[]; readonly starts: string[] } {
    const starts: string[] = [],
      contains: string[] = [];
    for (const candidate of matches) {
      if (candidate.toLowerCase().startsWith(normalizedQuery)) {
        starts.push(candidate);
      } else {
        contains.push(candidate);
      }
    }
    starts.sort((first, second) => compareText(first, second));
    contains.sort((first, second) => compareText(first, second));
    return { contains, starts };
  },
  orderSuggestions = function orderSuggestions(
    matches: readonly string[],
    normalizedQuery: string,
    cap: number,
  ): readonly string[] {
    if (!normalizedQuery) {
      return matches.slice(0, cap);
    }
    const { contains, starts } = splitByPrefix(matches, normalizedQuery);
    return [...starts, ...contains].slice(0, cap);
  },
  rankSuggestions = function rankSuggestions({
    maxResults = DEFAULT_SUGGESTION_LIMIT,
    rawQuery,
    chosenKeys,
    allTags,
  }: RankSettings): readonly string[] {
    const normalized = normalizeTag(rawQuery).toLowerCase(),
      cleanedPool = allTags
        .map((candidate) => normalizeTag(candidate))
        .filter(Boolean)
        .filter((candidate) => !chosenKeys.has(candidate.toLowerCase())),
      matches = filterSuggestions(cleanedPool, normalized);
    return orderSuggestions(matches, normalized, maxResults);
  },
  checkTooLong = function checkTooLong(
    piece: string,
    lengthLimit: number | undefined,
  ): TagsFieldNotice | undefined {
    if (lengthLimit === undefined || piece.length <= lengthLimit) {
      return undefined;
    }
    return {
      kind: "error",
      text: `"${piece}" is ${piece.length}/${lengthLimit} characters — too long.`,
    };
  },
  checkDuplicate = function checkDuplicate(
    piece: string,
    key: string,
    context: TagContext,
  ): TagsFieldNotice | undefined {
    if (!context.chosenKeys.has(key) && !context.batchKeySet.has(key)) {
      return undefined;
    }
    return { kind: "duplicate", text: `"${piece}" is already attached.` };
  },
  checkLimit = function checkLimit(
    context: TagContext,
  ): TagsFieldNotice | undefined {
    if (
      context.tagLimit === undefined ||
      context.valueCount + context.accepted.length < context.tagLimit
    ) {
      return undefined;
    }
    return {
      kind: "error",
      text: `Limit reached — at most ${context.tagLimit} tags. Remove one first.`,
    };
  },
  outcomeAtLimit = function outcomeAtLimit(context: TagContext): TagPartResult {
    const limitNotice = checkLimit(context);
    if (limitNotice) {
      return { decision: "stop", notice: limitNotice };
    }
    return { decision: "accept" };
  },
  outcomeAfterLength = function outcomeAfterLength(
    piece: string,
    context: TagContext,
  ): TagPartResult {
    const key = piece.toLowerCase(),
      duplicateNotice = checkDuplicate(piece, key, context);
    if (duplicateNotice) {
      return { decision: "continue", notice: duplicateNotice };
    }
    return outcomeAtLimit(context);
  },
  outcomeForPart = function outcomeForPart(
    piece: string,
    context: TagContext,
  ): TagPartResult {
    const lengthNotice = checkTooLong(piece, context.lengthLimit);
    if (lengthNotice) {
      return { decision: "continue", notice: lengthNotice };
    }
    return outcomeAfterLength(piece, context);
  },
  processPart = function processPart(
    piece: string,
    context: TagContext,
  ): TagPartDecision {
    const result = outcomeForPart(piece, context);
    if (result.notice) {
      context.reportNotice(result.notice);
    }
    return result.decision;
  },
  makeContext = function makeContext(
    accepted: readonly string[],
    batchKeySet: Readonly<Set<string>>,
    settings: TagCollectSettings,
  ): TagContext {
    return {
      accepted,
      batchKeySet,
      chosenKeys: settings.chosenKeys,
      lengthLimit: settings.lengthLimit,
      reportNotice: settings.reportNotice,
      tagLimit: settings.tagLimit,
      valueCount: settings.currentTags.length,
    };
  },
  recordAccepted = function recordAccepted(
    decision: TagPartDecision,
    piece: string,
    accept: (piece: string) => void,
  ): void {
    if (decision === "accept") {
      accept(piece);
    }
  },
  gatherFreshParts = function gatherFreshParts(
    pieces: readonly string[],
    settings: TagCollectSettings,
  ): readonly string[] {
    const accepted: string[] = [],
      batchKeySet = new Set<string>(),
      context = makeContext(accepted, batchKeySet, settings),
      accept = function accept(piece: string): void {
        batchKeySet.add(piece.toLowerCase());
        accepted.push(piece);
      };
    for (const piece of pieces) {
      const decision = processPart(piece, context);
      if (decision === "stop") {
        return accepted;
      }
      recordAccepted(decision, piece, accept);
    }
    return accepted;
  },
  placeholderText = function placeholderText(
    hasValue: boolean,
    placeholder: string,
  ): string {
    if (hasValue) {
      return "";
    }
    return placeholder;
  },
  tagsFieldHelpersModule = {
    TAG_SEARCH_DEBOUNCE_MS,
    collectFreshTagParts: gatherFreshParts,
    placeholderFor: placeholderText,
    rankTagSuggestions: rankSuggestions,
    tagNavList: appendCreateOption,
  };

// eslint-disable-next-line import/no-named-export -- Named types are shared by the tags field modules.
export type { TagsFieldNotice };
export default tagsFieldHelpersModule;
