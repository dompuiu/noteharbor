import type { JSX } from "react";

interface TagsFieldLabelProperties {
  readonly inputId: string;
  readonly label: string | undefined;
  readonly maxTags: number | undefined;
  readonly value: readonly string[];
}

const TagsFieldLabel = function TagsFieldLabel({
  inputId,
  label,
  maxTags,
  value,
}: TagsFieldLabelProperties): JSX.Element | undefined {
  if (label === undefined || label === "") {
    return undefined;
  }
  return (
    <label
      htmlFor={inputId}
      style={{
        display: "block",
        fontWeight: 700,
        marginBottom: 6,
      }}
    >
      {label}
      {value.length > 0 &&
        maxTags !== undefined &&
        ` · ${value.length}/${maxTags}`}
    </label>
  );
};

export default TagsFieldLabel;
