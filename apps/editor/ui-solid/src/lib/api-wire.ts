/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements -- Payload normalization walks arrays and records in place in one recursive pass. */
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
  isRecord = function isRecord(
    value: unknown,
  ): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
  },
  // Mutates fresh response objects and arrays in place; callers own parsed JSON.
  normalizePayload = function normalizePayload(value: unknown): unknown {
    if (value === null || value === undefined) {
      return undefined;
    }

    if (Array.isArray(value)) {
      for (let index = 0; index < value.length; index += 1) {
        const entry: unknown = value[index];
        if (entry === null || entry === undefined) {
          value[index] = undefined;
        } else if (typeof entry === "object") {
          value[index] = normalizePayload(entry);
        }
      }
      return value;
    }

    if (isRecord(value)) {
      const record = value;
      for (const key of Object.keys(record)) {
        const entry: unknown = record[key];
        if (entry === null || entry === undefined) {
          record[key] = undefined;
        } else if (!keepJsonValueKeys.has(key) && typeof entry === "object") {
          record[key] = normalizePayload(entry);
        }
      }
      return record;
    }

    return value;
  },
  apiWireModule = {
    nodeWirePayload: payloadForNodeWire,
    normalizeWireValue: normalizePayload,
    wireNullable: nullableWireValue,
  };

export default apiWireModule;
