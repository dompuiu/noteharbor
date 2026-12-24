import PERCENT_SCALE from "../lib/percent";
import type SlideshowTypes from "./slideshow-types";
import imagePreloadModule from "../lib/image-preload";
import showcaseFocus from "./slideshow-focus";
import slideshowDisplayModule from "./slideshow-display";
import slideshowFoundationModule from "./use-slideshow-foundation";
import slideshowPreviewModule from "../lib/slideshow-preview";
import { useEffect } from "react";
import useSlideshowKeys from "../lib/use-slideshow-keys";

type SlideshowProperties = SlideshowTypes["SlideshowProperties"];
type SlideshowNavigation = SlideshowTypes["SlideshowNavigation"];
type SlideshowDisplay = SlideshowTypes["SlideshowDisplay"];
type SlideshowPreviewData = SlideshowTypes["SlideshowPreviewData"];
type SlideshowModel = SlideshowTypes["SlideshowModel"];
type SlideshowActions = SlideshowTypes["SlideshowActions"];
type SlideshowFoundation = SlideshowTypes["SlideshowFoundation"];
type SlideshowPacedMoves = SlideshowTypes["SlideshowPacedMoves"];
type SlideshowKeyOptions = Parameters<typeof useSlideshowKeys>[0];
type KeyDataProperties = Pick<
  SlideshowKeyOptions,
  | "cancelMove"
  | "currentIndex"
  | "enabled"
  | "failedPlateSources"
  | "note"
  | "notesLength"
  | "previewItems"
  | "previewOpen"
  | "screenRef"
>;
type KeyActionProperties = Pick<
  SlideshowKeyOptions,
  | "move"
  | "onAdd"
  | "onChangeIndex"
  | "onClose"
  | "onEdit"
  | "onOpenPreview"
  | "readOnly"
>;

interface SlideshowBase {
  readonly display: SlideshowDisplay;
  readonly foundation: SlideshowFoundation;
  readonly navigation: SlideshowNavigation;
  readonly paced: SlideshowPacedMoves;
}

interface SlideshowActionContext {
  readonly foundation: SlideshowFoundation;
  readonly navigation: SlideshowNavigation;
  readonly paced: SlideshowPacedMoves;
}

interface SlideshowEffectContext {
  readonly actions: SlideshowActions;
  readonly base: SlideshowBase;
  readonly previewData: SlideshowPreviewData;
}

