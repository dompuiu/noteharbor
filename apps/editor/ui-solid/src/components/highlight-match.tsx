/* oxlint-disable eslint/max-lines-per-function -- Component markup and controller setup keep the DOM contract and handlers together. */
import { Show, createMemo } from "solid-js";
import type { JSX } from "@solidjs/web";
import tagsModule from "../lib/tags";

interface HighlightMatchProperties {
  readonly query: string;
  readonly text: string;
}

interface HighlightMatchParts {
  readonly after: string;
  readonly before: string;
  readonly match: string;
}

const { normalizeTag } = tagsModule,
  findHighlightParts = function findHighlightParts(
    text: string,
    query: string,
  ): HighlightMatchParts | undefined {
    const needle = normalizeTag(query),
      index = text.toLowerCase().indexOf(needle.toLowerCase());
    if (!needle || index === -1) {
      return undefined;
    }
    return {
      after: text.slice(index + needle.length),
      before: text.slice(0, index),
      match: text.slice(index, index + needle.length),
    };
  },
  HighlightMatch = function HighlightMatch(
    properties: HighlightMatchProperties,
  ): JSX.Element {
    const parts = createMemo(() =>
      findHighlightParts(properties.text, properties.query),
    );
    return (
      <Show when={parts()} fallback={properties.text}>
        {(current) => {
          const highlighted = (
            <span>
              {current().before}
              <span
                style={{
                  background: "var(--accent-soft)",
                  "border-radius": "3px",
                }}
              >
                {current().match}
              </span>
              {current().after}
            </span>
          );
          return highlighted;
        }}
      </Show>
    );
  };

export default HighlightMatch;
