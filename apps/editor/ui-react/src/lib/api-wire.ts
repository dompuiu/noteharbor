// The server serializes Rust Option<T> as JSON null. UI shapes carry
// Undefined instead, so every JSON response crosses this boundary once. The
// JSON fields keep their own nulls because they are arbitrary JSON.
const preserveJsonValueKeys = new Set(["details", "scraped_data"]),
  // The wire still uses JSON null for cleared nullable fields. A never-matching
  // Pattern yields the typed null without a literal or an assertion.
  wireNull: null = (function resolveWireNull(): null {
    const missingMatch = /(?!)/.exec("");
    if (missingMatch) {
      throw new Error("Expected no match.");
    }
    return missingMatch;
  })(),
  wireNullable = function wireNullable<T>(value: T | undefined): T | null {
    return value ?? wireNull;
  },
  nodeWirePayload = function nodeWirePayload(
    payload: Readonly<Record<string, unknown>>,
  ): Record<string, unknown> {
    const wirePayload = { ...payload };

    // Clearing a grouping cover crosses the wire as an explicit JSON null;
    // Metadata updates that omit the key leave the cover untouched.
    if (
      Object.hasOwn(wirePayload, "cover_note_id") &&
      (wirePayload.cover_note_id === null ||
        wirePayload.cover_note_id === undefined)
    ) {
      wirePayload.cover_note_id = wireNull;
    }

    return wirePayload;
  },
  normalizeWireObject = function normalizeWireObject(
    value: object,
    normalizeEntry: (entry: unknown) => unknown,
  ): Record<string, unknown> {
    const normalized: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (preserveJsonValueKeys.has(key)) {
        normalized[key] = entry ?? undefined;
      } else {
        normalized[key] = normalizeEntry(entry);
      }
    }
    return normalized;
  },
  normalizeWireValue = function normalizeWireValue(value: unknown): unknown {
    if (value === null || value === undefined) {
      return undefined;
    }

    if (Array.isArray(value)) {
      return value.map((entry) => normalizeWireValue(entry));
    }

    if (typeof value === "object") {
      return normalizeWireObject(value, normalizeWireValue);
    }

    return value;
  },
  apiWireModule = {
    nodeWirePayload,
    normalizeWireValue,
    preserveJsonValueKeys,
    wireNullable,
  };

export default apiWireModule;
