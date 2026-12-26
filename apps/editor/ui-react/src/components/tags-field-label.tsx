"use no memo";

import type { CSSProperties, JSX } from "react";

interface TagsFieldLabelProperties {
  readonly inputId: string;
  readonly label: string | undefined;
  readonly maxTags: number | undefined;
  readonly value: readonly string[];
}

const LABEL_STYLE: CSSProperties = {
    display: "block",
    fontWeight: 700,
    marginBottom: 6,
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
  TagsFieldLabel = function TagsFieldLabel({
    inputId,
    label,
    maxTags,
    value,
  }: TagsFieldLabelProperties): JSX.Element | undefined {
    if (label === undefined || label === "") {
      return undefined;
    }
    return (
      <label htmlFor={inputId} style={LABEL_STYLE}>
        {tagLabelText(label, value.length, maxTags)}
      </label>
    );
  };

export default TagsFieldLabel;
