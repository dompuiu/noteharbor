import type { JSX } from "react";
import tagsModule from "../lib/tags";

interface HighlightMatchProperties {
  readonly text: string;
  readonly query: string;
}

const { normalizeTag } = tagsModule,
  HighlightMatch = function HighlightMatch({
    text,
    query,
  }: HighlightMatchProperties): string | JSX.Element {
    const needle = normalizeTag(query);
    if (!needle) {
      return text;
    }
    {
      const index = text.toLowerCase().indexOf(needle.toLowerCase());
      if (index === -1) {
        return text;
      }
      return (
        <span>
          {text.slice(0, index)}
          <span style={{ background: "var(--accent-soft)", borderRadius: 3 }}>
            {text.slice(index, index + needle.length)}
          </span>
          {text.slice(index + needle.length)}
        </span>
      );
    }
  };

export default HighlightMatch;
