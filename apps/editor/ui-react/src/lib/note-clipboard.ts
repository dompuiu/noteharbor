import type DomainTypes from "../types/domain";
import tableColumnsModule from "./table-columns";
import textValue from "./text";

const { noteField } = tableColumnsModule,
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
  normalizeForClipboard = function normalizeForClipboard(
    value: unknown,
  ): string {
    return textValue(value ?? "")
      .replaceAll(/[\t\r\n]+/g, " ")
      .trim();
  },
  normalizeTag = function normalizeTag(tag: unknown): string {
    if (typeof tag === "string") {
      return tag;
    }

    if (
      tag !== null &&
      tag !== undefined &&
      typeof tag === "object" &&
      "name" in tag
    ) {
      return textValue(tag.name ?? "");
    }

    return "";
  },
  normalizeTags = function normalizeTags(tags: unknown): string {
    if (!Array.isArray(tags)) {
      return "";
    }

    const items: unknown[] = tags;

    return items
      .map((tag) => normalizeTag(tag))
      .filter(Boolean)
      .join(", ");
  },
  formatNoteAsTsvRow = function formatNoteAsTsvRow(
    note: DomainTypes.Note,
  ): string {
    const values = NOTE_CLIPBOARD_FIELD_NAMES.map((fieldName) => {
      if (fieldName === "tags") {
        return normalizeTags(note.tags);
      }

      return noteField(note, fieldName);
    }).map((value) => normalizeForClipboard(value));

    return values.join("\t");
  },
  parseTags = function parseTags(value: unknown): readonly string[] {
    return textValue(value ?? "")
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);
  },
  trimClipboardTrailingNewline = function trimClipboardTrailingNewline(
    value: string,
  ): string {
    if (value.endsWith("\n")) {
      return value.slice(0, -1);
    }

    return value;
  },
  parseClipboardValues = function parseClipboardValues(
    text: unknown,
  ): readonly string[] {
    const clipboardText = trimClipboardTrailingNewline(
        textValue(text ?? "").replaceAll(/\r\n?/g, "\n"),
      ),
      values = clipboardText.split("\t");

    if (
      !clipboardText ||
      clipboardText.includes("\n") ||
      values.length !== NOTE_CLIPBOARD_FIELD_NAMES.length
    ) {
      throw new Error(
        "Clipboard does not contain note details in the expected format.",
      );
    }

    return values;
  },
  noteFromClipboardValues = function noteFromClipboardValues(
    values: readonly string[],
  ): Record<string, string | readonly string[]> {
    const note: Record<string, string | readonly string[]> = {};

    for (const [index, fieldName] of NOTE_CLIPBOARD_FIELD_NAMES.entries()) {
      const value = values[index] ?? "";

      if (fieldName === "tags") {
        note[fieldName] = parseTags(value);
      } else {
        note[fieldName] = value.trim();
      }
    }

    return note;
  },
  parseNoteDetailsFromClipboardText =
    function parseNoteDetailsFromClipboardText(
      text?: unknown,
    ): Record<string, string | readonly string[]> {
      return noteFromClipboardValues(parseClipboardValues(text));
    },
  execLegacyClipboardCommand = function execLegacyClipboardCommand(
    command: string,
  ): void {
    const legacyDocument: {
      readonly execCommand?: (command: string) => boolean;
    } = document;
    legacyDocument.execCommand?.(command);
  },
  copyTextViaTextArea = function copyTextViaTextArea(text: string): void {
    const textArea = document.createElement("textarea");
    textArea.value = text;
    textArea.setAttribute("readonly", "");
    textArea.style.position = "absolute";
    textArea.style.left = "-9999px";
    // eslint-disable-next-line unicorn/prefer-dom-node-append -- test spies on appendChild
    document.body.appendChild(textArea);
    textArea.select();
    execLegacyClipboardCommand("copy");
    // eslint-disable-next-line unicorn/prefer-dom-node-remove -- test spies on removeChild
    document.body.removeChild(textArea);
  },
  copyTextToClipboard = async function copyTextToClipboard(
    text: string,
  ): Promise<void> {
    const clipboard = navigator.clipboard as Partial<Clipboard> | undefined;

    if (clipboard?.writeText) {
      await clipboard.writeText(text);
      return;
    }

    copyTextViaTextArea(text);
  },
  readTextFromClipboard =
    async function readTextFromClipboard(): Promise<string> {
      const clipboard = navigator.clipboard as Partial<Clipboard> | undefined;

      if (!clipboard?.readText) {
        throw new Error("Clipboard read is not supported.");
      }

      return clipboard.readText();
    },
  noteClipboardModule = {
    copyTextToClipboard,
    formatNoteAsTsvRow,
    parseNoteDetailsFromClipboardText,
    readTextFromClipboard,
  };

export default noteClipboardModule;
