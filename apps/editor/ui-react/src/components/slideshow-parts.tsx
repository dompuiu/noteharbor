import type { ComponentProps, JSX } from "react";
import SlideshowFootModule from "./slideshow-layout";
import SlideshowPreview from "./slideshow-preview";
import SlideshowTopbar from "./slideshow-topbar";
import type SlideshowTypes from "./slideshow-types";

type SlideshowModel = SlideshowTypes["SlideshowModel"];
type PreviewProperties = ComponentProps<typeof SlideshowPreview>;
type TopbarProperties = ComponentProps<typeof SlideshowTopbar>;
type FootProperties = ComponentProps<typeof SlideshowFootModule.SlideshowFoot>;

interface ModelProperties {
  readonly model: SlideshowModel;
}

interface SlideshowSectionFrameProperties {
  readonly children: LockedReactNode;
  readonly model: SlideshowModel;
}

interface SlideshowPreviewSlotProperties {
  readonly model: SlideshowModel;
}

interface SlideshowTopbarSlotProperties {
  readonly model: SlideshowModel;
}

interface SlideshowLayoutSlotProperties {
  readonly model: SlideshowModel;
}

interface SlideshowFootSlotProperties {
  readonly model: SlideshowModel;
}

type PreviewDataKeys =
  | "canGoNext"
  | "canGoPrevious"
  | "collectionName"
  | "counterPosition"
  | "counterTotal"
  | "note"
  | "previewItem"
  | "previewItems"
  | "previewKind"
  | "readOnly";
type PreviewActionKeys =
  | "cancelPreviewMove"
  | "onClose"
  | "onEdit"
  | "onJumpPreview"
  | "onMovePreview"
  | "onPreviewEnd"
  | "onPreviewStart"
  | "requestPreviewMove";
type TopbarDataKeys =
  | "collectionName"
  | "currentIndex"
  | "filterConditions"
  | "note"
  | "noteCollectionName"
  | "notesLength"
  | "perNoteCollection"
  | "progressPercent"
  | "readOnly"
  | "walkingCopy";
type TopbarActionKeys = "onAdd" | "onClose" | "onCopy" | "onEdit" | "onJump";
type LayoutDataKeys =
  | "failedSources"
  | "holdFull"
  | "items"
  | "note"
  | "onFail"
  | "onOpen"
  | "onPreload"
  | "readOnly";

