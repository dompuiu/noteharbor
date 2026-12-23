import type { JSX } from "react";
import NoteImageSlotCard from "./note-image-slot-card";
import type ReadonlyNoteImages from "./note-image-slot-types";
import noteFormModule from "../../lib/note-form";

interface NoteImageSlotsProperties {
  readonly images: ReadonlyNoteImages;
  readonly imagesGroupId: string;
}

const { imageSlots } = noteFormModule,
  NoteImageSlots = function NoteImageSlots({
    images,
    imagesGroupId,
  }: NoteImageSlotsProperties): JSX.Element {
    return (
      <div
        aria-labelledby={`${imagesGroupId}-label`}
        className="field-block full-span"
        role="group"
      >
        {/* One group for the four Note images, so each card's image controls
          are announced as part of a named set instead of a run. */}
        <span id={`${imagesGroupId}-label`}>Note images</span>
        <div className="image-slot-grid">
          {imageSlots.map((slot) => {
            const returnValue = (
              <NoteImageSlotCard
                images={images}
                imagesGroupId={imagesGroupId}
                key={slot.key}
                slot={slot}
              />
            );
            return returnValue;
          })}
        </div>
      </div>
    );
  };

export default NoteImageSlots;
