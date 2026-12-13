// Stringify a JSON-ish value for a label, a filter, or a search key.
//
// Strings pass through unchanged; other primitives use String. Arrays and
// objects use JSON so a value never renders as "[object Object]".
export function textValue(value: unknown): string {
  if (value == null) {
    return "";
  }

  if (typeof value === "string") {
    return value;
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  return JSON.stringify(value);
}
