import { For } from "solid-js";
import type { JSX } from "@solidjs/web";
import textValue from "./text";

interface HighlightSegment {
  readonly isMatch: boolean;
  readonly piece: string;
}

const matcherCache = new Map<string, RegExp>(),
  cacheLimit = 200,
  escapePattern = function escapePattern(value: string): string {
    return value.replaceAll(/[.*+?^${}()|[\]\\]/gu, (match) => `\\${match}`);
  },
  storeCompiledPattern = function storeCompiledPattern(
    key: string,
    unique: readonly string[],
  ): RegExp {
    if (matcherCache.size >= cacheLimit) {
      matcherCache.clear();
    }
    const compiled = new RegExp(
      `(${unique.map((term) => escapePattern(term)).join("|")})`,
      "giu",
    );
    matcherCache.set(key, compiled);
    return compiled;
  },
  compilePattern = function compilePattern(
    key: string,
    unique: readonly string[],
  ): RegExp {
    const cached = matcherCache.get(key);
    if (cached !== undefined) {
      return cached;
    }
    return storeCompiledPattern(key, unique);
  },
  patternFor = function patternFor(
    terms?: readonly string[],
  ): RegExp | undefined {
    if (terms === undefined || terms.length === 0) {
      return undefined;
    }
    const unique = [...new Set(terms.map(String).filter(Boolean))];
    if (unique.length === 0) {
      return undefined;
    }
    unique.sort((left, right) => right.length - left.length);
    return compilePattern(unique.join("\0"), unique);
  },
  segmentFor = function segmentFor(
    piece: string,
    index: number,
  ): HighlightSegment {
    return { isMatch: index % 2 === 1, piece };
  },
  highlightSegments = function highlightSegments(
    pieces: readonly string[],
  ): JSX.Element {
    const segments = pieces.map((piece, index) => segmentFor(piece, index));
    return (
      <For each={segments}>
        {(segment) => {
          if (segment.isMatch) {
            return <mark>{segment.piece}</mark>;
          }
          return segment.piece;
        }}
      </For>
    );
  },
  highlightPattern = function highlightPattern(
    raw: string,
    pattern: Readonly<RegExp>,
  ): JSX.Element {
    const pieces = raw.split(pattern);
    if (pieces.length === 1) {
      return raw;
    }
    return highlightSegments(pieces);
  },
  highlightTerms = function highlightTerms(
    content: unknown,
    terms?: readonly string[],
  ): JSX.Element {
    const raw = textValue(content ?? ""),
      pattern = patternFor(terms);
    if (pattern === undefined) {
      return raw;
    }
    return highlightPattern(raw, pattern);
  },
  tableCellsHighlightModule = {
    compileHighlightTerms: patternFor,
    highlightTerms,
  };

export default tableCellsHighlightModule;
