/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-extra-boolean-cast, eslint/no-ternary, eslint/one-var, eslint/sort-imports, import/no-named-export, typescript/prefer-readonly-parameter-types, typescript/strict-void-return, unicorn-js/consistent-arrow-return-style, unicorn-js/consistent-boolean-name, unicorn-js/name-replacements, unicorn-js/prefer-early-return, unicorn-js/try-complexity, unicorn/no-null -- Note form orchestration, clipboard, dirty tracking, and save landing live together. */
import {
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  untrack,
} from "solid-js";
import { useNavigate } from "@solidjs/router";
import type DomainTypes from "../types/domain";
import collectionsModule from "./collections";
import domTypeGuards from "./dom-guards";
import errorsModule from "./errors";
import noteClipboardModule from "./note-clipboard";
import noteFormModule, {
  type NoteFormState,
  type PositionMode,
  type SaveIntent,
  type SaveSuccessHandler,
} from "./note-form";
import useNoteImages, { type NoteImagesModel } from "./use-note-images";
import useNotePlacement, {
  type NotePlacementModel,
} from "./use-note-placement";
import useNoteScrape, { type NoteScrapeController } from "./use-note-scrape";

interface UseNoteFormOptions {
  readonly initialPositionMode: PositionMode;
  readonly initialPositionReferenceId: number | undefined;
  readonly noteId: number | string | undefined;
  readonly onDirtyChange?: (isDirty: boolean) => void;
  readonly onImagePreviewChange?: (isOpen: boolean) => void;
  readonly onReady?: () => void;
  readonly onSaveSuccess?: SaveSuccessHandler;
  readonly selectedCollectionId: number | undefined;
}
interface NoteFormModel {
  readonly cancelHref: string;
  readonly collections: readonly DomainTypes.Collection[];
  readonly error: string;
  readonly firstFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly form: NoteFormState;
  readonly formElementRef: LockedReferenceObject<LockedHTMLFormElement | null>;
  readonly handleCopyNoteDetails: () => Promise<void>;
  readonly handleFieldChange: (
    event: LockedDOMInputFieldEvent<
      LockedHTMLInputElement | LockedHTMLTextAreaElement
    >,
  ) => void;
  readonly handleOwnedChange: (isOwned: boolean) => void;
  readonly handlePasteNoteDetails: () => Promise<void>;
  readonly handleSubmit: (
    event: LockedDOMSubmitEvent<LockedHTMLFormElement>,
  ) => Promise<void>;
  readonly handleTagsChange: (tags: readonly string[]) => void;
  readonly images: NoteImagesModel;
  readonly isCreateMode: boolean;
  readonly loading: boolean;
  readonly placement: NotePlacementModel;
  readonly saveAnnouncement: string;
  readonly saving: boolean;
  readonly scrape: NoteScrapeController;
  readonly setSaveIntent: (intent: SaveIntent) => void;
  readonly setTagCloudQuery: (query: string) => void;
  readonly suggestions: readonly string[];
  readonly tagCloudQuery: string;
}