const { SlideshowFoot, SlideshowLayout } = SlideshowFootModule,
  createCopyHandler = function createCopyHandler(
    model: SlideshowModel,
  ): () => void {
    return (): void => {
      void model.actions.handleCopyNoteDetails();
    };
  },
  createTopbarJumpHandler = function createTopbarJumpHandler(
    model: SlideshowModel,
  ): (position: number) => void {
    return (position): void => {
      model.paced.cancelRoomMove();
      model.properties.onJump?.(position);
    };
  },
  createLayoutOpenHandler = function createLayoutOpenHandler(
    model: SlideshowModel,
  ): (kind: string, trigger: LockedHTMLButtonElement) => void {
    return (kind, trigger): void => {
      Reflect.set(model.foundation.previewTriggerRef, "current", trigger);
      model.paced.cancelRoomMove();
      model.properties.onOpenPreview?.(model.navigation.note.id, kind);
    };
  },
  createScreenReferenceSetter = function createScreenReferenceSetter(
    reference: LockedReferenceObject<LockedHTMLElement | null>,
  ): (element: LockedHTMLElement | null) => void {
    return (element): void => {
      Reflect.set(reference, "current", element);
    };
  },
  createTurnHandler = function createTurnHandler(
    model: SlideshowModel,
    offset: number,
  ): () => void {
    return (): void => {
      model.actions.moveSlideshow(offset);
    };
  },
  previewDataProperties = function previewDataProperties(
    model: SlideshowModel,
  ): Pick<PreviewProperties, PreviewDataKeys> {
    return {
      canGoNext: model.previewData.total > 1,
      canGoPrevious: model.previewData.total > 1,
      collectionName: model.navigation.noteCollectionName,
      counterPosition: model.previewData.displayState.previewSequenceIndex,
      counterTotal: model.previewData.total,
      note: model.navigation.note,
      previewItem: model.previewData.item,
      previewItems: model.previewData.items,
      previewKind: model.properties.previewKind,
      readOnly: model.properties.readOnly ?? false,
    };
  },
  previewActionProperties = function previewActionProperties(
    model: SlideshowModel,
  ): Pick<PreviewProperties, PreviewActionKeys> {
    return {
      cancelPreviewMove: model.paced.cancelPreviewMove,
      onClose: model.actions.leavePreview,
      onEdit: model.properties.onEdit,
      onJumpPreview: model.properties.onJumpPreview,
      onMovePreview: model.properties.onMovePreview,
      onPreviewEnd: model.properties.onPreviewEnd,
      onPreviewStart: model.properties.onPreviewStart,
      requestPreviewMove: model.paced.requestPreviewMove,
    };
  },
  topbarDataProperties = function topbarDataProperties(
    model: SlideshowModel,
  ): Pick<TopbarProperties, TopbarDataKeys> {
    return {
      collectionName: model.properties.collectionName ?? "Notes",
      currentIndex: model.properties.currentIndex,
      filterConditions: model.properties.filterConditions ?? [],
      note: model.navigation.note,
      noteCollectionName: model.navigation.noteCollectionName,
      notesLength: model.properties.notes.length,
      perNoteCollection: model.properties.perNoteCollection ?? false,
      progressPercent: model.display.progressPercent,
      readOnly: model.properties.readOnly ?? false,
      walkingCopy: model.display.walkingCopy,
    };
  },
  topbarActionProperties = function topbarActionProperties(
    model: SlideshowModel,
  ): Pick<TopbarProperties, TopbarActionKeys> {
    return {
      onAdd: model.properties.onAdd,
      onClose: model.properties.onClose,
      onCopy: createCopyHandler(model),
      onEdit: model.properties.onEdit,
      onJump: createTopbarJumpHandler(model),
    };
  },
  layoutDataProperties = function layoutDataProperties(
    model: SlideshowModel,
  ): Pick<ComponentProps<typeof SlideshowLayout>, LayoutDataKeys> {
    return {
      failedSources: model.foundation.failedPlateSources,
      holdFull: model.paced.walking || Boolean(model.previewData.item),
      items: model.previewData.items,
      note: model.navigation.note,
      onFail: model.foundation.markPlateFailed,
      onOpen: createLayoutOpenHandler(model),
      onPreload: model.actions.preloadPreviewItem,
      readOnly:
        (model.properties.readOnly ?? false) || !model.properties.onEdit,
    };
  },
  footProperties = function footProperties(
    model: SlideshowModel,
  ): FootProperties {
    return {
      nextNote: model.navigation.nextNote,
      onTurnNext: createTurnHandler(model, 1),
      onTurnPrevious: createTurnHandler(model, -1),
      previousNote: model.navigation.previousNote,
    };
  },
  SlideshowPreviewSlot = function SlideshowPreviewSlot({
    model,
  }: SlideshowPreviewSlotProperties): JSX.Element {
    return (
      <SlideshowPreview
        {...previewDataProperties(model)}
        {...previewActionProperties(model)}
      />
    );
  },
  SlideshowTopbarSlot = function SlideshowTopbarSlot({
    model,
  }: SlideshowTopbarSlotProperties): JSX.Element {
    return (
      <SlideshowTopbar
        {...topbarDataProperties(model)}
        {...topbarActionProperties(model)}
      />
    );
  },
  SlideshowLayoutSlot = function SlideshowLayoutSlot({
    model,
  }: SlideshowLayoutSlotProperties): JSX.Element {
    return <SlideshowLayout {...layoutDataProperties(model)} />;
  },
  SlideshowFootSlot = function SlideshowFootSlot({
    model,
  }: SlideshowFootSlotProperties): JSX.Element {
    return <SlideshowFoot {...footProperties(model)} />;
  },
  SlideshowPanelSlot = function SlideshowPanelSlot({
    model,
  }: ModelProperties): JSX.Element {
    return (
      <div className="slideshow-panel" inert={Boolean(model.previewData.item)}>
        <SlideshowTopbarSlot model={model} />
        <SlideshowLayoutSlot model={model} />
        <SlideshowFootSlot model={model} />
      </div>
    );
  },
  SlideshowSectionFrame = function SlideshowSectionFrame({
    children,
    model,
  }: SlideshowSectionFrameProperties): JSX.Element {
    return (
      <section
        aria-label={model.display.title}
        aria-modal={model.previewData.displayState.resolvedAriaModal}
        className="slideshow-screen slideshow-screen--overlay"
        inert={model.properties.keyboardDisabled ?? false}
        ref={createScreenReferenceSetter(model.foundation.screenRef)}
        role="dialog"
        tabIndex={-1}
      >
        {children}
      </section>
    );
  },
  SlideshowSurface = function SlideshowSurface({
    model,
  }: ModelProperties): JSX.Element | undefined {
    if (model.properties.notes.length === 0) {
      return undefined;
    }
    return (
      <SlideshowSectionFrame model={model}>
        <span aria-live="polite" className="slideshow-announcer">
          {model.display.announcement}
        </span>
        <SlideshowPreviewSlot model={model} />
        <SlideshowPanelSlot model={model} />
      </SlideshowSectionFrame>
    );
  };

export default SlideshowSurface;
