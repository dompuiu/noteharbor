import { type Mock, describe, expect, test, vi } from "vitest";
import fixturesModule from "../support/fixtures";
import noteClipboardModule from "../../src/lib/note-clipboard";
import runWithSetupModule from "../support/run-with-setup";

const {
    copyTextToClipboard,
    formatNoteAsTsvRow,
    parseNoteDetailsFromClipboardText,
    readTextFromClipboard,
  } = noteClipboardModule,
  { makeNote } = fixturesModule,
  TAGS_CELL_INDEX = 8,
  originalExecCommandDescriptor = Object.getOwnPropertyDescriptor(
    document,
    "execCommand",
  ),
  setClipboard = function setClipboard(
    value: Readonly<Partial<Clipboard>> | undefined,
  ): void {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value,
    });
  },
  setupFallbackClipboard = function setupFallbackClipboard(): {
    appendChild: Mock<<T extends Node>(node: T) => T>;
    execCommand: Mock<() => boolean>;
    removeChild: Mock<<T extends Node>(child: T) => T>;
  } {
    const execCommand = vi.fn(() => true);
    Object.defineProperty(document, "execCommand", {
      configurable: true,
      value: execCommand,
    });
    setClipboard(undefined);
    {
      const appendChild = vi.spyOn(document.body, "appendChild"),
        removeChild = vi.spyOn(document.body, "removeChild");
      return { appendChild, execCommand, removeChild };
    }
  },
  requireTextArea = function requireTextArea(
    node: unknown,
  ): HTMLTextAreaElement {
    if (!(node instanceof HTMLTextAreaElement)) {
      throw new TypeError("Expected a textarea");
    }
    return node;
  },
  setupTest = function setupTest(
    registerCleanup: (cleanup: () => void) => void,
  ): void {
    registerCleanup(() => {
      setClipboard(undefined);
      if (originalExecCommandDescriptor) {
        Object.defineProperty(
          document,
          "execCommand",
          originalExecCommandDescriptor,
        );
      } else {
        Reflect.deleteProperty(document, "execCommand");
      }
    });
  },
  expectedTsvCells = [
    "20 lei",
    "1877",
    "",
    "",
    "",
    "",
    "",
    "",
    "silver, rare",
    "line one line two",
  ],
  makeTsvNote = function makeTsvNote(): ReturnType<typeof makeNote> {
    return makeNote({
      catalog_number: "",
      denomination: "  20\tlei ",
      grade: "",
      grading_company: "",
      issue_date: "1877\n",
      notes: "line one\r\nline two",
      serial: "",
      tags: [
        { id: 1, name: "silver" },
        { id: 2, name: "rare" },
      ],
      url: "",
      watermark: "",
    });
  },
  runFormatsRow = function runFormatsRow(): void {
    const row = formatNoteAsTsvRow(makeTsvNote());

    expect(row).toBe(expectedTsvCells.join("\t"));
  },
  runMixedTags = function runMixedTags(): void {
    const mixedShapeNote = makeNote({}),
      row = (
        Reflect.set(mixedShapeNote, "tags", [
          "plain",
          undefined,
          { id: 3, name: "named" },
          { id: 4 },
          { id: 5, name: undefined },
        ]),
        formatNoteAsTsvRow(mixedShapeNote)
      ),
      tagsCell = row.split("\t", TAGS_CELL_INDEX + 1)[TAGS_CELL_INDEX];

    expect(tagsCell).toBe("plain, named");
  },
  runParseRow = function runParseRow(): void {
    const parsed = parseNoteDetailsFromClipboardText(
      " 20 lei \t1877\tFr. 1\tPMG\t65\t\t123\turl\tone, two , ,three\t note \r\n",
    );

    expect(parsed).toStrictEqual({
      catalog_number: "Fr. 1",
      denomination: "20 lei",
      grade: "65",
      grading_company: "PMG",
      issue_date: "1877",
      notes: "note",
      serial: "123",
      tags: ["one", "two", "three"],
      url: "url",
      watermark: "",
    });
  },
  runFallbackCopy = async function runFallbackCopy(): Promise<void> {
    const copySetup = setupFallbackClipboard();

    await copyTextToClipboard("fallback text");

    expect(copySetup.appendChild).toHaveBeenCalled();

    {
      const textArea = requireTextArea(copySetup.appendChild.mock.calls[0][0]);

      expect(textArea.value).toBe("fallback text");
      expect(textArea.getAttribute("readonly")).toBe("");
      expect(textArea.style.left).toBe("-9999px");
      expect(copySetup.execCommand).toHaveBeenCalledWith("copy");
    }
  },
  runReadText = async function runReadText(): Promise<void> {
    const readText = vi.fn(async () => {
      await Promise.resolve();
      return "clip";
    });
    setClipboard({ readText });

    await expect(readTextFromClipboard()).resolves.toBe("clip");

    setClipboard(undefined);

    await expect(readTextFromClipboard()).rejects.toThrow(
      "Clipboard read is not supported.",
    );
  };

