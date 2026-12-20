import type { Note } from "../types/domain";
import { noteField } from "./tableColumns";
import { textValue } from "./text";

const NOTE_CLIPBOARD_FIELD_NAMES = [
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
  normalizeTags = function normalizeTags(tags: unknown): string {
    if (!Array.isArray(tags)) {
      return "";
    }

    const items: unknown[] = tags;

    return items
      .map((tag) => {
        if (typeof tag === "string") {
          return tag;
        }

        if (tag && typeof tag === "object" && "name" in tag) {
          return textValue(tag.name ?? "");
        }

        return "";
      })
      .filter(Boolean)
      .join(", ");
  },
  formatNoteAsTsvRow = function formatNoteAsTsvRow(note: Note): string {
    const values = NOTE_CLIPBOARD_FIELD_NAMES.map((fieldName) => {
      if (fieldName === "tags") {
        return normalizeTags(note.tags);
      }

      return noteField(note, fieldName);
    }).map(normalizeForClipboard);

    return values.join("\t");
  },
  parseTags = function parseTags(value: unknown): string[] {
    return textValue(value ?? "")
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);
  },
  parseNoteDetailsFromClipboardText =
    function parseNoteDetailsFromClipboardText(
      text: unknown,
    ): Record<string, string | string[]> {
      const rawClipboardText = textValue(text ?? ""),
        normalizedLineEndings = rawClipboardText.replaceAll(/\r\n?/g, "\n");
      let clipboardText;
      if (normalizedLineEndings.endsWith("\n")) {
        clipboardText = normalizedLineEndings.slice(0, -1);
      } else {
        clipboardText = normalizedLineEndings;
      }

      if (!clipboardText || clipboardText.includes("\n")) {
        throw new Error(
          "Clipboard does not contain note details in the expected format.",
        );
      }

      {
        const values = clipboardText.split("\t");

        if (values.length !== NOTE_CLIPBOARD_FIELD_NAMES.length) {
          throw new Error(
            "Clipboard does not contain note details in the expected format.",
          );
        }

        {
          const note: Record<string, string | string[]> = {};

          for (const [
            index,
            fieldName,
          ] of NOTE_CLIPBOARD_FIELD_NAMES.entries()) {
            const value = values[index] ?? "";

            if (fieldName === "tags") {
              note[fieldName] = parseTags(value);
            } else {
              note[fieldName] = value.trim();
            }
          }

          return note;
        }
      }
    },
  copyTextToClipboard = async function copyTextToClipboard(
    text: string,
  ): Promise<void> {
    const clipboard = navigator.clipboard as Partial<Clipboard> | undefined;

    if (clipboard?.writeText) {
      await clipboard.writeText(text);
      return;
    }

    {
      const textArea = document.createElement("textarea");
      textArea.value = text;
      textArea.setAttribute("readonly", "");
      textArea.style.position = "absolute";
      textArea.style.left = "-9999px";
      // eslint-disable-next-line unicorn/prefer-dom-node-append -- test spies on appendChild
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand("copy");
      // eslint-disable-next-line unicorn/prefer-dom-node-remove -- test spies on removeChild
      document.body.removeChild(textArea);
    }
  },
  readTextFromClipboard =
    async function readTextFromClipboard(): Promise<string> {
      const clipboard = navigator.clipboard as Partial<Clipboard> | undefined;

      if (!clipboard?.readText) {
        throw new Error("Clipboard read is not supported.");
      }

      return clipboard.readText();
    };

export {
  copyTextToClipboard,
  formatNoteAsTsvRow,
  parseNoteDetailsFromClipboardText,
  readTextFromClipboard,
};
