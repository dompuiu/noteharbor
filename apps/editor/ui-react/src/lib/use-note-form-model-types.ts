import type { Dispatch, RefObject, SetStateAction } from "react";
import type {
  NoteFormState,
  PositionMode,
  SaveIntent,
  SaveSuccessHandler,
  ThumbSide,
} from "./note-form";
import type DomainTypes from "../types/domain";
import type { NavigateFunction } from "react-router-dom";
import type { NoteScrapeController } from "./use-note-scrape";
import type UseNoteFormResult from "./use-note-form-types";
import type { UseNoteImagesResult } from "./use-note-images-types";
import type noteFormSaveModule from "./use-note-form-save";
import type useNotePlacement from "./use-note-placement";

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

interface NoteFormContextState {
  readonly cancelHref: string;
  readonly collections: readonly DomainTypes.Collection[];
  readonly isCreateMode: boolean;
  readonly navigate: NavigateFunction;
  readonly setCollectionNoteCount: (
    collectionId: number,
    noteCount: number,
  ) => void;
  readonly sourceCollectionSelected: boolean;
}

interface NoteFormDraftState {
  readonly form: NoteFormState;
  readonly setForm: Dispatch<SetStateAction<NoteFormState>>;
  readonly setSuggestions: Dispatch<SetStateAction<readonly string[]>>;
  readonly setTagCloudQuery: Dispatch<SetStateAction<string>>;
  readonly suggestions: readonly string[];
  readonly tagCloudQuery: string;
}

interface NoteFormStatusState {
  readonly error: string;
  readonly loading: boolean;
  readonly saveAnnouncement: string;
  readonly saving: boolean;
  readonly setError: Dispatch<SetStateAction<string>>;
  readonly setLoading: Dispatch<SetStateAction<boolean>>;
  readonly setSaveAnnouncement: Dispatch<SetStateAction<string>>;
  readonly setSaving: Dispatch<SetStateAction<boolean>>;
}

interface NoteFormReferences {
  readonly firstFieldReference: RefObject<HTMLInputElement | null>;
  readonly formElementReference: RefObject<HTMLFormElement | null>;
  readonly formReference: RefObject<NoteFormState>;
  readonly saveIntentReference: RefObject<SaveIntent>;
}

interface NoteFormReferencesView {
  readonly firstFieldReference: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly formElementReference: LockedReferenceObject<LockedHTMLFormElement | null>;
  readonly formReference: LockedReferenceObject<NoteFormState>;
  readonly saveIntentReference: LockedReferenceObject<SaveIntent>;
}

type NoteFormSetup = UseNoteFormOptions &
  NoteFormContextState &
  NoteFormDraftState &
  NoteFormStatusState &
  NoteFormReferences;

type NoteFormSetupView = UseNoteFormOptions &
  NoteFormContextState &
  NoteFormDraftState &
  NoteFormStatusState &
  NoteFormReferencesView;

interface NoteFormImagesView {
  readonly currentImages: readonly DomainTypes.ImageRecord[];
  readonly deletedSlots: Readonly<Record<string, boolean | undefined>>;
  readonly generatedThumbnails: Readonly<Record<ThumbSide, boolean>>;
  readonly imagePreviewKey: string | undefined;
  readonly loadNote: (note: DomainTypes.Note) => void;
  readonly pendingImages: Readonly<Record<string, LockedFile | undefined>>;
  readonly pendingScrapedImages: Readonly<Record<string, string | undefined>>;
  readonly reset: () => void;
  readonly setPendingScrapedImages: Dispatch<
    SetStateAction<Readonly<Record<string, string | undefined>>>
  >;
}

interface NoteFormPlacementView {
  readonly destinationCollectionId: number | undefined;
  readonly destinationDiffers: boolean;
  readonly movingToDifferentCollection: boolean;
  readonly positionMode: PositionMode;
  readonly positionReferenceId: number | undefined;
  readonly reset: () => void;
  readonly setAllNotes: (notes: readonly DomainTypes.Note[]) => void;
  readonly showCollectionAfterSave: boolean;
  readonly targetCollection: DomainTypes.Collection | undefined;
  readonly targetCollectionId: number | undefined;
}

interface NoteFormScrapeView {
  readonly cancelPendingBrowser: () => void;
  readonly handleFieldEdited: (fieldName: string) => void;
  readonly reset: () => void;
  readonly scrapeDetails: DomainTypes.JsonValue | undefined;
  readonly setScrapeDetails: (
    details: DomainTypes.JsonValue | undefined,
  ) => void;
}