describe("formatNoteAsTsvRow", () => {
  test("joins fields with tabs and flattens whitespace", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runFormatsRow);
  });
});

describe("formatNoteAsTsvRow part 2", () => {
  test("normalizes mixed tag shapes and skips empty ones", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runMixedTags);
  });
});

describe("formatNoteAsTsvRow part 3", () => {
  test("writes an empty tags cell when the value is not an array", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const nonArrayTagsNote = makeNote({}),
        row = (
          Reflect.set(nonArrayTagsNote, "tags", "silver"),
          formatNoteAsTsvRow(nonArrayTagsNote)
        );

      expect(row.split("\t", TAGS_CELL_INDEX + 1)[TAGS_CELL_INDEX]).toBe("");
    });
  });
});

describe("parseNoteDetailsFromClipboardText", () => {
  test("parses a single tab-separated row and trims fields", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runParseRow);
  });
});

describe("parseNoteDetailsFromClipboardText part 2", () => {
  test("rejects empty, multi-line, and wrong-width text", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      expect(() => parseNoteDetailsFromClipboardText("")).toThrow(
        "expected format",
      );
      expect(() => parseNoteDetailsFromClipboardText()).toThrow(
        "expected format",
      );
      expect(() => parseNoteDetailsFromClipboardText("a\nb")).toThrow(
        "expected format",
      );
      expect(() => parseNoteDetailsFromClipboardText("a\tb")).toThrow(
        "expected format",
      );
    });
  });
});

describe("parseNoteDetailsFromClipboardText part 3", () => {
  test("parses an empty tags cell as an empty list", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      // eslint-disable-next-line eslint/no-magic-numbers -- Fixed-width blank input.
      const parsed = parseNoteDetailsFromClipboardText("\t".repeat(9));

      expect(parsed.tags).toStrictEqual([]);
    });
  });
});

describe("clipboard helpers", () => {
  test("copyTextToClipboard uses the async clipboard when available", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const writeText = vi.fn<() => Promise<void>>().mockResolvedValue();
      setClipboard({ writeText });

      await copyTextToClipboard("hello");

      expect(writeText).toHaveBeenCalledWith("hello");
    });
  });
});

describe("clipboard helpers part 2", () => {
  test("copyTextToClipboard falls back to a hidden textarea and execCommand", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runFallbackCopy);
  });
});

describe("clipboard helpers part 3", () => {
  test("copyTextToClipboard removes the hidden textarea after copying", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const copySetup = setupFallbackClipboard();

      await copyTextToClipboard("fallback text");

      {
        const textArea = requireTextArea(
          copySetup.appendChild.mock.calls[0][0],
        );

        expect(copySetup.removeChild).toHaveBeenCalledWith(textArea);
      }
    });
  });
});

describe("clipboard helpers part 4", () => {
  test("readTextFromClipboard reads when supported and throws otherwise", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runReadText);
  });
});
