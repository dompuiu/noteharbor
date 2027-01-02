import type Slideshow from "./slideshow";
import type allNotesScreenModelModule from "./all-notes-screen-model";
import { merge } from "solid-js";

type ScreenModel = ReturnType<
  typeof allNotesScreenModelModule.useAllNotesScreenModel
>;
type SlideshowProperties = Parameters<typeof Slideshow>[0];
type BaseKeys =
  | "collectionName"
  | "currentIndex"
  | "perNoteCollection"
  | "previewKind";
type DataKeys = "filterConditions" | "keyboardDisabled" | "notes";
type NavigationKeys = "onChangeIndex" | "onClose" | "onClosePreview" | "onEdit";
type PreviewKeys =
  | "onJump"
  | "onJumpPreview"
  | "onMovePreview"
  | "onOpenPreview";
type EdgeKeys = "onPreviewEnd" | "onPreviewStart";

const createSlideshowBaseProperties = function createSlideshowBaseProperties(
    model: ScreenModel,
  ): Pick<SlideshowProperties, BaseKeys> {
    const { route } = model.query.base.persisted,
      { slideshowIndex } = model.query.slideshow;
    return {
      collectionName: "All notes",
      get currentIndex(): number {
        return slideshowIndex();
      },
      perNoteCollection: true,
      get previewKind(): string | undefined {
        return route.previewKind();
      },
    };
  },
  createSlideshowDataProperties = function createSlideshowDataProperties(
    model: ScreenModel,
  ): Pick<SlideshowProperties, DataKeys> {
    const { details, slideshow } = model.query,
      { editState } = model.editors;
    return {
      get filterConditions(): SlideshowProperties["filterConditions"] {
        return details.conditions();
      },
      get keyboardDisabled(): boolean {
        return Boolean(editState.editingNote()) || editState.isConfirmOpen();
      },
      get notes(): SlideshowProperties["notes"] {
        return slideshow.slideshowData.slideshowNotes;
      },
    };
  },
  createSlideshowNavigationProperties =
    function createSlideshowNavigationProperties(
      model: ScreenModel,
    ): Pick<SlideshowProperties, NavigationKeys> {
      const { route } = model.query.base.persisted,
        { visibleNotes } = model.query.details;
      return {
        onChangeIndex: (updater): void => {
          route.handleChangeSlideshowIndex(updater, visibleNotes());
        },
        onClose: (): void => {
          route.handleCloseSlideshow();
        },
        onClosePreview: route.handleClosePreview,
        onEdit: model.editors.editHandlers.handleEditNote,
      };
    },
  createSlideshowPreviewProperties = function createSlideshowPreviewProperties(
    model: ScreenModel,
  ): Pick<SlideshowProperties, PreviewKeys> {
    const { route } = model.query.base.persisted,
      { visibleNotes } = model.query.details;
    return {
      onJump: (position): void => {
        route.handleChangeSlideshowIndex(position - 1, visibleNotes());
      },
      onJumpPreview: (position): void => {
        route.jumpToPreview(position, visibleNotes());
      },
      onMovePreview: (offset): void => {
        route.movePreview(offset, visibleNotes());
      },
      onOpenPreview: route.handleOpenPreview,
    };
  },
  createSlideshowEdgeProperties = function createSlideshowEdgeProperties(
    model: ScreenModel,
  ): Pick<SlideshowProperties, EdgeKeys> {
    const { route } = model.query.base.persisted,
      { visibleNotes } = model.query.details;
    return {
      onPreviewEnd: (): boolean => route.jumpPreview("end", visibleNotes()),
      onPreviewStart: (): boolean => route.jumpPreview("start", visibleNotes()),
    };
  },
  createSlideshowProperties = function createSlideshowProperties(
    model: ScreenModel,
  ): SlideshowProperties {
    return merge(
      createSlideshowBaseProperties(model),
      createSlideshowDataProperties(model),
      createSlideshowNavigationProperties(model),
      createSlideshowPreviewProperties(model),
      createSlideshowEdgeProperties(model),
    );
  },
  allNotesSlideshowPropertiesModule = {
    createSlideshowProperties,
  };

export default allNotesSlideshowPropertiesModule;
