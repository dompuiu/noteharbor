import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";

interface TagsFieldLabelProperties {
  readonly inputId: string;
  readonly label: string | undefined;
  readonly maxTags: number | undefined;
  readonly value: readonly string[];
}

const LABEL_STYLE: JSX.CSSProperties = {
    display: "block",
    "font-weight": "700",
    "margin-bottom": "6px",
  },
  tagLabelText = function tagLabelText(
    label: string,
    valueLength: number,
    maxTags: number | undefined,
  ): string {
    if (valueLength === 0 || maxTags === undefined) {
      return label;
    }
    return `${label} · ${valueLength}/${maxTags}`;
  },
  TagsFieldLabel = function TagsFieldLabel(
    properties: TagsFieldLabelProperties,
  ): JSX.Element {
    return (
      <Show when={properties.label !== undefined && properties.label !== ""}>
        <label for={properties.inputId} style={LABEL_STYLE}>
          {tagLabelText(
            properties.label ?? "",
            properties.value.length,
            properties.maxTags,
          )}
        </label>
      </Show>
    );
  };

export default TagsFieldLabel;
