import copyNoteDetailsModule from "./copy-note-details";
import tableColumnsModule from "./table-columns";
import textValue from "./text";

const { noteField } = tableColumnsModule,
  { copyTextToClipboard, formatNoteAsTsvRow } = copyNoteDetailsModule,
  NOTE_CLIPBOARD_FIELD_NAMES = [
    "denomination",
    "issue_date",
    "catalog_number",
    "grading_company",
    "grade",
    "watermark",
    "serial",
    "url",
    "tags",
    "notes",
  ] as const,
  parseTagsSolid = function parseTagsSolid(
    valueSolid: unknown,
  ): readonly string[] {
    return textValue(valueSolid ?? "")
      .split(",")
      .map((tagSolid) => tagSolid.trim())
      .filter(Boolean);
  },
  trimClipboardTrailingNewlineSolid =
    function trimClipboardTrailingNewlineSolid(valueSolid: string): string {
      if (valueSolid.endsWith("\n")) {
        return valueSolid.slice(0, -1);
      }

      return valueSolid;
    },
  parseClipboardValuesSolid = function parseClipboardValuesSolid(
    textSolid: unknown,
  ): readonly string[] {
    const clipboardTextSolid = trimClipboardTrailingNewlineSolid(
        textValue(textSolid ?? "").replaceAll(/\r\n?/g, "\n"),
      ),
      valuesSolid = clipboardTextSolid.split("\t");

    if (
      !clipboardTextSolid ||
      clipboardTextSolid.includes("\n") ||
      valuesSolid.length !== NOTE_CLIPBOARD_FIELD_NAMES.length
    ) {
      throw new Error(
        "Clipboard does not contain note details in the expected format.",
      );
    }

    return valuesSolid;
  },
  noteFromClipboardValuesSolid = function noteFromClipboardValuesSolid(
    valuesSolid: readonly string[],
  ): Record<string, string | readonly string[]> {
    const noteSolid: Record<string, string | readonly string[]> = {};

    for (const [index, fieldName] of NOTE_CLIPBOARD_FIELD_NAMES.entries()) {
      const valueSolid = valuesSolid[index] ?? "";

      if (fieldName === "tags") {
        noteSolid[fieldName] = parseTagsSolid(valueSolid);
      } else {
        noteSolid[fieldName] = valueSolid.trim();
      }
    }

    return noteSolid;
  },
  parseNoteDetailsFromClipboardTextSolid =
    function parseNoteDetailsFromClipboardTextSolid(
      textSolid?: unknown,
    ): Record<string, string | readonly string[]> {
      return noteFromClipboardValuesSolid(parseClipboardValuesSolid(textSolid));
    },
  readTextFromClipboardSolid =
    async function readTextFromClipboardSolid(): Promise<string> {
      const clipboardSolid = navigator.clipboard as
        | Partial<Clipboard>
        | undefined;

      if (!clipboardSolid?.readText) {
        throw new Error("Clipboard read is not supported.");
      }

      return clipboardSolid.readText();
    },
  noteClipboardModuleSolid = {
    copyTextToClipboard,
    formatNoteAsTsvRow,
    noteField,
    parseNoteDetailsFromClipboardText: parseNoteDetailsFromClipboardTextSolid,
    readTextFromClipboard: readTextFromClipboardSolid,
  };

export default noteClipboardModuleSolid;