const {
    findPreviewIndex,
    getNeighbourNote,
    getNeighbouringThumbs,
    getNoteAnnouncement,
    getPreviewSequence,
    getSlideshowTitle,
    getWalkProgressCopy,
    resolveNoteCollectionName,
  } = slideshowPreviewModule,
  { neighbouringImageSources, useImagePreload } = imagePreloadModule,
  {
    buildSlideshowDisplayState,
    createSlideshowActions,
    itemAt,
    resolvePreviewItems,
  } = slideshowDisplayModule,
  { syncSlideshowFocus } = showcaseFocus,
  { useSlideshowFoundation, useSlideshowPacedMoves } =
    slideshowFoundationModule,
  useSlideshowNavigation = function useSlideshowNavigation(
    properties: SlideshowProperties,
  ): SlideshowNavigation {
    const note = properties.notes[properties.currentIndex];
    return {
      nextNote: getNeighbourNote(properties.notes, properties.currentIndex, 1),
      note,
      noteCollectionName: resolveNoteCollectionName(
        note,
        properties.collectionNames,
        properties.collectionName ?? "Notes",
      ),
      previousNote: getNeighbourNote(
        properties.notes,
        properties.currentIndex,
        -1,
      ),
    };
  },
  useSlideshowDisplay = function useSlideshowDisplay(
    properties: SlideshowProperties,
    note: SlideshowProperties["notes"][number],
  ): SlideshowDisplay {
    return {
      announcement: getNoteAnnouncement(
        note,
        properties.currentIndex,
        properties.notes.length,
      ),
      progressPercent:
        ((properties.currentIndex + 1) / properties.notes.length) *
        PERCENT_SCALE,
      title: getSlideshowTitle(note),
      walkingCopy: getWalkProgressCopy(properties.notes.length),
    };
  },
  useSlideshowBase = function useSlideshowBase(
    properties: SlideshowProperties,
  ): SlideshowBase {
    const foundation = useSlideshowFoundation(properties.previewKind),
      paced = useSlideshowPacedMoves(),
      navigation = useSlideshowNavigation(properties),
      display = useSlideshowDisplay(properties, navigation.note);
    return { display, foundation, navigation, paced };
  },
  useSlideshowActionState = function useSlideshowActionState(
    properties: SlideshowProperties,
    context: SlideshowActionContext,
  ): SlideshowActions {
    return createSlideshowActions({
      cancelPreviewMove: context.paced.cancelPreviewMove,
      currentIndex: properties.currentIndex,
      note: context.navigation.note,
      notesLength: properties.notes.length,
      onChangeIndex: properties.onChangeIndex,
      onClosePreview: properties.onClosePreview,
      onCopy: properties.onCopy,
      requestRoomMove: context.paced.requestRoomMove,
      shellToastRef: context.foundation.shellToastRef,
    });
  },
  useSlideshowPreviewData = function useSlideshowPreviewData(
    properties: SlideshowProperties,
    note: SlideshowProperties["notes"][number],
  ): SlideshowPreviewData {
    const sequence = getPreviewSequence(
        properties.notes,
        properties.previewKind,
      ),
      index = findPreviewIndex(sequence, note, properties.previewKind),
      item = itemAt(sequence, index),
      items = resolvePreviewItems(note, properties.notes.length);
    return {
      displayState: buildSlideshowDisplayState(index, item),
      index,
      item,
      items,
      sequence,
      total: sequence.length,
    };
  },
  useSlideshowPreload = function useSlideshowPreload(
    properties: SlideshowProperties,
    previewData: SlideshowPreviewData,
  ): void {
    const neighbouringThumbs = getNeighbouringThumbs(
        properties.notes,
        properties.currentIndex,
      ),
      neighbouringPreviewImages = neighbouringImageSources(
        previewData.sequence,
        previewData.index,
      );
    useImagePreload(neighbouringThumbs, { cache: "thumbnail" });
    useImagePreload(neighbouringPreviewImages, {
      decode: true,
      delay: 250,
      priority: "low",
    });
  },
  useSlideshowFocusSync = function useSlideshowFocusSync(
    properties: SlideshowProperties,
    foundation: SlideshowFoundation,
  ): void {
    useEffect(() => {
      syncSlideshowFocus({
        keyboardDisabled: properties.keyboardDisabled ?? false,
        previewKind: properties.previewKind,
        previewOpenRef: foundation.previewOpenRef,
        previewTriggerRef: foundation.previewTriggerRef,
        screenRef: foundation.screenRef,
      });
    }, [
      properties.keyboardDisabled,
      properties.previewKind,
      foundation.previewTriggerRef,
      foundation.screenRef,
      foundation.previewOpenRef,
    ]);
  },
  slideshowKeyDataOptions = function slideshowKeyDataOptions(
    properties: SlideshowProperties,
    context: SlideshowEffectContext,
  ): KeyDataProperties {
    return {
      cancelMove: context.base.paced.cancelRoomMove,
      currentIndex: properties.currentIndex,
      enabled: !(properties.keyboardDisabled ?? false),
      failedPlateSources: context.base.foundation.failedPlateSources,
      note: context.base.navigation.note,
      notesLength: properties.notes.length,
      previewItems: context.previewData.items,
      previewOpen: Boolean(properties.previewKind),
      screenRef: context.base.foundation.screenRef,
    };
  },
  slideshowKeyActionOptions = function slideshowKeyActionOptions(
    properties: SlideshowProperties,
    context: SlideshowEffectContext,
  ): KeyActionProperties {
    return {
      move: context.actions.moveSlideshow,
      onAdd: properties.onAdd,
      onChangeIndex: properties.onChangeIndex,
      onClose: properties.onClose,
      onEdit: properties.onEdit,
      onOpenPreview: properties.onOpenPreview,
      readOnly: properties.readOnly ?? false,
    };
  },
  useSlideshowKeyboardState = function useSlideshowKeyboardState(
    properties: SlideshowProperties,
    context: SlideshowEffectContext,
  ): void {
    const options: SlideshowKeyOptions = {
      ...slideshowKeyDataOptions(properties, context),
      ...slideshowKeyActionOptions(properties, context),
    };
    useSlideshowKeys(options);
  },
  useSlideshowEffects = function useSlideshowEffects(
    properties: SlideshowProperties,
    context: SlideshowEffectContext,
  ): void {
    useSlideshowPreload(properties, context.previewData);
    useSlideshowFocusSync(properties, context.base.foundation);
    useSlideshowKeyboardState(properties, context);
  },
  useSlideshowModel = function useSlideshowModel(
    properties: SlideshowProperties,
  ): SlideshowModel {
    const base = useSlideshowBase(properties),
      actions = useSlideshowActionState(properties, base),
      previewData = useSlideshowPreviewData(properties, base.navigation.note),
      effectContext = { actions, base, previewData };
    useSlideshowEffects(properties, effectContext);
    return {
      actions,
      display: base.display,
      foundation: base.foundation,
      navigation: base.navigation,
      paced: base.paced,
      previewData,
      properties,
    };
  },
  slideshowStateModule = {
    useSlideshowModel,
  };

export default slideshowStateModule;