interface NoteFormResources {
  readonly images: UseNoteImagesResult;
  readonly placement: ReturnType<typeof useNotePlacement>;
  readonly scrape: NoteScrapeController;
}

interface NoteFormResourcesView {
  readonly images: NoteFormImagesView;
  readonly placement: NoteFormPlacementView;
  readonly scrape: NoteFormScrapeView;
}

interface NoteFormDirtyState {
  readonly dirty: boolean;
  readonly setBaselineSignature: Dispatch<SetStateAction<string | undefined>>;
}

interface NoteFormSaveSnapshot {
  readonly dirtyState: NoteFormDirtyState;
  readonly editorSnapshot: () => string;
}

type NoteFormHandlers = Pick<
  UseNoteFormResult,
  | "handleCopyNoteDetails"
  | "handleFieldChange"
  | "handleOwnedChange"
  | "handlePasteNoteDetails"
  | "handleSubmit"
  | "handleTagsChange"
  | "setSaveIntent"
>;

interface NoteFormResultGroups {
  readonly dirtyState: NoteFormDirtyState;
  readonly handlers: NoteFormHandlers;
  readonly setup: NoteFormSetupView;
}

type NoteFormPlacementOptions = Parameters<typeof useNotePlacement>[0];
type NoteFormSaveOptions = Parameters<
  typeof noteFormSaveModule.createNoteFormSave
>[0];
type NoteFormSaveSourceOptions = Pick<
  NoteFormSaveOptions,
  | "collections"
  | "form"
  | "images"
  | "isCreateMode"
  | "noteId"
  | "placement"
  | "scrape"
>;
type NoteFormSaveControlOptions = Pick<
  NoteFormSaveOptions,
  | "editorSnapshot"
  | "navigate"
  | "onSaveSuccess"
  | "selectedCollectionId"
  | "setBaselineSignature"
  | "setCollectionNoteCount"
  | "setError"
  | "setSaveAnnouncement"
  | "setSaving"
>;
type NoteFormValueResult = Pick<
  UseNoteFormResult,
  | "cancelHref"
  | "collections"
  | "dirty"
  | "error"
  | "form"
  | "isCreateMode"
  | "loading"
  | "saveAnnouncement"
  | "saving"
  | "suggestions"
  | "tagCloudQuery"
>;
type NoteFormResultBase = Omit<
  UseNoteFormResult,
  "firstFieldRef" | "formElementRef" | "images" | "placement" | "scrape"
>;
type NoteFormHandlerResult = Pick<
  UseNoteFormResult,
  | "handleCopyNoteDetails"
  | "handleFieldChange"
  | "handleOwnedChange"
  | "handlePasteNoteDetails"
  | "handleSubmit"
  | "handleTagsChange"
  | "setSaveIntent"
  | "setTagCloudQuery"
>;

export default interface UseNoteFormModelTypes {
  readonly UseNoteFormOptions: UseNoteFormOptions;
  readonly NoteFormContextState: NoteFormContextState;
  readonly NoteFormDraftState: NoteFormDraftState;
  readonly NoteFormStatusState: NoteFormStatusState;
  readonly NoteFormReferences: NoteFormReferences;
  readonly NoteFormReferencesView: NoteFormReferencesView;
  readonly NoteFormSetup: NoteFormSetup;
  readonly NoteFormSetupView: NoteFormSetupView;
  readonly NoteFormResources: NoteFormResources;
  readonly NoteFormImagesView: NoteFormImagesView;
  readonly NoteFormPlacementView: NoteFormPlacementView;
  readonly NoteFormScrapeView: NoteFormScrapeView;
  readonly NoteFormResourcesView: NoteFormResourcesView;
  readonly NoteFormDirtyState: NoteFormDirtyState;
  readonly NoteFormSaveSnapshot: NoteFormSaveSnapshot;
  readonly NoteFormHandlers: NoteFormHandlers;
  readonly NoteFormResultGroups: NoteFormResultGroups;
  readonly NoteFormPlacementOptions: NoteFormPlacementOptions;
  readonly NoteFormSaveSourceOptions: NoteFormSaveSourceOptions;
  readonly NoteFormSaveControlOptions: NoteFormSaveControlOptions;
  readonly NoteFormValueResult: NoteFormValueResult;
  readonly NoteFormResultBase: NoteFormResultBase;
  readonly NoteFormHandlerResult: NoteFormHandlerResult;
}
