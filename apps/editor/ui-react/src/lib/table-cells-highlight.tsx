import type { ReactNode } from "react";
import textValue from "./text";

const highlightPatternCacheLimit = 200,
  // A filter query is one set of terms, and every visible row marks it in every
  // Cell that matched. Compiling the expression per cell is the expensive part,
  // So compiled patterns are kept here, bounded, and shared by every cell of
  // The same query. Insertion order is the eviction order: a cleared cache only
  // Costs a recompile on the next row.
  highlightPatternCache = new Map<string, RegExp>(),
  escapeRegExp = function escapeRegExp(value: string): string {
    return value.replaceAll(
      /[.*+?^${}()|[\]\\]/g,
      (character) => `\\${character}`,
    );
  },
  storeHighlightPattern = function storeHighlightPattern(
    needles: readonly string[],
    cacheKey: string,
  ): RegExp {
    const pattern = new RegExp(
      `(${needles.map((needle) => escapeRegExp(needle)).join("|")})`,
      "gi",
    );
    if (highlightPatternCache.size >= highlightPatternCacheLimit) {
      highlightPatternCache.clear();
    }
    highlightPatternCache.set(cacheKey, pattern);
    return pattern;
  },
  buildHighlightPattern = function buildHighlightPattern(
    needles: readonly string[],
  ): RegExp {
    const cacheKey = needles.join("\0"),
      cached = highlightPatternCache.get(cacheKey);
    if (cached) {
      return cached;
    }
    return storeHighlightPattern(needles, cacheKey);
  },
  // The matcher for a query, or undefined when there is nothing to mark — the empty
  // Case returns before any allocation so an unfiltered table pays nothing.
  compileHighlightTerms = function compileHighlightTerms(
    terms?: readonly string[],
  ): RegExp | undefined {
    const needles = [...new Set((terms ?? []).filter(Boolean).map(String))];
    needles.sort((left, right) => right.length - left.length);
    if (needles.length === 0) {
      return undefined;
    }
    return buildHighlightPattern(needles);
  },
  highlightParts = function highlightParts(
    parts: readonly string[],
  ): ReactNode[] {
    return parts.map((part, index) => {
      if (index % 2 === 1) {
        return <mark key={index}>{part}</mark>;
      }
      return part;
    });
  },
  // Marks the terms a row matched, so a result set explains itself instead of
  // Leaving the collector to guess which field matched. The row model memoizes
  // The marks and the compiled matcher, so this runs when a filter changes rather
  // Than on every parent commit.
  highlightTerms = function highlightTerms(
    text: unknown,
    terms?: readonly string[],
  ): ReactNode {
    const raw = textValue(text ?? ""),
      pattern = compileHighlightTerms(terms);
    if (!pattern) {
      return raw;
    }
    {
      const parts = raw.split(pattern);
      if (parts.length === 1) {
        return raw;
      }
      return highlightParts(parts);
    }
  },
  tableCellsHighlightModule = {
    compileHighlightTerms,
    highlightTerms,
  };

export default tableCellsHighlightModule;
