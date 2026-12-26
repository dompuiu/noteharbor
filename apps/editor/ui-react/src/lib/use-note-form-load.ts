"use no memo";

import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import noteFormModule, {
  type NoteFormState,
  type PositionMode,
} from "./note-form";
import type DomainTypes from "../types/domain";
import errorsModule from "./errors";
import noteFormHelpersModule from "./use-note-form-helpers";

type LoadedEditorData = Awaited<ReturnType<typeof loadEditorData>>;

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
  useLoadKeyReset = function useLoadKeyReset(
    options: LoadKeyResetOptions,
  ): void {
    const loadKey = `${options.noteId ?? ""}:${options.selectedCollectionId ?? ""}:${options.initialPositionMode}:${options.initialPositionReferenceId ?? ""}`,
      [preparedLoadKey, setPreparedLoadKey] = useState<string | undefined>();

    if (preparedLoadKey === loadKey) {
      return;
    }
    setPreparedLoadKey(loadKey);
    resetFormForLoad(options);
  },
  applyLoadedNoteData = function applyLoadedNoteData(
    options: LoadNoteDataOptions,
    loaded: LoadedEditorData,
  ): void {
    const [notePayload, tags, notesPayload] = loaded;

    if (notePayload?.note) {
      options.setForm(noteToForm(notePayload.note));
      options.images.loadNote(notePayload.note);
      const hasScrapedData = Boolean(notePayload.note.scraped_data);
      if (hasScrapedData) {
        options.scrape.setScrapeDetails(notePayload.note.scraped_data);
      }
    }
    options.setSuggestions(tags.tags.map((tag) => tag.name));
    options.placement.setAllNotes(notesPayload.notes);
  },
  loadFormEditorData = async function loadFormEditorData(
    options: LoadNoteDataOptions,
  ): ReturnType<typeof loadEditorData> {
    return loadEditorData({
      noteId: options.noteId,
      selectedCollectionId: options.selectedCollectionId,
      sourceCollectionSelected: options.sourceCollectionSelected,
    });
  },
  loadNoteDataIntoForm = async function loadNoteDataIntoForm(
    options: LoadNoteDataOptions,
    onLoaded: (loaded: LoadedEditorData) => void,
    isActive: () => boolean,
  ): Promise<void> {
    try {
      onLoaded(await loadFormEditorData(options));
    } catch (fetchError: unknown) {
      if (isActive()) {
        options.setError(errorMessage(fetchError));
      }
    } finally {
      if (isActive()) {
        options.setLoading(false);
      }
    }
  },
  watchLoadNoteData = function watchLoadNoteData(
    options: LoadNoteDataOptions,
  ): () => void {
    let isActive = true;
    void loadNoteDataIntoForm(
      options,
      (loaded: LoadedEditorData): void => {
        if (isActive) {
          applyLoadedNoteData(options, loaded);
        }
      },
      (): boolean => isActive,
    );
    return (): void => {
      isActive = false;
      options.scrape.cancelPendingBrowser();
    };
  },
  useLoadNoteDataEffect = function useLoadNoteDataEffect(
    options: LoadNoteDataOptions,
  ): void {
    const optionsReference = useRef(options);
    useEffect(() => {
      optionsReference.current = options;
    });
    useEffect(
      () => watchLoadNoteData(optionsReference.current),
      [
        options.initialPositionMode,
        options.initialPositionReferenceId,
        options.noteId,
        options.selectedCollectionId,
        options.setError,
        options.setLoading,
        options.sourceCollectionSelected,
      ],
    );
  },
  useLoadNoteData = function useLoadNoteData(
    options: LoadNoteDataOptions,
  ): void {
    useLoadNoteDataEffect(options);
  },
  noteFormLoadModule = {
    useLoadKeyReset,
    useLoadNoteData,
  };

export default noteFormLoadModule;
