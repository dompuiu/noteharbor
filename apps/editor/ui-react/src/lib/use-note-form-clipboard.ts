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
  createNoteFormClipboard = function createNoteFormClipboard({
    form,
    images,
    scrape,
    selectedCollectionId,
    setError,
    setForm,
  }: NoteFormClipboardOptions): NoteFormClipboardHandlers {
    const copyNoteDetails = async function copyNoteDetails(
        formElement: LockedHTMLFormElement | null,
      ): Promise<void> {
        const formData = createFormDataFromElement(formElement),
          fieldValue = (name: string, fallback = ""): string => {
            if (!formData) {
              return fallback;
            }

            const value = formData.get(name);
            if (typeof value === "string") {
              return value;
            }
            return fallback;
          },
          clipboardValue = formatNoteAsTsvRow({
            catalog_number: fieldValue("catalog_number", form.catalog_number),
            collection_id: selectedCollectionId ?? 0,
            created_at: undefined,
            denomination: fieldValue("denomination", form.denomination),
            display_order: undefined,
            grade: fieldValue("grade", form.grade),
            grading_company: fieldValue(
              "grading_company",
              form.grading_company,
            ),
            id: 0,
            images: images.currentImages,
            issue_date: fieldValue("issue_date", form.issue_date),
            notes: fieldValue("notes", form.notes),
            owned: form.owned,
            scraped_data: scrape.scrapeDetails,
            serial: fieldValue("serial", form.serial),
            tags: form.tags.map((name, index) => ({ id: index, name })),
            updated_at: undefined,
            url: fieldValue("url", form.url),
            watermark: fieldValue("watermark", form.watermark),
          });

        try {
          await copyTextToClipboard(clipboardValue);
          setError("");
        } catch {
          setError("Could not copy note details to clipboard.");
        }
      },
      handlePasteNoteDetails =
        async function handlePasteNoteDetails(): Promise<void> {
          try {
            const clipboardValue = await readTextFromClipboard(),
              pastedDetails = parseNoteDetailsFromClipboardText(clipboardValue);
            setForm((current) => {
              const returnValue = {
                ...current,
                ...pastedFieldsFrom(pastedDetails),
                tags: pastedTagsFrom(pastedDetails),
              };
              return returnValue;
            });
            setError("");
          } catch (pasteError) {
            if (
              Error.isError(pasteError) &&
              pasteError.message ===
                "Clipboard does not contain note details in the expected format."
            ) {
              setError(pasteError.message);
              return;
            }

            setError("Could not read note details from clipboard.");
          }
        };

    return { copyNoteDetails, handlePasteNoteDetails };
  },
  noteFormClipboardModule = {
    createNoteFormClipboard,
  };

export default noteFormClipboardModule;
