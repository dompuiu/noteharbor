// Stringify a JSON-ish value for a label, a filter, or a search key.
//
// Strings pass through unchanged; other primitives use String. Arrays and
// Objects use JSON so a value never renders as "[object Object]".
const textValue = function textValue(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }

  if (typeof value === "string") {
    return value;
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  return JSON.stringify(value);
};

export default textValue;
