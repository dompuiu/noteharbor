"use no memo";

import type { ImageSlot } from "../../lib/note-form";
import type { JSX } from "react";
import type ReadonlyNoteImages from "./note-image-slot-types";
import noteImageSlotCardInteractionsModule from "./note-image-slot-card-interactions";
import noteImageSlotCardModelModule from "./note-image-slot-card-model";
import noteImageSlotCardPartsModule from "./note-image-slot-card-parts";

interface NoteImageSlotCardProperties {
  readonly images: ReadonlyNoteImages;
  readonly imagesGroupId: string;
  readonly slot: ImageSlot;
}

const { buildSlotCardModel } = noteImageSlotCardModelModule,
  { useNoteImageSlotCardInteractions } = noteImageSlotCardInteractionsModule,
  {
    ImageSlotDropzone,
    ImageSlotFileInput,
    ImageSlotGenerateToggle,
    ImageSlotHeader,
  } = noteImageSlotCardPartsModule,
  NoteImageSlotCard = function NoteImageSlotCard(
    properties: NoteImageSlotCardProperties,
  ): JSX.Element {
    const model = buildSlotCardModel(properties),
      interactions = useNoteImageSlotCardInteractions(properties);
    return (
      <div
        aria-labelledby={model.headerId}
        className={`image-slot-card image-slot-card--${properties.slot.variant}`}
        role="group"
      >
        <ImageSlotHeader {...model} />
        <ImageSlotDropzone {...model} interactions={interactions} />
        {model.showGenerateOption && (
          <ImageSlotGenerateToggle {...model} interactions={interactions} />
        )}
        <ImageSlotFileInput interactions={interactions} />
      </div>
    );
  };

export default NoteImageSlotCard;
