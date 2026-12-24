import type { ComponentProps, JSX } from "react";
import type {
  PreviewItem,
  PreviewSequenceItem,
} from "../lib/slideshow-preview";
import type DomainTypes from "../types/domain";
import ImagePopover from "./image-popover";
import noteLabelsModule from "../lib/note-labels";

interface SlideshowPreviewProperties {
  readonly cancelPreviewMove: () => void;
  readonly canGoNext: boolean;
  readonly canGoPrevious: boolean;
  readonly collectionName: string;
  readonly counterPosition: number;
  readonly counterTotal: number;
  readonly note: DomainTypes.Note | undefined;
  readonly onClose: () => void;
  readonly onEdit?: (noteId: number) => void;
  readonly onJumpPreview?: (position: number) => void;
  readonly onMovePreview?: (offset: number) => void;
  readonly onPreviewEnd?: () => boolean | undefined;
  readonly onPreviewStart?: () => boolean | undefined;
  readonly previewItem: PreviewSequenceItem | undefined;
  readonly previewItems: readonly PreviewItem[];
  readonly previewKind: string | undefined;
  readonly readOnly: boolean;
  readonly requestPreviewMove: (move: () => void) => void;
}

type PopoverProperties = ComponentProps<typeof ImagePopover>;
type IdentityKeys =
  | "alt"
  | "availableSides"
  | "canGoNext"
  | "canGoPrevious"
  | "collectionName"
  | "counterPosition"
  | "counterTotal";
type MediaKeys =
  | "noteKey"
  | "noteLabel"
  | "placeholderText"
  | "side"
  | "src"
  | "thumb";
type ActionKeys =
  | "onClose"
  | "onEdit"
  | "onJump"
  | "onNext"
  | "onPreviewEnd"
  | "onPreviewStart"
  | "onPrevious"
  | "onSelectSide";

const { getNoteDisplayLabel } = noteLabelsModule,
  previewAvailableSides = function previewAvailableSides(
    previewItems: readonly PreviewItem[],
  ): readonly string[] {
    return previewItems
      .filter((item) => item.src !== undefined && item.src !== "")
      .map((item) => item.kind);
  },
  createEditPreviewHandler = function createEditPreviewHandler(
    properties: SlideshowPreviewProperties,
    noteId: number,
  ): (() => void) | undefined {
    if (properties.readOnly || !properties.onEdit) {
      return undefined;
    }
    return (): void => {
      properties.onClose();
      properties.onEdit?.(noteId);
    };
  },
  createJumpPreviewHandler = function createJumpPreviewHandler(
    properties: SlideshowPreviewProperties,
  ): (position: number) => void {
    return (position): void => {
      properties.cancelPreviewMove();
      properties.onJumpPreview?.(position);
    };
  },
  createPreviewMoveHandler = function createPreviewMoveHandler(
    properties: SlideshowPreviewProperties,
    offset: number,
  ): () => void {
    return (): void => {
      properties.requestPreviewMove((): void => {
        properties.onMovePreview?.(offset);
      });
    };
  },
  createPreviewBoundaryHandler = function createPreviewBoundaryHandler(
    properties: SlideshowPreviewProperties,
    callback: (() => boolean | undefined) | undefined,
  ): () => boolean | undefined {
    return (): boolean | undefined => {
      properties.cancelPreviewMove();
      return callback?.();
    };
  },
  sideOffset = function sideOffset(kind: string): number {
    if (kind === "back") {
      return 1;
    }
    return -1;
  },
  createSelectSideHandler = function createSelectSideHandler(
    properties: SlideshowPreviewProperties,
  ): (kind: string) => void {
    return (kind): void => {
      const value = sideOffset(kind);
      properties.requestPreviewMove((): void => {
        properties.onMovePreview?.(value);
      });
    };
  },
  previewPopoverIdentityProperties = function previewPopoverIdentityProperties(
    properties: SlideshowPreviewProperties,
    availableSides: readonly string[],
  ): Pick<PopoverProperties, IdentityKeys> {
    return {
      alt: properties.previewItem?.alt ?? "",
      availableSides,
      canGoNext: properties.canGoNext,
      canGoPrevious: properties.canGoPrevious,
      collectionName: properties.collectionName,
      counterPosition: properties.counterPosition,
      counterTotal: properties.counterTotal,
    };
  },
  previewPopoverMediaProperties = function previewPopoverMediaProperties(
    properties: SlideshowPreviewProperties,
    note: DomainTypes.Note,
  ): Pick<PopoverProperties, MediaKeys> {
    const { previewItem } = properties;
    return {
      noteKey: note.id,
      noteLabel: getNoteDisplayLabel(note),
      placeholderText: `No scraped ${previewItem?.label.toLowerCase()} image exists for this note yet.`,
      side: properties.previewKind,
      src: previewItem?.src,
      thumb: previewItem?.thumb,
    };
  },
  createPreviewBoundaryHandlers = function createPreviewBoundaryHandlers(
    properties: SlideshowPreviewProperties,
  ): Pick<PopoverProperties, "onPreviewEnd" | "onPreviewStart"> {
    return {
      onPreviewEnd: createPreviewBoundaryHandler(
        properties,
        properties.onPreviewEnd,
      ),
      onPreviewStart: createPreviewBoundaryHandler(
        properties,
        properties.onPreviewStart,
      ),
    };
  },
  previewPopoverActionProperties = function previewPopoverActionProperties(
    properties: SlideshowPreviewProperties,
    noteId: number,
  ): Pick<PopoverProperties, ActionKeys> {
    return {
      onClose: properties.onClose,
      onEdit: createEditPreviewHandler(properties, noteId),
      onJump: createJumpPreviewHandler(properties),
      onNext: createPreviewMoveHandler(properties, 1),
      onPrevious: createPreviewMoveHandler(properties, -1),
      onSelectSide: createSelectSideHandler(properties),
      ...createPreviewBoundaryHandlers(properties),
    };
  },
  // The nested image popover and the paging it drives. It renders nothing when
  // No preview is open, so the room can always mount it.
  SlideshowPreview = function SlideshowPreview(
    properties: SlideshowPreviewProperties,
  ): JSX.Element | undefined {
    const { note } = properties;
    if (!properties.previewItem || !note) {
      return undefined;
    }
    return (
      <ImagePopover
        {...previewPopoverIdentityProperties(
          properties,
          previewAvailableSides(properties.previewItems),
        )}
        {...previewPopoverMediaProperties(properties, note)}
        {...previewPopoverActionProperties(properties, note.id)}
      />
    );
  };

export default SlideshowPreview;
