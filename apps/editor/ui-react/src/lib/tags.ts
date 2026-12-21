import textValue from "./text";
// Tag name rules shared by every Tag surface: trim and collapse whitespace,
// Compare case-insensitively, and split a pasted comma list into names. The
// Server's `normalize_tag_name` mirrors this; keep the two in step.
const normalizeTag = (value: unknown): string =>
    textValue(value ?? "")
      .replaceAll(/\s+/g, " ")
      .trim(),
  tagKey = (value: unknown): string => normalizeTag(value).toLowerCase(),
  splitTagInput = (raw: unknown): string[] =>
    textValue(raw ?? "")
      .split(",")
      .map((item) => normalizeTag(item))
      .filter(Boolean),
  tagsModule = {
    normalizeTag,
    splitTagInput,
    tagKey,
  };

export default tagsModule;
