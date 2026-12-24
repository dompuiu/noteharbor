import type { Dispatch, SetStateAction } from "react";
import DEFAULT_SUGGESTION_LIMIT from "../lib/tag-suggestions";
import tagsModule from "../lib/tags";

type TagPartAction = "accept" | "continue" | "stop";

interface TagsFieldNotice {
  readonly kind: "duplicate" | "error";
  readonly text: string;
}

interface TagPartOutcome {
  readonly action: TagPartAction;
  readonly notice?: TagsFieldNotice;
}

interface TagCollectContext {
  readonly batchKeys: Readonly<Set<string>>;
  readonly fresh: readonly string[];
  readonly maxLength: number | undefined;
  readonly maxTags: number | undefined;
  readonly selectedKeys: Readonly<ReadonlySet<string>>;
  readonly setNotice: Dispatch<SetStateAction<TagsFieldNotice | undefined>>;
  readonly valueLength: number;
}

interface TagCollectOptions {
  readonly maxLength: number | undefined;
  readonly maxTags: number | undefined;
  readonly selectedKeys: Readonly<ReadonlySet<string>>;
  readonly setNotice: Dispatch<SetStateAction<TagsFieldNotice | undefined>>;
  readonly value: readonly string[];
}

interface RankTagSuggestionsOptions {
  readonly limit?: number;
  readonly query: string;
  readonly selectedKeys: Readonly<ReadonlySet<string>>;
  readonly vocabulary: readonly string[];
}

// Shared tag-suggestion ranking and tag-part validation helpers.
const { normalizeTag } = tagsModule,
  TAG_SEARCH_DEBOUNCE_MS = 250,
  tagNavList = function tagNavList(
    filtered: readonly string[],
    trimmed: string,
    isShowCreate: boolean,
  ): readonly string[] {
    if (isShowCreate) {
      return [...filtered, `__create:${trimmed}`];
    }
    return filtered;
  },
  matchingTagSuggestions = function matchingTagSuggestions(
    pool: readonly string[],
    normalizedQuery: string,
  ): readonly string[] {
    if (!normalizedQuery) {
      return pool;
    }
    return pool.filter((tag) => tag.toLowerCase().includes(normalizedQuery));
  },
  partitionByPrefix = function partitionByPrefix(
    matching: readonly string[],
    normalizedQuery: string,
  ): { readonly contains: string[]; readonly starts: string[] } {
    const starts: string[] = [],
      contains: string[] = [];
    for (const tag of matching) {
      if (tag.toLowerCase().startsWith(normalizedQuery)) {
        starts.push(tag);
      } else {
        contains.push(tag);
      }
    }
    starts.sort((left, right) => Number(left > right) - Number(left < right));
    contains.sort((left, right) => Number(left > right) - Number(left < right));
    return { contains, starts };
  },
  sortTagSuggestions = function sortTagSuggestions(
    matching: readonly string[],
    normalizedQuery: string,
    limit: number,
  ): readonly string[] {
    if (!normalizedQuery) {
      return matching.slice(0, limit);
    }
    const { contains, starts } = partitionByPrefix(matching, normalizedQuery);
    return [...starts, ...contains].slice(0, limit);
  },
  rankTagSuggestions = function rankTagSuggestions({
    limit = DEFAULT_SUGGESTION_LIMIT,
    query,
    selectedKeys,
    vocabulary,
  }: RankTagSuggestionsOptions): readonly string[] {
    const normalizedQuery = normalizeTag(query).toLowerCase(),
      pool = vocabulary
        .map((tag) => normalizeTag(tag))
        .filter(Boolean)
        .filter((tag) => !selectedKeys.has(tag.toLowerCase())),
      matching = matchingTagSuggestions(pool, normalizedQuery);
    return sortTagSuggestions(matching, normalizedQuery, limit);
  },
  tooLongTagNotice = function tooLongTagNotice(
    part: string,
    maxLength: number | undefined,
  ): TagsFieldNotice | undefined {
    if (maxLength === undefined || part.length <= maxLength) {
      return undefined;
    }
    return {
      kind: "error",
      text: `"${part}" is ${part.length}/${maxLength} characters — too long.`,
    };
  },
  duplicateTagNotice = function duplicateTagNotice(
    part: string,
    key: string,
    context: TagCollectContext,
  ): TagsFieldNotice | undefined {
    if (!context.selectedKeys.has(key) && !context.batchKeys.has(key)) {
      return undefined;
    }
    return { kind: "duplicate", text: `"${part}" is already attached.` };
  },
  tagLimitNotice = function tagLimitNotice(
    context: TagCollectContext,
  ): TagsFieldNotice | undefined {
    if (
      context.maxTags === undefined ||
      context.valueLength + context.fresh.length < context.maxTags
    ) {
      return undefined;
    }
    return {
      kind: "error",
      text: `Limit reached — at most ${context.maxTags} tags. Remove one first.`,
    };
  },
  tagLimitOutcome = function tagLimitOutcome(
    context: TagCollectContext,
  ): TagPartOutcome {
    const limitNotice = tagLimitNotice(context);
    if (limitNotice) {
      return { action: "stop", notice: limitNotice };
    }
    return { action: "accept" };
  },
  afterLengthTagOutcome = function afterLengthTagOutcome(
    part: string,
    context: TagCollectContext,
  ): TagPartOutcome {
    const key = part.toLowerCase(),
      duplicateNotice = duplicateTagNotice(part, key, context);
    if (duplicateNotice) {
      return { action: "continue", notice: duplicateNotice };
    }
    return tagLimitOutcome(context);
  },
  tagPartOutcome = function tagPartOutcome(
    part: string,
    context: TagCollectContext,
  ): TagPartOutcome {
    const longNotice = tooLongTagNotice(part, context.maxLength);
    if (longNotice) {
      return { action: "continue", notice: longNotice };
    }
    return afterLengthTagOutcome(part, context);
  },
  processTagPart = function processTagPart(
    part: string,
    context: TagCollectContext,
  ): TagPartAction {
    const outcome = tagPartOutcome(part, context);
    if (outcome.notice) {
      context.setNotice(outcome.notice);
    }
    return outcome.action;
  },
  createTagCollectContext = function createTagCollectContext(
    fresh: readonly string[],
    batchKeys: Readonly<Set<string>>,
    options: TagCollectOptions,
  ): TagCollectContext {
    return {
      batchKeys,
      fresh,
      maxLength: options.maxLength,
      maxTags: options.maxTags,
      selectedKeys: options.selectedKeys,
      setNotice: options.setNotice,
      valueLength: options.value.length,
    };
  },
  addAcceptedTag = function addAcceptedTag(
    action: TagPartAction,
    part: string,
    accept: (part: string) => void,
  ): void {
    if (action === "accept") {
      accept(part);
    }
  },
  collectFreshTagParts = function collectFreshTagParts(
    parts: readonly string[],
    options: TagCollectOptions,
  ): readonly string[] {
    const fresh: string[] = [],
      batchKeys = new Set<string>(),
      context = createTagCollectContext(fresh, batchKeys, options),
      accept = function accept(part: string): void {
        batchKeys.add(part.toLowerCase());
        fresh.push(part);
      };
    for (const part of parts) {
      const action = processTagPart(part, context);
      if (action === "stop") {
        return fresh;
      }
      addAcceptedTag(action, part, accept);
    }
    return fresh;
  },
  placeholderFor = function placeholderFor(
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
    collectFreshTagParts,
    placeholderFor,
    rankTagSuggestions,
    tagNavList,
  };

export default tagsFieldHelpersModule;
