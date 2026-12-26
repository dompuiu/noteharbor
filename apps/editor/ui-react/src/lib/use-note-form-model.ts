"use no memo";

import noteFormModule, {
  type NoteDraftImages,
  type NoteFormState,
} from "./note-form";
import { useRef, useState } from "react";
import type UseNoteFormModelTypes from "./use-note-form-model-types";
import collectionsModule from "./collections";
import noteFormEffectsModule from "./use-note-form-effects";
import noteFormHelpersModule from "./use-note-form-helpers";
import noteFormLoadModule from "./use-note-form-load";
import { useNavigate } from "react-router-dom";
import useNoteImages from "./use-note-images";
import useNotePlacement from "./use-note-placement";
import useNoteScrape from "./use-note-scrape";

type UseNoteFormOptions = UseNoteFormModelTypes["UseNoteFormOptions"];
type NoteFormContextState = UseNoteFormModelTypes["NoteFormContextState"];
type NoteFormDraftState = UseNoteFormModelTypes["NoteFormDraftState"];
type NoteFormStatusState = UseNoteFormModelTypes["NoteFormStatusState"];
type NoteFormReferences = UseNoteFormModelTypes["NoteFormReferences"];
type NoteFormSetup = UseNoteFormModelTypes["NoteFormSetup"];
type NoteFormSetupView = UseNoteFormModelTypes["NoteFormSetupView"];
type NoteFormResources = UseNoteFormModelTypes["NoteFormResources"];
type NoteFormResourcesView = UseNoteFormModelTypes["NoteFormResourcesView"];
type NoteFormDirtyState = UseNoteFormModelTypes["NoteFormDirtyState"];
type NoteFormPlacementOptions =
  UseNoteFormModelTypes["NoteFormPlacementOptions"];

