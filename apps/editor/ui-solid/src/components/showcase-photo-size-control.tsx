/* oxlint-disable eslint/arrow-body-style, eslint/capitalized-comments, eslint/max-lines-per-function, unicorn-js/no-adjacent-block-comments -- Photo size control keeps the radio group, letter pill, and keyboard rules together. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import { For } from "solid-js";
import type { JSX } from "@solidjs/web";
import photoSizeModule from "../lib/photo-size";
/* jscpd:ignore-start */
import reactiveModule from "../lib/reactive";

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

const { PHOTO_SIZE_OPTIONS } = photoSizeModule,
  /* jscpd:ignore-end */
  { createDomId } = reactiveModule,
  PhotoSizeRadioSolid = function PhotoSizeRadioSolid(
    properties: PhotoSizeRadioProperties,
  ): JSX.Element {
    return (
      <input
        aria-label={properties.label}
        checked={properties.selected}
        name="showcase-photo-size"
        onChange={(): void => {
          properties.onChange(properties.value);
        }}
        type="radio"
        value={properties.value}
      />
    );
  },
  PhotoSizeLetterSolid = function PhotoSizeLetterSolid(
    properties: PhotoSizeLetterProperties,
  ): JSX.Element {
    return (
      <span aria-hidden="true" class="showcase-photo-size-letter">
        {properties.letter}
      </span>
    );
  },
  PhotoSizeOptionSolid = function PhotoSizeOptionSolid(
    properties: PhotoSizeOptionProperties,
  ): JSX.Element {
    return (
      <label class="showcase-photo-size-option" title={properties.label}>
        <PhotoSizeRadioSolid
          label={properties.label}
          onChange={properties.onChange}
          selected={properties.selected}
          value={properties.value}
        />
        <PhotoSizeLetterSolid letter={properties.letter} />
        <span class="showcase-photo-size-label">{properties.label}</span>
      </label>
    );
  },
  PhotoSizeOptionsSolid = function PhotoSizeOptionsSolid(
    properties: PhotoSizeOptionsProperties,
  ): JSX.Element {
    return (
      <div class="showcase-photo-size-options">
        <For each={PHOTO_SIZE_OPTIONS} keyed={(option) => option.value}>
          {(option) => {
            return (
              <PhotoSizeOptionSolid
                label={option().label}
                letter={option().letter}
                onChange={properties.onChange}
                selected={properties.value === option().value}
                value={option().value}
              />
            );
          }}
        </For>
      </div>
    );
  },
  createPhotoSizeKeyDownSolid = function createPhotoSizeKeyDownSolid(
    properties: ShowcasePhotoSizeControlProperties,
  ): (event: LockedDOMKeyboardEvent) => void {
    return (event): void => {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        properties.onArrowDown?.();
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
      }
    };
  },
  ShowcasePhotoSizeControl = function ShowcasePhotoSizeControl(
    properties: ShowcasePhotoSizeControlProperties,
  ): JSX.Element {
    const labelIdSolid = createDomId("showcase-photo-size");
    return (
      <div
        aria-labelledby={labelIdSolid}
        class="showcase-photo-size-control"
        onKeyDown={createPhotoSizeKeyDownSolid(properties)}
        role="group"
      >
        <span class="showcase-photo-size-legend" id={labelIdSolid}>
          Photo size
        </span>
        <PhotoSizeOptionsSolid
          onChange={properties.onChange}
          value={properties.value}
        />
      </div>
    );
  };

export default ShowcasePhotoSizeControl;
