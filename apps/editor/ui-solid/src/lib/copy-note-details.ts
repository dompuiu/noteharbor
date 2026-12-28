import type DomainTypes from "../types/domain";

const formatNoteAsTsvRow = function formatNoteAsTsvRow(
    note: DomainTypes.Note,
  ): string {
    const fields = [
      note.catalog_number ?? "",
      note.denomination ?? "",
      note.issue_date ?? "",
      note.grading_company ?? "",
      note.grade ?? "",
      note.serial ?? "",
      note.url ?? "",
    ];
    return fields.map((field) => field.replaceAll("	", " ")).join("\t");
  },
  copyWithTextarea = function copyWithTextarea(text: string): void {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.append(textarea);
    textarea.select();
    // oxlint-disable-next-line typescript/no-deprecated -- Fallback copy uses the legacy command when Clipboard API is unavailable.
    document.execCommand("copy");
    textarea.remove();
  },
  copyTextToClipboard = async function copyTextToClipboard(
    text: string,
  ): Promise<void> {
    const clipboard = navigator.clipboard as Partial<Clipboard> | undefined;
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