const { useCollections } = collectionsModule,
  {
    emptyNoteForm,
    isCollectionId,
    isTextFieldName,
    loadEditorData,
    noteToForm,
    pastedFieldsFrom,
    pastedTagsFrom,
    saveNoteDraft,
    serializeEditorState,
    validateNoteDraft,
    collectionCancelHref,
    createNoteFormLanding,
    isEmptyNoteId,
  } = noteFormModule,
  { errorMessage } = errorsModule,
  {
    copyTextToClipboard,
    formatNoteAsTsvRow,
    parseNoteDetailsFromClipboardText,
    readTextFromClipboard,
  } = noteClipboardModule,
  clipboardFormDataField = function clipboardFormDataField(
    formData: FormData | undefined,
    name: string,
    fallback = "",
  ): string {
    const value = formData?.get(name);
    if (typeof value === "string") {
      return value;
    }
    return fallback;
  },
  clipboardNoteRow = function clipboardNoteRow(
    options: {
      readonly form: NoteFormState;
      readonly images: NoteImagesModel;
      readonly scrapeDetails: DomainTypes.JsonValue | undefined;
      readonly selectedCollectionId: number | undefined;
    },
    formData: FormData | undefined,
  ): string {
    const fieldValue = function fieldValue(
        name: string,
        fallback = "",
      ): string {
        return clipboardFormDataField(formData, name, fallback);
      },
      { form } = options;
    return formatNoteAsTsvRow({
      catalog_number: fieldValue("catalog_number", form.catalog_number),
      collection_id: options.selectedCollectionId ?? 0,
      created_at: undefined,
      denomination: fieldValue("denomination", form.denomination),
      display_order: undefined,
      grade: fieldValue("grade", form.grade),
      grading_company: fieldValue("grading_company", form.grading_company),
      id: 0,
      images: options.images.currentImages,
      issue_date: fieldValue("issue_date", form.issue_date),
      notes: fieldValue("notes", form.notes),
      owned: form.owned,
      scraped_data: options.scrapeDetails,
      serial: fieldValue("serial", form.serial),
      tags: form.tags.map((name, index) => ({ id: index, name })),
      updated_at: undefined,
      url: fieldValue("url", form.url),
      watermark: fieldValue("watermark", form.watermark),
    });
  },
  handlePasteError = function handlePasteError(
    pasteError: unknown,
    setError: (message: string) => void,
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
  useNoteForm = function useNoteForm(
    options: UseNoteFormOptions,
  ): NoteFormModel {
    const navigate = useNavigate(),
      collectionsContext = useCollections(),
      [form, setFormSignal] = createSignal<NoteFormState>(emptyNoteForm),
      [suggestions, setSuggestions] = createSignal<readonly string[]>([]),
      [tagCloudQuery, setTagCloudQuery] = createSignal(""),
      [loading, setLoading] = createSignal(true),
      [saving, setSaving] = createSignal(false),
      [error, setError] = createSignal(""),
      [saveAnnouncement, setSaveAnnouncement] = createSignal(""),
      firstFieldReference: LockedReferenceObject<LockedHTMLInputElement | null> =
        {
          current: null,
        },
      formElementReference: LockedReferenceObject<LockedHTMLFormElement | null> =
        {
          current: null,
        },
      formRef: LockedReferenceObject<NoteFormState> = {
        current: untrack(form),
      },
      saveIntentRef: LockedReferenceObject<SaveIntent> = { current: "stay" },
      setForm = function setForm(
        update: NoteFormState | ((current: NoteFormState) => NoteFormState),
      ): void {
        if (typeof update === "function") {
          setFormSignal((current) => {
            const next = update(current);
            formRef.current = next;
            return next;
          });
          return;
        }
        formRef.current = update;
        setFormSignal(update);
      },
      images = useNoteImages({
        denomination: (): string => form().denomination,
      }),
      scrape = useNoteScrape({
        formRef,
        setForm,
        setPendingScrapedImages: images.setPendingScrapedImages,
      }),
      placement = useNotePlacement({
        get collections(): readonly DomainTypes.Collection[] {
          return collectionsContext.collections;
        },
        get initialPositionMode(): PositionMode {
          return options.initialPositionMode;
        },
        get initialPositionReferenceId(): number | undefined {
          return options.initialPositionReferenceId;
        },
        get isCreateMode(): boolean {
          return isEmptyNoteId(options.noteId);
        },
        get noteId(): number | string | undefined {
          return options.noteId;
        },
        get selectedCollectionId(): number | undefined {
          return options.selectedCollectionId;
        },
        setError,
        setSuggestions,
      }),
      isCreateMode = (): boolean => isEmptyNoteId(options.noteId),
      cancelHref = (): string =>
        collectionCancelHref(options.selectedCollectionId),
      editorSnapshot = function editorSnapshot(): string {
        return serializeEditorState({
          currentImages: images.currentImages,
          deletedSlots: images.deletedSlots,
          destinationCollectionId: placement.destinationCollectionId,
          form: form(),
          generatedThumbnails: images.generatedThumbnails,
          pendingImages: images.pendingImages,
          pendingScrapedImages: images.pendingScrapedImages,
          positionMode: placement.positionMode,
          positionReferenceId: placement.positionReferenceId,
          scrapeDetails: scrape.scrapeDetails,
        });
      },
      currentSignature = createMemo(editorSnapshot),
      [baselineSignature, setBaselineSignature] = createSignal<
        string | undefined
      >(),
      dirty = (): boolean =>
        !loading() &&
        baselineSignature() !== undefined &&
        currentSignature() !== baselineSignature(),
      handleCopyNoteDetails =
        async function handleCopyNoteDetails(): Promise<void> {
          const element = formElementReference.current,
            formData = element
              ? new FormData(domTypeGuards.requireHTMLFormElement(element))
              : undefined,
            clipboardValue = clipboardNoteRow(
              {
                form: form(),
                images,
                scrapeDetails: scrape.scrapeDetails,
                selectedCollectionId: options.selectedCollectionId,
              },
              formData,
            );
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
            setForm((current) => ({
              ...current,
              ...pastedFieldsFrom(pastedDetails),
              tags: pastedTagsFrom(pastedDetails),
            }));
            setError("");
          } catch (pasteError) {
            handlePasteError(pasteError, setError);
          }
        },
      handleFieldChange = function handleFieldChange(
        event: LockedDOMInputFieldEvent<
          LockedHTMLInputElement | LockedHTMLTextAreaElement
        >,
      ): void {
        const { name, value } = event.currentTarget;
        if (!isTextFieldName(name)) {
          return;
        }
        setForm((current) => ({ ...current, [name]: value }));
        scrape.handleFieldEdited(name);
      },
      handleOwnedChange = function handleOwnedChange(isOwned: boolean): void {
        setForm((current) => ({ ...current, owned: isOwned }));
      },
      handleTagsChange = function handleTagsChange(
        tags: readonly string[],
      ): void {
        setForm((current) => ({ ...current, tags }));
      },
      handleSubmit = async function handleSubmit(
        event: LockedDOMSubmitEvent<LockedHTMLFormElement>,
      ): Promise<void> {
        event.preventDefault();
        const targetCollectionId =
          placement.destinationCollectionId ?? options.selectedCollectionId;
        if (!isCollectionId(targetCollectionId)) {
          setError(validateNoteDraft({ targetCollectionId }) ?? "");
          return;
        }
        setSaving(true);
        setError("");
        setSaveAnnouncement("");
        try {
          const result = await saveNoteDraft({
              destinationCollectionId: placement.destinationCollectionId,
              draft: {
                deletedSlots: images.deletedSlots,
                form: form(),
                generatedThumbnails: images.generatedThumbnails,
                pendingImages: images.pendingImages,
                pendingScrapedImages: images.pendingScrapedImages,
                scrapeDetails: scrape.scrapeDetails,
              },
              isCreateMode: isCreateMode(),
              movingToDifferentCollection:
                placement.movingToDifferentCollection,
              noteId: options.noteId,
              positionMode: placement.positionMode,
              positionReferenceId: placement.positionReferenceId,
              selectedCollectionId: options.selectedCollectionId,
              targetCollectionId,
            }),
            intent = saveIntentRef.current,
            destinationName =
              placement.targetCollection?.name ?? "the collection",
            landing = createNoteFormLanding({
              collections: collectionsContext.collections,
              navigate: (to, navigateOptions): void => {
                navigate(to, navigateOptions);
              },
              onSaveSuccess: options.onSaveSuccess,
              placement: {
                showCollectionAfterSave: placement.showCollectionAfterSave,
              },
              selectedCollectionId: options.selectedCollectionId,
              setCollectionNoteCount: collectionsContext.setCollectionNoteCount,
            });
          if (result.moved) {
            landing.landInCollection({
              collection: placement.targetCollection,
              collectionId: targetCollectionId,
              intent,
              message: `Moved to ${destinationName}.`,
              note: result.note,
              removing: true,
            });
            return;
          }
          if (!isCreateMode()) {
            setBaselineSignature(untrack(editorSnapshot));
          }
          if (isCreateMode() && placement.destinationDiffers) {
            landing.landInCollection({
              collection: placement.targetCollection,
              collectionId: targetCollectionId,
              intent,
              message: `Note added to ${destinationName}.`,
              note: result.note,
            });
            return;
          }
          if (options.onSaveSuccess) {
            options.onSaveSuccess({
              intent,
              note: result.note,
              reorderedNotes: result.reorderedNotes,
            });
            if (intent === "stay" && !isCreateMode()) {
              setSaveAnnouncement("Note saved.");
            }
            return;
          }
          landing.navigateAfterSave();
        } catch (saveError) {
          setError(errorMessage(saveError));
        } finally {
          setSaving(false);
        }
      },
      setSaveIntent = function setSaveIntent(nextIntent: SaveIntent): void {
        saveIntentRef.current = nextIntent;
      };

    let baselineLoading = true;
    createEffect(
      () => loading(),
      (isLoading) => {
        if (baselineLoading !== isLoading) {
          baselineLoading = isLoading;
          setBaselineSignature(
            isLoading ? undefined : untrack(currentSignature),
          );
        }
      },
    );

    createEffect(
      () => dirty(),
      (isDirty) => {
        options.onDirtyChange?.(isDirty);
      },
    );

    createEffect(
      () => images.imagePreviewKey !== undefined,
      (isPreviewOpen) => {
        options.onImagePreviewChange?.(isPreviewOpen);
      },
    );

    onCleanup((): void => {
      options.onDirtyChange?.(false);
      options.onImagePreviewChange?.(false);
    });

    createEffect(
      () => loading(),
      (isLoading) => {
        if (!isLoading) {
          options.onReady?.();
        }
      },
    );

    createEffect(
      () => ({ isLoading: loading(), noteId: options.noteId }),
      (state) => {
        if (state.isLoading) {
          return;
        }
        firstFieldReference.current?.focus();
      },
    );

    createEffect(
      () => ({
        initialPositionMode: options.initialPositionMode,
        initialPositionReferenceId: options.initialPositionReferenceId,
        noteId: options.noteId,
        selectedCollectionId: options.selectedCollectionId,
      }),
      (load) => {
        const { noteId, selectedCollectionId } = load;
        untrack(() => {
          setLoading(true);
          setError("");
          setSaveAnnouncement("");
          setForm(emptyNoteForm);
          images.reset();
          placement.reset();
          scrape.reset();
        });
        let isActive = true;
        const sourceCollectionSelected = isCollectionId(selectedCollectionId);
        void loadEditorData({
          noteId,
          selectedCollectionId,
          sourceCollectionSelected,
        })
          .then(([notePayload, tags, notesPayload]) => {
            if (!isActive) {
              return;
            }
            if (notePayload?.note) {
              setForm(noteToForm(notePayload.note));
              images.loadNote(notePayload.note);
              if (Boolean(notePayload.note.scraped_data)) {
                scrape.setScrapeDetails(notePayload.note.scraped_data);
              }
            }
            setSuggestions(tags.tags.map((tag) => tag.name));
            placement.setAllNotes(notesPayload.notes);
          })
          .catch((fetchError: unknown) => {
            if (isActive) {
              setError(errorMessage(fetchError));
            }
          })
          .finally(() => {
            if (isActive) {
              setLoading(false);
            }
          });
        return (): void => {
          isActive = false;
          scrape.cancelPendingBrowser();
        };
      },
    );

    return {
      get cancelHref(): string {
        return cancelHref();
      },
      get collections(): readonly DomainTypes.Collection[] {
        return collectionsContext.collections;
      },
      get error(): string {
        return error();
      },
      firstFieldRef: firstFieldReference,
      get form(): NoteFormState {
        return form();
      },
      formElementRef: formElementReference,
      handleCopyNoteDetails,
      handleFieldChange,
      handleOwnedChange,
      handlePasteNoteDetails,
      handleSubmit,
      handleTagsChange,
      images,
      get isCreateMode(): boolean {
        return isCreateMode();
      },
      get loading(): boolean {
        return loading();
      },
      placement,
      get saveAnnouncement(): string {
        return saveAnnouncement();
      },
      get saving(): boolean {
        return saving();
      },
      scrape,
      setSaveIntent,
      setTagCloudQuery,
      get suggestions(): readonly string[] {
        return suggestions();
      },
      get tagCloudQuery(): string {
        return tagCloudQuery();
      },
    };
  };

export default useNoteForm;
