"use no memo";

import type { ImageSlot } from "../../lib/note-form";
import type { JSX } from "react";
import type ReadonlyNoteImages from "./note-image-slot-types";
import type noteImageSlotCardInteractionsModule from "./note-image-slot-card-interactions";
import noteImageSlotHelpersModule from "./note-image-slot-helpers";

type SlotActionItem = ReturnType<
  typeof noteImageSlotHelpersModule.buildSlotActions
>[number];
type SlotCardInteractions = ReturnType<
  typeof noteImageSlotCardInteractionsModule.useNoteImageSlotCardInteractions
>;

interface ImageSlotHeaderProperties {
  readonly hasSlotAction: boolean;
  readonly headerId: string;
  readonly images: ReadonlyNoteImages;
  readonly metaText: string;
  readonly previewSrc: string | undefined;
  readonly slot: ImageSlot;
  readonly slotActions: readonly SlotActionItem[];
  readonly slotName: string;
}

interface ImageSlotDropzoneProperties {
  readonly content: LockedReactNode;
  readonly dropzoneClassName: string;
  readonly interactions: SlotCardInteractions;
  readonly slotName: string;
}

interface ImageSlotGenerateToggleProperties {
  readonly headerId: string;
  readonly images: ReadonlyNoteImages;
  readonly interactions: SlotCardInteractions;
  readonly slot: ImageSlot;
}

interface ImageSlotFileInputProperties {
  readonly interactions: SlotCardInteractions;
}

const { ImageSlotHeaderMeta } = noteImageSlotHelpersModule,
  ImageSlotHeader = function ImageSlotHeader(
    properties: ImageSlotHeaderProperties,
  ): JSX.Element {
    return (
      <div className="image-slot-header">
        <strong id={properties.headerId}>{properties.slotName}</strong>
        <ImageSlotHeaderMeta {...properties} />
      </div>
    );
  },
  ImageSlotDropzone = function ImageSlotDropzone(
    properties: ImageSlotDropzoneProperties,
  ): JSX.Element {
    return (
      <button
        aria-label={`Choose or drop ${properties.slotName}`}
        className={`image-dropzone${properties.dropzoneClassName}`}
        onBlur={properties.interactions.handleBlur}
        onClick={properties.interactions.handleClick}
        onDragOver={properties.interactions.handleDragOver}
        onDrop={properties.interactions.handleDrop}
        onFocus={properties.interactions.handleFocus}
        onPaste={properties.interactions.handlePaste}
        onPointerDown={properties.interactions.handlePointerDown}
        type="button"
      >
        {properties.content}
      </button>
    );
  },
  ImageSlotGenerateToggle = function ImageSlotGenerateToggle(
    properties: ImageSlotGenerateToggleProperties,
  ): JSX.Element {
    return (
      <label className="image-generate-toggle">
        <input
          aria-describedby={properties.headerId}
          checked={properties.images.generatedThumbnails[properties.slot.type]}
          onChange={properties.interactions.handleGenerateChange}
          type="checkbox"
        />
        <span>Generate thumbnail</span>
      </label>
    );
  },
  ImageSlotFileInput = function ImageSlotFileInput(
    properties: ImageSlotFileInputProperties,
  ): JSX.Element {
    return (
      <input
        accept="image/*"
        className="image-slot-input"
        onChange={properties.interactions.handleFileChange}
        ref={properties.interactions.setFileInputReference}
        type="file"
      />
    );
  },
  noteImageSlotCardPartsModule = {
    ImageSlotDropzone,
    ImageSlotFileInput,
    ImageSlotGenerateToggle,
    ImageSlotHeader,
  };

export default noteImageSlotCardPartsModule;
