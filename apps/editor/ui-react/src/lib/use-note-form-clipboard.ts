import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import type { NoteFormState } from "./note-form";
import noteClipboardModule from "./note-clipboard";
import noteFormHelpersModule from "./use-note-form-helpers";

interface ClipboardImages {
  readonly currentImages: readonly DomainTypes.ImageRecord[];
}

interface ClipboardScrape {
  readonly scrapeDetails: DomainTypes.JsonValue | undefined;
}

interface NoteFormClipboardOptions {
  readonly form: NoteFormState;
  readonly images: ClipboardImages;
  readonly scrape: ClipboardScrape;
  readonly selectedCollectionId: number | undefined;
  readonly setError: Dispatch<SetStateAction<string>>;
  readonly setForm: Dispatch<SetStateAction<NoteFormState>>;
}

interface FormDataReader {
  readonly get: (name: string) => FormDataEntryValue | null;
}

type ClipboardDetailFields = Pick<
  DomainTypes.Note,
  | "catalog_number"
  | "denomination"
  | "grade"
  | "grading_company"
  | "issue_date"
  | "notes"
  | "serial"
  | "url"
  | "watermark"
>;

type ClipboardMetaFields = Pick<
  DomainTypes.Note,
  | "collection_id"
  | "created_at"
  | "display_order"
  | "id"
  | "images"
  | "owned"
  | "scraped_data"
  | "tags"
  | "updated_at"
>;

interface NoteFormClipboardHandlers {
  readonly copyNoteDetails: (
    formElement: LockedHTMLFormElement | null,
  ) => Promise<void>;
  readonly handlePasteNoteDetails: () => Promise<void>;
}

const {
    copyTextToClipboard,
    formatNoteAsTsvRow,
    parseNoteDetailsFromClipboardText,
    readTextFromClipboard,
  } = noteClipboardModule,
  { createFormDataFromElement, pastedFieldsFrom, pastedTagsFrom } =
    noteFormHelpersModule,
  clipboardFormDataField = function clipboardFormDataField(
    formData: FormDataReader | undefined,
    name: string,
    fallback = "",
  ): string {
    const value = formData?.get(name);
    if (typeof value === "string") {
      return value;
    }
    return fallback;
  },
  clipboardDetailFields = function clipboardDetailFields(
    formData: FormDataReader | undefined,
    form: NoteFormState,
  ): ClipboardDetailFields {
    const fieldValue = (name: string, fallback = ""): string =>
      clipboardFormDataField(formData, name, fallback);

    return {
      catalog_number: fieldValue("catalog_number", form.catalog_number),
      denomination: fieldValue("denomination", form.denomination),
      grade: fieldValue("grade", form.grade),
      grading_company: fieldValue("grading_company", form.grading_company),
      issue_date: fieldValue("issue_date", form.issue_date),
      notes: fieldValue("notes", form.notes),
      serial: fieldValue("serial", form.serial),
      url: fieldValue("url", form.url),
      watermark: fieldValue("watermark", form.watermark),
    };
  },
  clipboardMetaFields = function clipboardMetaFields(
    options: NoteFormClipboardOptions,
  ): ClipboardMetaFields {
    return {
      collection_id: options.selectedCollectionId ?? 0,
      created_at: undefined,
      display_order: undefined,
      id: 0,
      images: options.images.currentImages,
      owned: options.form.owned,
      scraped_data: options.scrape.scrapeDetails,
      tags: options.form.tags.map((name, index) => ({ id: index, name })),
      updated_at: undefined,
    };
  },
  clipboardNoteRow = function clipboardNoteRow(
    options: NoteFormClipboardOptions,
    formData: FormDataReader | undefined,
  ): string {
    return formatNoteAsTsvRow({
      ...clipboardDetailFields(formData, options.form),
      ...clipboardMetaFields(options),
    });
  },
  copyDetailsAction = async function copyDetailsAction(
    options: NoteFormClipboardOptions,
    formElement: LockedHTMLFormElement | null,
  ): Promise<void> {
    const clipboardValue = clipboardNoteRow(
      options,
      createFormDataFromElement(formElement),
    );
    try {
      await copyTextToClipboard(clipboardValue);
      options.setError("");
    } catch {
      options.setError("Could not copy note details to clipboard.");
    }
  },
  mergePastedNoteForm = function mergePastedNoteForm(
    current: NoteFormState,
    pastedDetails: Readonly<Record<string, string | readonly string[]>>,
  ): NoteFormState {
    return {
      ...current,
      ...pastedFieldsFrom(pastedDetails),
      tags: pastedTagsFrom(pastedDetails),
    };
  },
  handlePasteError = function handlePasteError(
    pasteError: unknown,
    setError: Dispatch<SetStateAction<string>>,
  ): void {
    if (
      Error.isError(pasteError) &&
      pasteError.message ===
        "Clipboard does not contain note details in the expected format."
    ) {
      setError(pasteError.message);
      return;
    }
    setError("Could not read note details from clipboard.");
  },
  pasteDetailsAction = async function pasteDetailsAction(
    options: NoteFormClipboardOptions,
  ): Promise<void> {
    try {
      const clipboardValue = await readTextFromClipboard(),
        pastedDetails = parseNoteDetailsFromClipboardText(clipboardValue);
      options.setForm((current) => mergePastedNoteForm(current, pastedDetails));
      options.setError("");
    } catch (pasteError) {
      handlePasteError(pasteError, options.setError);
    }
  },
  createNoteFormClipboard = function createNoteFormClipboard(
    options: NoteFormClipboardOptions,
  ): NoteFormClipboardHandlers {
    return {
      copyNoteDetails: async (
        formElement: LockedHTMLFormElement | null,
      ): Promise<void> => copyDetailsAction(options, formElement),
      handlePasteNoteDetails: async (): Promise<void> =>
        pasteDetailsAction(options),
    };
  },
  noteFormClipboardModule = {
    createNoteFormClipboard,
  };

export default noteFormClipboardModule;
