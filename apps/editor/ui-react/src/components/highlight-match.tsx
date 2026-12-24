import type { JSX } from "react";
import tagsModule from "../lib/tags";

interface HighlightMatchProperties {
  readonly text: string;
  readonly query: string;
}

interface HighlightedTextProperties {
  readonly text: string;
}

const { normalizeTag } = tagsModule,
  HighlightedText = function HighlightedText({
    text,
  }: HighlightedTextProperties): JSX.Element {
    return (
      <span style={{ background: "var(--accent-soft)", borderRadius: 3 }}>
        {text}
      </span>
    );
  },
  HighlightMatch = function HighlightMatch({
    text,
    query,
  }: HighlightMatchProperties): string | JSX.Element {
    const needle = normalizeTag(query),
      index = text.toLowerCase().indexOf(needle.toLowerCase());
    if (!needle || index === -1) {
      return text;
    }
    return (
      <span>
        {text.slice(0, index)}
        <HighlightedText text={text.slice(index, index + needle.length)} />
        {text.slice(index + needle.length)}
      </span>
    );
  };

export default HighlightMatch;
