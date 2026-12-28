import textValue from "./text";
// Tag name rules shared by every Tag surface: trim and collapse whitespace,
// Compare case-insensitively, and split a pasted comma list into names. The
// Server's `normalize_tag_name` mirrors this; keep the two in step.
const normalizeTag = (value: unknown): string => {
    const returnValue = textValue(value ?? "")
      .replaceAll(/\s+/g, " ")
      .trim();
    return returnValue;
  },
  tagKey = (value: unknown): string => normalizeTag(value).toLowerCase(),
  splitTagInput = (raw: unknown): readonly string[] => {
    const returnValue = textValue(raw ?? "")
      .split(",")
      .map((item) => normalizeTag(item))
      .filter(Boolean);
    return returnValue;
  },
  tagsModule = {
    normalizeTag,
    splitTagInput,
    tagKey,
  };

export default tagsModule;
