import textValue from "./text";
// Tag name rules shared by every Tag surface: trim and collapse whitespace,
// Compare case-insensitively, and split a pasted comma list into names. The
// Server's `normalize_tag_name` mirrors this; keep the two in step.
const normalizeTag = function normalizeTag(value: unknown): string {
    const normalized = textValue(value ?? "")
      .replaceAll(/\s+/g, " ")
      .trim();
    return normalized;
  },
  tagKey = function tagKey(value: unknown): string {
    return normalizeTag(value).toLowerCase();
  },
  splitTagInput = function splitTagInput(raw: unknown): readonly string[] {
    const parts = textValue(raw ?? "")
      .split(",")
      .map((item) => normalizeTag(item));
    return parts.filter((part) => part.length > 0);
  },
  tagsModule = {
    normalizeTag,
    splitTagInput,
    tagKey,
  };

export default tagsModule;
