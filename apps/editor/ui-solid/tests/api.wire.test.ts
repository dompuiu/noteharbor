import { describe, expect, test } from "vitest";
import wireModule from "../src/lib/api-wire";

const { nodeWirePayload, normalizeWireValue, wireNullable } = wireModule,
  wireNull: unknown = JSON.parse("null"),
  // eslint-disable-next-line unicorn/no-useless-undefined -- Explicitly exercises the undefined branch.
  missingValue: string | undefined = undefined,
  runNormalize = function runNormalize(): void {
    const value = normalizeWireValue({
      details: { failed: wireNull },
      note: {
        nested: [{ value: wireNull }],
        scraped_data: { grade: wireNull },
        title: wireNull,
      },
    });

    expect(value).toStrictEqual({
      details: { failed: wireNull },
      note: {
        nested: [{ value: undefined }],
        scraped_data: { grade: wireNull },
        title: undefined,
      },
    });
  },
  runWrite = function runWrite(): void {
    expect(wireNullable(missingValue)).toStrictEqual(wireNull);
    expect(nodeWirePayload({ cover_note_id: undefined })).toStrictEqual({
      cover_note_id: wireNull,
    });
    expect(nodeWirePayload({ name: "Group" })).toStrictEqual({ name: "Group" });
  };

describe("wire normalization", () => {
  test("maps wire null fields to undefined and keeps nulls inside JSON values", () => {
    expect.hasAssertions();

    runNormalize();
  });

  test("writes absent values as null and keeps cleared covers explicit", () => {
    expect.hasAssertions();

    runWrite();
  });
});
