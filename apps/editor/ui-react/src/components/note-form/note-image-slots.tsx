"use no memo";

import type { JSX } from "react";
import NoteImageSlotCard from "./note-image-slot-card";
import type ReadonlyNoteImages from "./note-image-slot-types";
import noteFormModule from "../../lib/note-form";

interface NoteImageSlotsProperties {
  readonly images: ReadonlyNoteImages;
  readonly imagesGroupId: string;
}

const { imageSlots } = noteFormModule,
  ImageSlotCardList = function ImageSlotCardList(
    properties: NoteImageSlotsProperties,
  ): JSX.Element {
    return (
      <div className="image-slot-grid">
        {imageSlots.map((slot) => {
          const returnValue = (
            <NoteImageSlotCard
              images={properties.images}
              imagesGroupId={properties.imagesGroupId}
              key={slot.key}
              slot={slot}
            />
          );
          return returnValue;
        })}
      </div>
    );
  },
  NoteImageSlots = function NoteImageSlots(
    properties: NoteImageSlotsProperties,
  ): JSX.Element {
    return (
      <div
        aria-labelledby={`${properties.imagesGroupId}-label`}
        className="field-block full-span"
        role="group"
      >
        {/* One group for the four Note images, so each card's image controls
          are announced as part of a named set instead of a run. */}
        <span id={`${properties.imagesGroupId}-label`}>Note images</span>
        <ImageSlotCardList {...properties} />
      </div>
    );
  };

export default NoteImageSlots;
