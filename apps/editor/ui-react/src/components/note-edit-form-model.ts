"use no memo";

import { type Dispatch, type SetStateAction, useId, useRef } from "react";
import type {
  NoteFormState,
  PositionMode,
  SaveSuccessHandler,
} from "../lib/note-form";
import type DomainTypes from "../types/domain";
import type { ImagePreviewItem } from "../lib/use-note-images-types";
import type ReadonlyNoteImages from "./note-form/note-image-slot-types";
import type { TagsFieldHandle } from "./note-form/note-tags-section";
import noteEditFormHelpersModule from "./note-edit-form-helpers";
import useNoteEditorShortcuts from "../lib/use-note-editor-shortcuts";
import useNoteForm from "../lib/use-note-form";

interface NoteEditFormProperties {
  readonly cancelLabel?: string;
  readonly currentNotePosition?: number;
  readonly initialPositionMode?: PositionMode;
  readonly initialPositionReferenceId?: number;
  readonly nextNoteId?: number;
  readonly noteId?: number | string;
  readonly onAddBefore?: () => void;
  readonly onCancel?: () => void;
  readonly onDelete?: () => void;
  readonly onDirtyChange?: (isDirty: boolean) => void;
  readonly onImagePreviewChange?: (isOpen: boolean) => void;
  readonly onJumpToPosition?: (position: number) => void;
  readonly onNavigateNext?: () => void;
  readonly onNavigatePrevious?: () => void;
  readonly onReady?: () => void;
  readonly onSaveSuccess?: SaveSuccessHandler;
  readonly overlay?: boolean;
  readonly previousNoteId?: number;
  readonly selectedCollectionId?: number;
  readonly showCounter?: boolean;
  readonly shortcutsDisabled?: boolean;
  readonly totalNotesInView?: number;
}

interface NoteEditFormPlacement {
  readonly captionCollection: DomainTypes.Collection | undefined;
  readonly destinationCollectionId: number | undefined;
  readonly destinationNotesError: string;
  readonly destinationNotesLoading: boolean;
  readonly handleDestinationCollectionChange: (
    rawCollectionId: string | number,
  ) => void;
  readonly handlePositionModeChange: (mode: PositionMode) => void;
  readonly hasTargetCollection: boolean;
  readonly movingToDifferentCollection: boolean;
  readonly otherNotes: readonly DomainTypes.Note[];
  readonly positionInvalid: boolean;
  readonly positionMode: PositionMode;
  readonly positionReferenceId: number | undefined;
  readonly setPositionReferenceId: Dispatch<SetStateAction<number | undefined>>;
  readonly setShowCollectionAfterSave: Dispatch<SetStateAction<boolean>>;
  readonly showCollectionAfterSave: boolean;
}

interface NoteEditFormImages extends ReadonlyNoteImages {
  readonly canPageImagePreview: boolean;
  readonly closeImagePreview: () => void;
  readonly imagePreviewIndex: number;
  readonly imagePreviewItem: ImagePreviewItem | undefined;
  readonly imagePreviewItems: readonly ImagePreviewItem[];
  readonly imagePreviewKey: string | undefined;
  readonly moveImagePreview: (offset: number) => void;
  readonly previewNoteLabel: string;
  readonly selectImagePreviewSide: (type: string) => void;
  readonly showImagePreview: (itemPosition: number) => boolean;
}

interface NoteEditFormEditor {
  readonly cancelHref: string;
  readonly collections: readonly DomainTypes.Collection[];
  readonly error: string;
  readonly firstFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly form: NoteFormState;
  readonly formElementRef: LockedReferenceObject<LockedHTMLFormElement | null>;
  readonly handleCopyNoteDetails: () => Promise<void>;
  readonly handleFieldChange: (
    event: LockedReactChangeEvent<
      LockedHTMLInputElement | LockedHTMLTextAreaElement
    >,
  ) => void;
  readonly handleOwnedChange: (isOwned: boolean) => void;
  readonly handlePasteNoteDetails: () => Promise<void>;
  readonly handleSubmit: (
    event: LockedReactFormEvent<LockedHTMLFormElement>,
  ) => Promise<void>;
  readonly handleTagsChange: (tags: readonly string[]) => void;
  readonly images: NoteEditFormImages;
  readonly isCreateMode: boolean;
  readonly loading: boolean;
  readonly placement: NoteEditFormPlacement;
  readonly saveAnnouncement: string;
  readonly saving: boolean;
  readonly scrape: ReturnType<typeof useNoteForm>["scrape"];
  readonly setSaveIntent: (intent: SaveIntent) => void;
  readonly setTagCloudQuery: Dispatch<SetStateAction<string>>;
  readonly suggestions: readonly string[];
  readonly tagCloudQuery: string;
}

type SaveIntent = Parameters<
  ReturnType<typeof useNoteForm>["setSaveIntent"]
>[0];

interface NoteEditFormResources {
  readonly editor: NoteEditFormEditor;
  readonly imagesGroupId: string;
  readonly tagsFieldReference: LockedReferenceObject<TagsFieldHandle | null>;
}

interface NoteEditFormDerived {
  readonly canNavigateNext: boolean;
  readonly canNavigatePrevious: boolean;
  readonly screenTitle: string;
  readonly wrapperClassName: string;
}