const { emptyNoteForm, isCollectionId, serializeEditorState } = noteFormModule,
  { useCollections } = collectionsModule,
  { collectionCancelHref, isEmptyNoteId } = noteFormHelpersModule,
  { useDirtyBaseline, useDirtyEffects, useReadyEffects } =
    noteFormEffectsModule,
  { useLoadKeyReset, useLoadNoteData } = noteFormLoadModule,
  useNoteFormContext = function useNoteFormContext(
    options: UseNoteFormOptions,
  ): NoteFormContextState {
    const navigate = useNavigate(),
      { collections, setCollectionNoteCount } = useCollections();
    return {
      cancelHref: collectionCancelHref(options.selectedCollectionId),
      collections,
      isCreateMode: isEmptyNoteId(options.noteId),
      navigate,
      setCollectionNoteCount,
      sourceCollectionSelected: isCollectionId(options.selectedCollectionId),
    };
  },
  useNoteFormDraftState = function useNoteFormDraftState(): NoteFormDraftState {
    const [form, setForm] = useState<NoteFormState>(emptyNoteForm),
      [suggestions, setSuggestions] = useState<readonly string[]>([]),
      [tagCloudQuery, setTagCloudQuery] = useState("");
    return {
      form,
      setForm,
      setSuggestions,
      setTagCloudQuery,
      suggestions,
      tagCloudQuery,
    };
  },
  useNoteFormStatusState =
    function useNoteFormStatusState(): NoteFormStatusState {
      const [loading, setLoading] = useState(true),
        [saving, setSaving] = useState(false),
        [error, setError] = useState(""),
        [saveAnnouncement, setSaveAnnouncement] = useState("");
      return {
        error,
        loading,
        saveAnnouncement,
        saving,
        setError,
        setLoading,
        setSaveAnnouncement,
        setSaving,
      };
    },
  useNoteFormReferences = function useNoteFormReferences(
    form: NoteFormState,
  ): NoteFormReferences {
    const formReference = useRef<NoteFormState>(form),
      firstFieldReference = useRef<HTMLInputElement | null>(null),
      formElementReference = useRef<HTMLFormElement | null>(null),
      saveIntentReference = useRef<"stay" | "return">("stay");
    return {
      firstFieldReference,
      formElementReference,
      formReference,
      saveIntentReference,
    };
  },
  useNoteFormSetup = function useNoteFormSetup(
    options: UseNoteFormOptions,
  ): NoteFormSetup {
    const context = useNoteFormContext(options),
      draft = useNoteFormDraftState(),
      status = useNoteFormStatusState(),
      references = useNoteFormReferences(draft.form);
    return { ...options, ...context, ...draft, ...status, ...references };
  },
  createPlacementOptions = function createPlacementOptions(
    setup: NoteFormSetupView,
  ): NoteFormPlacementOptions {
    return {
      collections: setup.collections,
      initialPositionMode: setup.initialPositionMode,
      initialPositionReferenceId: setup.initialPositionReferenceId,
      isCreateMode: setup.isCreateMode,
      noteId: setup.noteId,
      selectedCollectionId: setup.selectedCollectionId,
      setError: setup.setError,
      setSuggestions: setup.setSuggestions,
    };
  },
  useNoteFormResources = function useNoteFormResources(
    setup: NoteFormSetupView,
  ): NoteFormResources {
    const images = useNoteImages({ denomination: setup.form.denomination }),
      scrape = useNoteScrape({
        formRef: setup.formReference,
        setForm: setup.setForm,
        setPendingScrapedImages: images.setPendingScrapedImages,
      }),
      placement = useNotePlacement(createPlacementOptions(setup));
    return { images, placement, scrape };
  },
  createCurrentDraftImages = function createCurrentDraftImages(
    images: NoteFormResourcesView["images"],
  ): NoteDraftImages {
    return {
      currentImages: images.currentImages,
      deletedSlots: images.deletedSlots,
      generatedThumbnails: images.generatedThumbnails,
      pendingImages: images.pendingImages,
      pendingScrapedImages: images.pendingScrapedImages,
    };
  },
  createEditorSnapshot = function createEditorSnapshot(
    setup: NoteFormSetupView,
    resources: NoteFormResourcesView,
  ): () => string {
    const { images, placement, scrape } = resources,
      draftImages = createCurrentDraftImages(images);
    return function editorSnapshot(): string {
      return serializeEditorState({
        ...draftImages,
        destinationCollectionId: placement.destinationCollectionId,
        form: setup.form,
        positionMode: placement.positionMode,
        positionReferenceId: placement.positionReferenceId,
        scrapeDetails: scrape.scrapeDetails,
      });
    };
  },
  useNoteFormDirtyEffects = function useNoteFormDirtyEffects(
    editorSnapshot: () => string,
    setup: NoteFormSetupView,
    images: NoteFormResourcesView["images"],
  ): NoteFormDirtyState {
    const { dirty, setBaselineSignature } = useDirtyBaseline(
      editorSnapshot,
      setup.loading,
    );
    useDirtyEffects({
      dirty,
      form: setup.form,
      formRef: setup.formReference,
      imagePreviewKey: images.imagePreviewKey,
      onDirtyChange: setup.onDirtyChange,
      onImagePreviewChange: setup.onImagePreviewChange,
    });
    return { dirty, setBaselineSignature };
  },
  useNoteFormLoadReset = function useNoteFormLoadReset(
    setup: NoteFormSetupView,
    resources: NoteFormResourcesView,
  ): void {
    useLoadKeyReset({
      images: resources.images,
      initialPositionMode: setup.initialPositionMode,
      initialPositionReferenceId: setup.initialPositionReferenceId,
      noteId: setup.noteId,
      placement: resources.placement,
      scrape: resources.scrape,
      selectedCollectionId: setup.selectedCollectionId,
      setError: setup.setError,
      setForm: setup.setForm,
      setLoading: setup.setLoading,
      setSaveAnnouncement: setup.setSaveAnnouncement,
    });
  },
  useNoteFormLoadData = function useNoteFormLoadData(
    setup: NoteFormSetupView,
    resources: NoteFormResourcesView,
  ): void {
    useLoadNoteData({
      images: resources.images,
      initialPositionMode: setup.initialPositionMode,
      initialPositionReferenceId: setup.initialPositionReferenceId,
      noteId: setup.noteId,
      placement: resources.placement,
      scrape: resources.scrape,
      selectedCollectionId: setup.selectedCollectionId,
      setError: setup.setError,
      setForm: setup.setForm,
      setLoading: setup.setLoading,
      setSuggestions: setup.setSuggestions,
      sourceCollectionSelected: setup.sourceCollectionSelected,
    });
  },
  useNoteFormReady = function useNoteFormReady(setup: NoteFormSetupView): void {
    useReadyEffects({
      firstFieldRef: setup.firstFieldReference,
      loading: setup.loading,
      noteId: setup.noteId,
      onReady: setup.onReady,
    });
  },
  useNoteFormEffects = function useNoteFormEffects(
    editorSnapshot: () => string,
    setup: NoteFormSetupView,
    resources: NoteFormResourcesView,
  ): NoteFormDirtyState {
    const dirtyState = useNoteFormDirtyEffects(
      editorSnapshot,
      setup,
      resources.images,
    );
    useNoteFormLoadReset(setup, resources);
    useNoteFormLoadData(setup, resources);
    useNoteFormReady(setup);
    return dirtyState;
  },
  noteFormModelModule = {
    createEditorSnapshot,
    useNoteFormEffects,
    useNoteFormResources,
    useNoteFormSetup,
  };

export default noteFormModelModule;
