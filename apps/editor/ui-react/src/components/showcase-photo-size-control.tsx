import { type KeyboardEvent as ReactKeyboardEvent, useId } from "react";
import photoSizeModule from "../lib/photo-size";

interface ShowcasePhotoSizeControlProperties {
  onArrowDown?: () => void;
  onChange: (value: string) => void;
  value: string;
}

// The three-way note photo size control (Small / Medium / Large). It is a
// Labelled radio group so a keyboard or screen reader gets one-of-three
// Semantics; the screen owns the remembered value and this stays
// Presentational. The options print their initial as a compact letter in the
// Pill (the prototype's S / M / L), while the full word stays as the
// Accessible name and the hover `title`.
//
// A `div[role=group]` (not fieldset/legend) keeps the caption and the pill on
// One flex row so the pill centers with the toolbar's trailing controls — a
// Legend always renders on its own row above the pill.
//
// Only Left/Right change the size (the radios' native behaviour); Up never
// Changes it, and Down hands focus to the current level's cards through
// `onArrowDown` instead of moving the selection.
const { PHOTO_SIZE_OPTIONS } = photoSizeModule,
  PhotoSizeOption = function PhotoSizeOption({
    label,
    letter,
    onChange,
    selected,
    value,
  }: {
    label: string;
    letter: string;
    onChange: (value: string) => void;
    selected: boolean;
    value: string;
  }) {
    return (
      <label className="showcase-photo-size-option" title={label}>
        <input
          aria-label={label}
          checked={selected}
          name="showcase-photo-size"
          onChange={() => onChange(value)}
          type="radio"
          value={value}
        />
        <span aria-hidden="true" className="showcase-photo-size-letter">
          {letter}
        </span>
        <span className="showcase-photo-size-label">{label}</span>
      </label>
    );
  },
  ShowcasePhotoSizeControl = function ShowcasePhotoSizeControl({
    onArrowDown,
    onChange,
    value,
  }: ShowcasePhotoSizeControlProperties) {
    const labelId = useId(),
      handleKeyDown = function handleKeyDown(
        event: ReactKeyboardEvent<HTMLDivElement>,
      ) {
        if (event.key === "ArrowDown") {
          event.preventDefault();
          onArrowDown?.();
          return;
        }

        if (event.key === "ArrowUp") {
          event.preventDefault();
        }
      };

    return (
      <div
        aria-labelledby={labelId}
        className="showcase-photo-size-control"
        onKeyDown={handleKeyDown}
        role="group"
      >
        <span className="showcase-photo-size-legend" id={labelId}>
          Photo size
        </span>
        <div className="showcase-photo-size-options">
          {PHOTO_SIZE_OPTIONS.map((option) => {
            const returnValue = (
              <PhotoSizeOption
                key={option.value}
                label={option.label}
                letter={option.letter}
                onChange={onChange}
                selected={value === option.value}
                value={option.value}
              />
            );
            return returnValue;
          })}
        </div>
      </div>
    );
  };

export default ShowcasePhotoSizeControl;
