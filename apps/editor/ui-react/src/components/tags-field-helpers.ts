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
  sortTagSuggestions = function sortTagSuggestions(
    matching: readonly string[],
    normalizedQuery: string,
    limit: number,
  ): readonly string[] {
    if (!normalizedQuery) {
      return matching.slice(0, limit);
    }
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
  tagPartOutcome = function tagPartOutcome(
    part: string,
    context: TagCollectContext,
  ): TagPartOutcome {
    const key = part.toLowerCase();
    if (context.maxLength !== undefined && part.length > context.maxLength) {
      return {
        action: "continue",
        notice: {
          kind: "error",
          text: `"${part}" is ${part.length}/${context.maxLength} characters — too long.`,
        },
      };
    }
    if (context.selectedKeys.has(key) || context.batchKeys.has(key)) {
      return {
        action: "continue",
        notice: {
          kind: "duplicate",
          text: `"${part}" is already attached.`,
        },
      };
    }
    if (
      context.maxTags !== undefined &&
      context.valueLength + context.fresh.length >= context.maxTags
    ) {
      return {
        action: "stop",
        notice: {
          kind: "error",
          text: `Limit reached — at most ${context.maxTags} tags. Remove one first.`,
        },
      };
    }
    return { action: "accept" };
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
  collectFreshTagParts = function collectFreshTagParts(
    parts: readonly string[],
    options: TagCollectOptions,
  ): readonly string[] {
    const fresh: string[] = [],
      batchKeys = new Set<string>(),
      context: TagCollectContext = {
        batchKeys,
        fresh,
        maxLength: options.maxLength,
        maxTags: options.maxTags,
        selectedKeys: options.selectedKeys,
        setNotice: options.setNotice,
        valueLength: options.value.length,
      },
      shouldAcceptPart = function shouldAcceptPart(part: string): boolean {
        const action = processTagPart(part, context);
        if (action === "stop") {
          return false;
        }
        if (action === "accept") {
          batchKeys.add(part.toLowerCase());
          fresh.push(part);
        }
        return true;
      };
    for (const part of parts) {
      if (!shouldAcceptPart(part)) {
        break;
      }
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
