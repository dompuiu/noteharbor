import type ApiTypes from "../types/api";
import apiRequestModule from "./api-request";
import textValue from "./text";

const { headers } = apiRequestModule,
  EMPTY_FLAG_VALUES: ReadonlySet<unknown> = new Set<unknown>([
    undefined,
    false,
    0,
    "",
  ]),
  imageFieldNames = new Set([
    "image_front_full",
    "image_front_thumbnail",
    "image_back_full",
    "image_back_thumbnail",
  ]),
  imageDeleteFieldNames = new Set([
    "delete_image_front_full",
    "delete_image_front_thumbnail",
    "delete_image_back_full",
    "delete_image_back_thumbnail",
  ]),
  generatedThumbnailFieldNames = new Set([
    "generate_image_front_thumbnail_from_full",
    "generate_image_back_thumbnail_from_full",
  ]),
  isFileValue = function isFileValue(value: unknown): value is File | Blob {
    return (
      (typeof File !== "undefined" && value instanceof File) ||
      (typeof Blob !== "undefined" && value instanceof Blob)
    );
  },
  appendImageFormValue = function appendImageFormValue(
    formData: Readonly<FormData>,
    key: string,
    value: LockedFile | Readonly<Blob>,
  ): void {
    const fallbackName = `${key}.png`;
    let name = "";
    if ("name" in value && typeof value.name === "string") {
      ({ name } = value);
    }

    if (name === "") {
      formData.append(key, value, fallbackName);
      return;
    }
    formData.append(key, value, name);
  },
  appendFlagFormValue = function appendFlagFormValue(
    formData: Readonly<FormData>,
    key: string,
    value: unknown,
  ): void {
    let flag = "false";
    if (value !== null && !EMPTY_FLAG_VALUES.has(value)) {
      flag = "true";
    }

    formData.append(key, flag);
  },
  appendRemainingNoteFormValue = function appendRemainingNoteFormValue(
    formData: Readonly<FormData>,
    key: string,
    value: unknown,
  ): void {
    if (
      imageDeleteFieldNames.has(key) ||
      generatedThumbnailFieldNames.has(key)
    ) {
      appendFlagFormValue(formData, key, value);
      return;
    }

    if (key === "scraped_data") {
      formData.append(key, JSON.stringify(value));
      return;
    }

    formData.append(key, textValue(value));
  },
  appendTagFormValues = function appendTagFormValues(
    formData: Readonly<FormData>,
    tags: readonly unknown[],
  ): void {
    for (const tag of tags) {
      formData.append("tags", textValue(tag));
    }
  },
  appendNoteFormValue = function appendNoteFormValue(
    formData: Readonly<FormData>,
    key: string,
    value: unknown,
  ): void {
    if (value === null || value === undefined) {
      return;
    }

    if (key === "tags" && Array.isArray(value)) {
      appendTagFormValues(formData, value);
      return;
    }

    if (!imageFieldNames.has(key)) {
      appendRemainingNoteFormValue(formData, key, value);
      return;
    }

    if (isFileValue(value)) {
      appendImageFormValue(formData, key, value);
    }
  },
  buildNoteRequestOptions = function buildNoteRequestOptions(
    method: string,
    payload: Readonly<ApiTypes.NoteInput>,
  ): {
    readonly body: string | Readonly<FormData>;
    readonly headers?: { readonly "Content-Type": string };
    readonly method: string;
  } {
    const shouldUseFormData =
      Object.values(payload).some((value) => isFileValue(value)) ||
      Object.keys(payload).some((key) => key.endsWith("_url"));

    if (!shouldUseFormData) {
      return {
        body: JSON.stringify(payload),
        headers,
        method,
      };
    }

    {
      const formData = new FormData();

      for (const [key, value] of Object.entries(payload)) {
        appendNoteFormValue(formData, key, value);
      }

      return {
        body: formData,
        method,
      };
    }
  },
  apiFormModule = {
    buildNoteRequestOptions,
    isFileValue,
  };

export default apiFormModule;
