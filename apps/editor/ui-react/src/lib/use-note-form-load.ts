import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useEffectEvent,
  useState,
} from "react";
import noteFormModule, {
  type NoteFormState,
  type PositionMode,
} from "./note-form";
import type DomainTypes from "../types/domain";
import errorsModule from "./errors";
import noteFormHelpersModule from "./use-note-form-helpers";

interface ResettableService {
  readonly reset: () => void;
}

interface NoteDataImages {
  readonly loadNote: (note: DomainTypes.Note) => void;
}

interface NoteDataPlacement {
  readonly setAllNotes: (notes: readonly DomainTypes.Note[]) => void;
}

interface NoteDataScrape {
  readonly cancelPendingBrowser: () => void;
  readonly setScrapeDetails: (
    details: DomainTypes.JsonValue | undefined,
  ) => void;
}

interface ResetFormForLoadOptions {
  readonly images: ResettableService;
  readonly placement: ResettableService;
  readonly scrape: ResettableService;
  readonly setError: Dispatch<SetStateAction<string>>;
  readonly setForm: Dispatch<SetStateAction<NoteFormState>>;
  readonly setLoading: Dispatch<SetStateAction<boolean>>;
  readonly setSaveAnnouncement: Dispatch<SetStateAction<string>>;
}

interface LoadKeyResetOptions extends ResetFormForLoadOptions {
  readonly initialPositionMode: PositionMode;
  readonly initialPositionReferenceId: number | undefined;
  readonly noteId: number | string | undefined;
  readonly selectedCollectionId: number | undefined;
}

interface LoadNoteDataOptions {
  readonly images: NoteDataImages;
  readonly initialPositionMode: PositionMode;
  readonly initialPositionReferenceId: number | undefined;
  readonly noteId: number | string | undefined;
  readonly placement: NoteDataPlacement;
  readonly scrape: NoteDataScrape;
  readonly selectedCollectionId: number | undefined;
  readonly setError: Dispatch<SetStateAction<string>>;
  readonly setForm: Dispatch<SetStateAction<NoteFormState>>;
  readonly setLoading: Dispatch<SetStateAction<boolean>>;
  readonly setSuggestions: Dispatch<SetStateAction<readonly string[]>>;
  readonly sourceCollectionSelected: boolean;
}

const { emptyNoteForm, noteToForm } = noteFormModule,
  { errorMessage } = errorsModule,
  { loadEditorData } = noteFormHelpersModule,
  resetFormForLoad = function resetFormForLoad({
    images,
    placement,
    scrape,
    setError,
    setForm,
    setLoading,
    setSaveAnnouncement,
  }: ResetFormForLoadOptions): void {
    setLoading(true);
    setError("");
    setSaveAnnouncement("");
    setForm(emptyNoteForm);
    images.reset();
    placement.reset();
    scrape.reset();
  },
  useLoadKeyReset = function useLoadKeyReset({
    images,
    initialPositionMode,
    initialPositionReferenceId,
    noteId,
    placement,
    scrape,
    selectedCollectionId,
    setError,
    setForm,
    setLoading,
    setSaveAnnouncement,
  }: LoadKeyResetOptions): void {
    const loadKey = `${noteId ?? ""}:${selectedCollectionId ?? ""}:${initialPositionMode}:${initialPositionReferenceId ?? ""}`,
      [preparedLoadKey, setPreparedLoadKey] = useState<string | undefined>();
    if (preparedLoadKey === loadKey) {
      return;
    }

    setPreparedLoadKey(loadKey);
    resetFormForLoad({
      images,
      placement,
      scrape,
      setError,
      setForm,
      setLoading,
      setSaveAnnouncement,
    });
  },
  useLoadNoteData = function useLoadNoteData({
    images,
    initialPositionMode,
    initialPositionReferenceId,
    noteId,
    placement,
    scrape,
    selectedCollectionId,
    setError,
    setForm,
    setLoading,
    setSuggestions,
    sourceCollectionSelected,
  }: LoadNoteDataOptions): void {
    const applyLoadedNote = useEffectEvent(
        (
          notePayload: { readonly note?: DomainTypes.Note } | undefined,
          tags: { readonly tags: readonly { readonly name: string }[] },
          notesPayload: { readonly notes: readonly DomainTypes.Note[] },
        ) => {
          if (notePayload?.note) {
            const hasScrapedData = Boolean(notePayload.note.scraped_data);
            setForm(noteToForm(notePayload.note));
            images.loadNote(notePayload.note);
            if (hasScrapedData) {
              scrape.setScrapeDetails(notePayload.note.scraped_data);
            }
          }
          setSuggestions(tags.tags.map((tag) => tag.name));
          placement.setAllNotes(notesPayload.notes);
        },
      ),
      cancelPendingScrape = useEffectEvent(() => {
        scrape.cancelPendingBrowser();
      });

    useEffect(() => {
      let isActive = true;
      const applyLoaded = function applyLoaded(
          loaded: Awaited<ReturnType<typeof loadEditorData>>,
        ): void {
          if (!isActive) {
            return;
          }

          const [notePayload, tagsPayload, notesPayload] = loaded;
          applyLoadedNote(notePayload, tagsPayload, notesPayload);
        },
        loadNoteData = async function loadNoteData(): Promise<void> {
          try {
            applyLoaded(
              await loadEditorData({
                noteId,
                selectedCollectionId,
                sourceCollectionSelected,
              }),
            );
          } catch (fetchError: unknown) {
            if (isActive) {
              setError(errorMessage(fetchError));
            }
          } finally {
            if (isActive) {
              setLoading(false);
            }
          }
        };
      void loadNoteData();

      return (): void => {
        isActive = false;
        cancelPendingScrape();
      };
    }, [
      initialPositionMode,
      initialPositionReferenceId,
      noteId,
      selectedCollectionId,
      setError,
      setLoading,
      sourceCollectionSelected,
    ]);
  },
  noteFormLoadModule = {
    useLoadKeyReset,
    useLoadNoteData,
  };

export default noteFormLoadModule;
