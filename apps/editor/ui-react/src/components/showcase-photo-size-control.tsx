"use no memo";

import { type JSX, useId } from "react";
import photoSizeModule from "../lib/photo-size";

interface ShowcasePhotoSizeControlProperties {
  readonly onArrowDown?: () => void;
  readonly onChange: (value: string) => void;
  readonly value: string;
}

interface PhotoSizeOptionProperties {
  readonly label: string;
  readonly letter: string;
  readonly onChange: (value: string) => void;
  readonly selected: boolean;
  readonly value: string;
}

interface PhotoSizeOptionsProperties {
  readonly onChange: (value: string) => void;
  readonly value: string;
}

interface PhotoSizeRadioProperties {
  readonly label: string;
  readonly onChange: (value: string) => void;
  readonly selected: boolean;
  readonly value: string;
}

interface PhotoSizeLetterProperties {
  readonly letter: string;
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
  PhotoSizeRadio = function PhotoSizeRadio({
    label,
    onChange,
    selected,
    value,
  }: PhotoSizeRadioProperties): JSX.Element {
    return (
      <input
        aria-label={label}
        checked={selected}
        name="showcase-photo-size"
        onChange={() => {
          onChange(value);
        }}
        type="radio"
        value={value}
      />
    );
  },
  PhotoSizeLetter = function PhotoSizeLetter({
    letter,
  }: PhotoSizeLetterProperties): JSX.Element {
    return (
      <span aria-hidden="true" className="showcase-photo-size-letter">
        {letter}
      </span>
    );
  },
  PhotoSizeOption = function PhotoSizeOption({
    label,
    letter,
    onChange,
    selected,
    value,
  }: PhotoSizeOptionProperties): JSX.Element {
    return (
      <label className="showcase-photo-size-option" title={label}>
        <PhotoSizeRadio
          label={label}
          onChange={onChange}
          selected={selected}
          value={value}
        />
        <PhotoSizeLetter letter={letter} />
        <span className="showcase-photo-size-label">{label}</span>
      </label>
    );
  },
  renderPhotoSizeOption = function renderPhotoSizeOption(
    option: (typeof PHOTO_SIZE_OPTIONS)[number],
    value: string,
    onChange: (value: string) => void,
  ): JSX.Element {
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
  },
  PhotoSizeOptions = function PhotoSizeOptions({
    onChange,
    value,
  }: PhotoSizeOptionsProperties): JSX.Element {
    return (
      <div className="showcase-photo-size-options">
        {PHOTO_SIZE_OPTIONS.map((option) => {
          const returnValue = renderPhotoSizeOption(option, value, onChange);
          return returnValue;
        })}
      </div>
    );
  },
  createPhotoSizeKeyDown = function createPhotoSizeKeyDown(
    onArrowDown: (() => void) | undefined,
  ): (event: LockedReactKeyboardEvent<LockedHTMLDivElement>) => void {
    return (event): void => {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        onArrowDown?.();
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
      }
    };
  },
  ShowcasePhotoSizeControl = function ShowcasePhotoSizeControl({
    onArrowDown,
    onChange,
    value,
  }: ShowcasePhotoSizeControlProperties): JSX.Element {
    const labelId = useId();
    return (
      <div
        aria-labelledby={labelId}
        className="showcase-photo-size-control"
        onKeyDown={createPhotoSizeKeyDown(onArrowDown)}
        role="group"
      >
        <span className="showcase-photo-size-legend" id={labelId}>
          Photo size
        </span>
        <PhotoSizeOptions onChange={onChange} value={value} />
      </div>
    );
  };

export default ShowcasePhotoSizeControl;
