"use no memo";

import type { ComponentProps, JSX } from "react";
import ImagePopover from "./image-popover";
import NoteEditorFormFields from "./note-edit-form-fields";
import NoteEditorHeader from "./note-form/note-editor-header";
import ScrapedDetailsPanel from "./note-form/scraped-details-panel";
import noteEditFormHelpersModule from "./note-edit-form-helpers";
import type noteEditFormModelModule from "./note-edit-form-model";
import toastModule from "./toast";

type NoteEditFormModel = ReturnType<
  typeof noteEditFormModelModule.useNoteEditFormModel
>;
type ReadonlyModel = NoteEditFormModel;
type HeaderProperties = ComponentProps<typeof NoteEditorHeader>;
type ImagePopoverProperties = ComponentProps<typeof ImagePopover>;
type HeaderDataProperties = Pick<
  HeaderProperties,
  | "canNavigateNext"
  | "canNavigatePrevious"
  | "cancelHref"
  | "cancelLabel"
  | "captionCollection"
  | "currentNotePosition"
  | "hasTargetCollection"
  | "isCreateMode"
  | "positionInvalid"
  | "saving"
  | "screenTitle"
  | "showCounter"
  | "totalNotesInView"
>;
type HeaderHandlerProperties = Pick<
  HeaderProperties,
  | "onAddBefore"
  | "onCancel"
  | "onCopyDetails"
  | "onJumpToPosition"
  | "onNavigateNext"
  | "onNavigatePrevious"
  | "onPasteDetails"
  | "onSaveIntent"
>;
type ImagePreviewDataProperties = Pick<
  ImagePopoverProperties,
  | "alt"
  | "availableSides"
  | "canGoNext"
  | "canGoPrevious"
  | "collectionName"
  | "counterPosition"
  | "counterTotal"
  | "noteKey"
  | "noteLabel"
  | "side"
  | "src"
  | "thumb"
>;
type ImagePreviewCloseProperties = Pick<
  ImagePopoverProperties,
  "onClose" | "onJump" | "onNext"
>;
type ImagePreviewStepProperties = Pick<
  ImagePopoverProperties,
  "onPreviewEnd" | "onPreviewStart" | "onPrevious" | "onSelectSide"
>;
type ImagePreviewItem = NonNullable<
  NoteEditFormModel["editor"]["images"]["imagePreviewItem"]
>;