type NoteEditFormModel = NoteEditFormDerived &
  NoteEditFormResources & {
    readonly properties: NoteEditFormProperties;
  };

type ShortcutHookOptions = Parameters<typeof useNoteEditorShortcuts>[0];
type ShortcutActionOptions = Pick<
  ShortcutHookOptions,
  | "onAddBefore"
  | "onDelete"
  | "onNavigateNext"
  | "onNavigatePrevious"
  | "onSaveRequest"
  | "shortcutsDisabled"
>;
type ShortcutStateOptions = Pick<
  ShortcutHookOptions,
  | "canNavigateNext"
  | "canNavigatePrevious"
  | "imagePreviewOpen"
  | "isCreateMode"
  | "loading"
  | "positionInvalid"
  | "saving"
  | "scrapeConflictOpen"
>;

const { canNavigateTo, resolveScreenTitle, resolveWrapperClassName } =
    noteEditFormHelpersModule,
  buildUseNoteFormOptions = function buildUseNoteFormOptions(
    properties: NoteEditFormProperties,
  ): Parameters<typeof useNoteForm>[0] {
    return {
      initialPositionMode: properties.initialPositionMode ?? "end",
      initialPositionReferenceId: properties.initialPositionReferenceId,
      noteId: properties.noteId,
      onDirtyChange: properties.onDirtyChange,
      onImagePreviewChange: properties.onImagePreviewChange,
      onReady: properties.onReady,
      onSaveSuccess: properties.onSaveSuccess,
      selectedCollectionId: properties.selectedCollectionId,
    };
  },
  useNoteEditFormResources = function useNoteEditFormResources(
    properties: NoteEditFormProperties,
  ): NoteEditFormResources {
    const imagesGroupId = useId(),
      tagsFieldReference = useRef<TagsFieldHandle | null>(null),
      editor = useNoteForm(buildUseNoteFormOptions(properties));
    return { editor, imagesGroupId, tagsFieldReference };
  },
  resolveNoteEditFormDerived = function resolveNoteEditFormDerived(
    properties: NoteEditFormProperties,
    editor: NoteEditFormEditor,
  ): NoteEditFormDerived {
    return {
      canNavigateNext: canNavigateTo(properties.nextNoteId, editor.saving),
      canNavigatePrevious: canNavigateTo(
        properties.previousNoteId,
        editor.saving,
      ),
      screenTitle: resolveScreenTitle(
        editor.isCreateMode,
        editor.form.denomination,
      ),
      wrapperClassName: resolveWrapperClassName(properties.overlay ?? false),
    };
  },
  createSaveIntentHandler = function createSaveIntentHandler(
    editor: NoteEditFormEditor,
  ): ShortcutActionOptions["onSaveRequest"] {
    return function handleSaveIntent(
      intent: Parameters<ShortcutActionOptions["onSaveRequest"]>[0],
    ): void {
      editor.setSaveIntent(intent);
      editor.formElementRef.current?.requestSubmit();
    };
  },
  buildShortcutActionOptions = function buildShortcutActionOptions(
    properties: NoteEditFormProperties,
    editor: NoteEditFormEditor,
  ): ShortcutActionOptions {
    return {
      onAddBefore: properties.onAddBefore,
      onDelete: properties.onDelete,
      onNavigateNext: properties.onNavigateNext,
      onNavigatePrevious: properties.onNavigatePrevious,
      onSaveRequest: createSaveIntentHandler(editor),
      shortcutsDisabled: properties.shortcutsDisabled ?? false,
    };
  },
  buildShortcutStateOptions = function buildShortcutStateOptions(
    model: NoteEditFormDerived & NoteEditFormResources,
  ): ShortcutStateOptions {
    return {
      canNavigateNext: model.canNavigateNext,
      canNavigatePrevious: model.canNavigatePrevious,
      imagePreviewOpen: model.editor.images.imagePreviewKey !== undefined,
      isCreateMode: model.editor.isCreateMode,
      loading: model.editor.loading,
      positionInvalid: model.editor.placement.positionInvalid,
      saving: model.editor.saving,
      scrapeConflictOpen: model.editor.scrape.scrapeConflictOverlayOpen,
    };
  },
  useNoteEditFormShortcuts = function useNoteEditFormShortcuts(
    properties: NoteEditFormProperties,
    model: NoteEditFormDerived & NoteEditFormResources,
  ): void {
    const actionOptions = buildShortcutActionOptions(properties, model.editor),
      stateOptions = buildShortcutStateOptions(model);
    useNoteEditorShortcuts({ ...actionOptions, ...stateOptions });
  },
  useNoteEditFormModel = function useNoteEditFormModel(
    properties: NoteEditFormProperties,
  ): NoteEditFormModel {
    const resources = useNoteEditFormResources(properties),
      derived = resolveNoteEditFormDerived(properties, resources.editor),
      model: NoteEditFormResources & NoteEditFormDerived = {
        ...resources,
        ...derived,
      };
    useNoteEditFormShortcuts(properties, model);
    return { ...model, properties };
  },
  noteEditFormModelModule = {
    useNoteEditFormModel,
  };

export default noteEditFormModelModule;
