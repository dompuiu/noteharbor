import { describe, expect, test } from "vitest";
import textValue from "../src/lib/text";

const SAMPLE_NUMBER = 5;

describe("textValue", () => {
  test("uses empty text for absent values and keeps strings intact", () => {
    expect.hasAssertions();

    // eslint-disable-next-line unicorn/no-null -- Exercises absent wire values.
    expect(textValue(null)).toBe("");
    // eslint-disable-next-line unicorn/no-useless-undefined -- Exercises absent wire values.
    expect(textValue(undefined)).toBe("");
    expect(textValue("label")).toBe("label");
  });

  test("stringifies primitives and serializes objects as JSON", () => {
    expect.hasAssertions();

    expect(textValue(SAMPLE_NUMBER)).toBe("5");
    expect(textValue(false)).toBe("false");
    expect(textValue({ id: SAMPLE_NUMBER })).toBe('{"id":5}');
  });
});
