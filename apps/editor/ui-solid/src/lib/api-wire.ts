// The server serializes Rust Option<T> as JSON null. UI shapes carry
// Undefined instead, so every JSON response crosses this boundary once. The
// JSON fields keep their own nulls because they are arbitrary JSON.
const keepJsonValueKeys = new Set(["details", "scraped_data"]),
  // The wire still uses JSON null for cleared nullable fields.
  // eslint-disable-next-line unicorn/no-null -- The wire contract requires explicit null.
  jsonNull = null,
  nullableWireValue = function nullableWireValue<T>(
    value: T | undefined,
  ): T | null {
    return value ?? jsonNull;
  },
  payloadForNodeWire = function payloadForNodeWire(
    payload: Readonly<Record<string, unknown>>,
  ): Record<string, unknown> {
    const clonedPayload = { ...payload };

    // Clearing a grouping cover crosses the wire as an explicit JSON null;
    // Metadata updates that omit the key leave the cover untouched.
    if (
      Object.hasOwn(clonedPayload, "cover_note_id") &&
      (clonedPayload.cover_note_id === null ||
        clonedPayload.cover_note_id === undefined)
    ) {
      clonedPayload.cover_note_id = jsonNull;
    }

    return clonedPayload;
  },
  normalizeWireObject = function normalizeWireObject(
    source: object,
    normalizeEntry: (entry: unknown) => unknown,
  ): Record<string, unknown> {
    const result: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(source)) {
      if (keepJsonValueKeys.has(key)) {
        result[key] = entry ?? undefined;
      } else {
        result[key] = normalizeEntry(entry);
      }
    }
    return result;
  },
  normalizePayload = function normalizePayload(value: unknown): unknown {
    if (value === null || value === undefined) {
      return undefined;
    }

    if (Array.isArray(value)) {
      return value.map((entry) => normalizePayload(entry));
    }

    if (typeof value === "object") {
      return normalizeWireObject(value, normalizePayload);
    }

    return value;
  },
  apiWireModule = {
    nodeWirePayload: payloadForNodeWire,
    normalizeWireValue: normalizePayload,
    wireNullable: nullableWireValue,
  };

export default apiWireModule;