const { Toast } = toastModule,
  { NoteEditorDangerZone } = noteEditFormHelpersModule,
  buildHeaderDataProperties = function buildHeaderDataProperties(
    model: ReadonlyModel,
  ): HeaderDataProperties {
    return {
      canNavigateNext: model.canNavigateNext,
      canNavigatePrevious: model.canNavigatePrevious,
      cancelHref: model.editor.cancelHref,
      cancelLabel: model.properties.cancelLabel ?? "Cancel",
      captionCollection: model.editor.placement.captionCollection,
      currentNotePosition: model.properties.currentNotePosition,
      hasTargetCollection: model.editor.placement.hasTargetCollection,
      isCreateMode: model.editor.isCreateMode,
      positionInvalid: model.editor.placement.positionInvalid,
      saving: model.editor.saving,
      screenTitle: model.screenTitle,
      showCounter: model.properties.showCounter ?? true,
      totalNotesInView: model.properties.totalNotesInView ?? 0,
    };
  },
  buildHeaderHandlerProperties = function buildHeaderHandlerProperties(
    model: ReadonlyModel,
  ): HeaderHandlerProperties {
    return {
      onAddBefore: model.properties.onAddBefore,
      onCancel: model.properties.onCancel,
      onCopyDetails: (): void => {
        void model.editor.handleCopyNoteDetails();
      },
      onJumpToPosition: model.properties.onJumpToPosition,
      onNavigateNext: model.properties.onNavigateNext,
      onNavigatePrevious: model.properties.onNavigatePrevious,
      onPasteDetails: (): void => {
        void model.editor.handlePasteNoteDetails();
      },
      onSaveIntent: model.editor.setSaveIntent,
    };
  },
  NoteEditorHeaderSection = function NoteEditorHeaderSection(
    model: ReadonlyModel,
  ): JSX.Element {
    const headerProperties = {
      ...buildHeaderDataProperties(model),
      ...buildHeaderHandlerProperties(model),
    };
    return <NoteEditorHeader {...headerProperties} />;
  },
  NoteEditorErrorSection = function NoteEditorErrorSection(
    model: ReadonlyModel,
  ): JSX.Element | undefined {
    if (!model.editor.error) {
      return undefined;
    }
    return (
      <p className="error-text" role="alert">
        {model.editor.error}
      </p>
    );
  },
  NoteEditorFieldsSection = function NoteEditorFieldsSection(
    model: ReadonlyModel,
  ): JSX.Element {
    return (
      <NoteEditorFormFields
        editor={model.editor}
        imagesGroupId={model.imagesGroupId}
        selectedCollectionId={model.properties.selectedCollectionId}
        tagsFieldRef={model.tagsFieldReference}
      />
    );
  },
  NoteEditorDangerSection = function NoteEditorDangerSection(
    model: ReadonlyModel,
  ): JSX.Element | undefined {
    if (model.editor.isCreateMode || model.properties.onDelete === undefined) {
      return undefined;
    }
    return (
      <NoteEditorDangerZone
        onDelete={model.properties.onDelete}
        saving={model.editor.saving}
      />
    );
  },
  NoteEditorAnnouncer = function NoteEditorAnnouncer(
    model: ReadonlyModel,
  ): JSX.Element {
    return (
      <p
        aria-atomic="true"
        aria-live="polite"
        className="note-editor-announcer"
      >
        {model.editor.saveAnnouncement}
      </p>
    );
  },
  NoteEditorToastSection = function NoteEditorToastSection(
    model: ReadonlyModel,
  ): JSX.Element | undefined {
    const toast = model.editor.scrape.scrapeToast;
    if (toast === undefined || toast.length === 0) {
      return undefined;
    }
    return <Toast tone="danger">{toast}</Toast>;
  },
  NoteEditFormPanel = function NoteEditFormPanel(
    model: ReadonlyModel,
  ): JSX.Element {
    return (
      <div className="panel">
        <NoteEditorHeaderSection {...model} />
        <NoteEditorErrorSection {...model} />
        <NoteEditorAnnouncer {...model} />
        <NoteEditorToastSection {...model} />
        <NoteEditorFieldsSection {...model} />
        <ScrapedDetailsPanel
          scrapeDetails={model.editor.scrape.scrapeDetails}
        />
        <NoteEditorDangerSection {...model} />
      </div>
    );
  },
  resolveImagePreviewSides = function resolveImagePreviewSides(
    model: ReadonlyModel,
  ): readonly string[] {
    return model.editor.images.imagePreviewItems.map(
      (previewItem) => previewItem.type,
    );
  },
  buildImagePreviewDataProperties = function buildImagePreviewDataProperties(
    model: ReadonlyModel,
    item: ImagePreviewItem,
  ): ImagePreviewDataProperties {
    const { images } = model.editor;
    return {
      alt: item.alt,
      availableSides: resolveImagePreviewSides(model),
      canGoNext: images.canPageImagePreview,
      canGoPrevious: images.canPageImagePreview,
      collectionName: model.editor.placement.captionCollection?.name ?? "",
      counterPosition: images.imagePreviewIndex + 1,
      counterTotal: images.imagePreviewItems.length,
      noteKey: Number(model.properties.noteId) || 0,
      noteLabel: images.previewNoteLabel,
      side: item.type,
      src: item.src,
      thumb: item.thumb,
    };
  },
  buildImagePreviewCloseProperties = function buildImagePreviewCloseProperties(
    model: ReadonlyModel,
  ): ImagePreviewCloseProperties {
    const { images } = model.editor;
    return {
      onClose: images.closeImagePreview,
      onJump: (position): void => {
        images.showImagePreview(position - 1);
      },
      onNext: (): void => {
        images.moveImagePreview(1);
      },
    };
  },
  buildImagePreviewStepProperties = function buildImagePreviewStepProperties(
    model: ReadonlyModel,
  ): ImagePreviewStepProperties {
    const { images } = model.editor;
    return {
      onPreviewEnd: (): boolean | undefined =>
        images.showImagePreview(images.imagePreviewItems.length - 1),
      onPreviewStart: (): boolean | undefined => images.showImagePreview(0),
      onPrevious: (): void => {
        images.moveImagePreview(-1);
      },
      onSelectSide: images.selectImagePreviewSide,
    };
  },
  buildImagePreviewProperties = function buildImagePreviewProperties(
    model: ReadonlyModel,
    item: ImagePreviewItem,
  ): ImagePopoverProperties {
    return {
      ...buildImagePreviewDataProperties(model, item),
      ...buildImagePreviewCloseProperties(model),
      ...buildImagePreviewStepProperties(model),
    };
  },
  NoteEditFormImagePreviewSection = function NoteEditFormImagePreviewSection(
    model: ReadonlyModel,
  ): JSX.Element | undefined {
    const item = model.editor.images.imagePreviewItem;
    if (item === undefined) {
      return undefined;
    }
    return <ImagePopover {...buildImagePreviewProperties(model, item)} />;
  },
  noteEditFormPartsModule = {
    NoteEditFormImagePreviewSection,
    NoteEditFormPanel,
  };

export default noteEditFormPartsModule;
