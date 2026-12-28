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
  normalizeTags = function normalizeTags(
    tags: readonly DomainTypes.Tag[],
  ): string {
    return tags
      .map((tag) => tag.name)
      .filter((name) => name !== "")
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
  createClipboardTextarea = function createClipboardTextarea(
    text: string,
  ): HTMLTextAreaElement {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    return textarea;
  },
  copyWithTextarea = function copyWithTextarea(text: string): void {
    if (typeof document === "undefined") {
      return;
    }
    const textarea = createClipboardTextarea(text);
    document.body.append(textarea);
    textarea.select();
    // oxlint-disable-next-line typescript/no-deprecated -- Fallback copy probes the legacy command when Clipboard API is unavailable.
    if (typeof document.execCommand === "function") {
      // oxlint-disable-next-line typescript/no-deprecated -- Fallback copy uses the legacy command when Clipboard API is unavailable.
      document.execCommand("copy");
    }
    textarea.remove();
  },
  clipboardApi = function clipboardApi(): Partial<Clipboard> | undefined {
    if (typeof navigator === "undefined") {
      return undefined;
    }
    return navigator.clipboard;
  },
  copyTextToClipboard = async function copyTextToClipboard(
    text: string,
  ): Promise<void> {
    const clipboard = clipboardApi();
    if (clipboard?.writeText) {
      await clipboard.writeText(text);
      return;
    }
    copyWithTextarea(text);
  },
  copyNoteDetails = async function copyNoteDetails(
    note: DomainTypes.Note,
  ): Promise<void> {
    await copyTextToClipboard(formatNoteAsTsvRow(note));
  },
  copyNoteDetailsModule = {
    copyNoteDetails,
    copyTextToClipboard,
    formatNoteAsTsvRow,
  };

export default copyNoteDetailsModule;
