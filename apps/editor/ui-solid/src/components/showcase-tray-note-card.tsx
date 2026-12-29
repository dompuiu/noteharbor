/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports, solid/prefer-structured-class, unicorn-js/consistent-arrow-return-style -- Tray note card keeps the shared card anatomy and its photo/select actions together. */
import { Show, createMemo } from "solid-js";
import type { JSX } from "@solidjs/web";
import type DomainTypes from "../types/domain";
import TrayNoteBody from "./showcase-tray-note-card-body";
import type ShowcaseTrayNoteCardTypes from "./showcase-tray-note-card-types";
import ariaBoolean from "../lib/aria";
import showcaseNoteLabelsModule from "../lib/showcase-note-labels";
import showcaseTrayNoteCardHelpersModule from "./showcase-tray-note-card-helpers";

type NoteImage = ShowcaseTrayNoteCardTypes["NoteImage"];
type TrayBodyProperties = ShowcaseTrayNoteCardTypes["TrayBodyProperties"];
type TrayNoteCardProperties =
  ShowcaseTrayNoteCardTypes["TrayNoteCardProperties"];
type TraySelectAreaProperties =
  ShowcaseTrayNoteCardTypes["TraySelectAreaProperties"];
type TraySelectEvent = Parameters<
  NonNullable<TraySelectAreaProperties["onSelect"]>
>[1];

interface TrayPhotoButtonProperties {
  readonly current: boolean;
  readonly image: NoteImage | undefined;
  readonly label: string;
  readonly onOpenPhoto?: TrayNoteCardProperties["onOpenPhoto"];
}

interface TraySelectButtonProperties {
  readonly body: TrayBodyProperties;
  readonly inShowcase: boolean;
  readonly label: string;
  readonly onSelect?: TraySelectAreaProperties["onSelect"];
  readonly selected: boolean;
}

const { showcaseNoteTitleParts: showcaseNoteTitlePartsSolid } =
    showcaseNoteLabelsModule,
  {
    cardClassName: cardClassNameSolid,
    collectionName: collectionNameSolid,
    firstAvailableNoteImage: firstAvailableNoteImageSolid,
    ownershipLabel: ownershipLabelSolid,
    photoAriaLabel: photoAriaLabelSolid,
    photoButtonClassName: photoButtonClassNameSolid,
    photoTrayStop: photoTrayStopSolid,
    selectButtonAriaLabel: selectButtonAriaLabelSolid,
    selectionStatus: selectionStatusSolid,
    tagNames: tagNamesSolid,
  } = showcaseTrayNoteCardHelpersModule,
  TrayPhotoContent = function TrayPhotoContent(properties: {
    readonly image: NoteImage | undefined;
  }): JSX.Element {
    return (
      <Show
        when={properties.image}
        fallback={<span class="showcase-tray-no-image">No image</span>}
      >
        {(image) => (
          <img
            alt=""
            decoding="async"
            draggable="false"
            loading="lazy"
            src={image().path}
          />
        )}
      </Show>
    );
  },
  createPhotoOpenHandlerSolid = function createPhotoOpenHandlerSolid(
    properties: TrayPhotoButtonProperties,
  ): (event: LockedDOMButtonEvent) => void {
    return (event): void => {
      properties.onOpenPhoto?.(event.currentTarget, properties.image);
    };
  },
  TrayPhotoButton = function TrayPhotoButton(
    properties: TrayPhotoButtonProperties,
  ): JSX.Element {
    return (
      <button
        aria-label={photoAriaLabelSolid(properties.current, properties.label)}
        class={`showcase-tray-photo${photoButtonClassNameSolid(properties.current)}`}
        data-showcase-tray-stop={photoTrayStopSolid(properties.current)}
        disabled={!properties.image}
        onClick={createPhotoOpenHandlerSolid(properties)}
        type="button"
      >
        <TrayPhotoContent image={properties.image} />
      </button>
    );
  },
  createSelectHandlerSolid = function createSelectHandlerSolid(
    properties: TraySelectButtonProperties,
  ): (event: TraySelectEvent) => void {
    return (event): void => {
      properties.onSelect?.(properties.body.note, event);
    };
  },
  traySelectButtonLabelSolid = function traySelectButtonLabelSolid(
    properties: TraySelectButtonProperties,
  ): string {
    return selectButtonAriaLabelSolid(
      properties.inShowcase,
      properties.selected,
      properties.label,
    );
  },
  TraySelectButton = function TraySelectButton(
    properties: TraySelectButtonProperties,
  ): JSX.Element {
    return (
      <button
        aria-label={traySelectButtonLabelSolid(properties)}
        aria-pressed={ariaBoolean(properties.selected)}
        class="showcase-tray-select"
        data-showcase-tray-stop=""
        disabled={properties.inShowcase}
        onClick={createSelectHandlerSolid(properties)}
        type="button"
      >
        <TrayNoteBody
          collections={properties.body.collections}
          note={properties.body.note}
          ownership={properties.body.ownership}
          selection={properties.body.selection}
          tags={properties.body.tags}
        />
      </button>
    );
  },
  TraySelectArea = function TraySelectArea(
    properties: TraySelectAreaProperties,
  ): JSX.Element {
    return (
      <Show
        when={properties.current}
        fallback={
          <TraySelectButton
            body={properties.body}
            inShowcase={properties.inShowcase}
            label={properties.label}
            onSelect={properties.onSelect}
            selected={properties.selected}
          />
        }
      >
        <div class="showcase-tray-select showcase-tray-select--current">
          <TrayNoteBody
            collections={properties.body.collections}
            note={properties.body.note}
            ownership={properties.body.ownership}
            selection={properties.body.selection}
            tags={properties.body.tags}
          />
        </div>
      </Show>
    );
  },
  noteLabelSolid = function noteLabelSolid(
    note: DomainTypes.Note | undefined,
  ): string {
    return showcaseNoteTitlePartsSolid(note).join(" · ") || "Untitled note";
  },
  traySelectionForSolid = function traySelectionForSolid(
    properties: TrayNoteCardProperties,
  ): string {
    return selectionStatusSolid(
      properties.current ?? false,
      properties.inShowcase ?? false,
      properties.selected ?? false,
    );
  },
  trayCardClassNameSolid = function trayCardClassNameSolid(
    properties: TrayNoteCardProperties,
  ): string {
    return `showcase-tray-card${cardClassNameSolid(
      properties.current ?? false,
      properties.selected ?? false,
      properties.inShowcase ?? false,
    )}`;
  },
  // One sibling card, and the pinned current Note in the same anatomy. The
  // Current card has no select action; it names itself instead.
  TrayNoteCard = function TrayNoteCard(
    properties: TrayNoteCardProperties,
  ): JSX.Element {
    const image = createMemo((): NoteImage | undefined =>
        firstAvailableNoteImageSolid(properties.note),
      ),
      label = createMemo((): string => noteLabelSolid(properties.note)),
      tags = createMemo((): readonly string[] =>
        tagNamesSolid(properties.note),
      ),
      body = createMemo((): TrayBodyProperties => ({
        collections: properties.collections,
        note: properties.note,
        ownership: ownershipLabelSolid(properties.note),
        selection: traySelectionForSolid(properties),
        tags: tags(),
      }));
    return (
      <article class={trayCardClassNameSolid(properties)}>
        <TrayPhotoButton
          current={properties.current ?? false}
          image={image()}
          label={label()}
          onOpenPhoto={properties.onOpenPhoto}
        />
        <TraySelectArea
          body={body()}
          current={properties.current ?? false}
          inShowcase={properties.inShowcase ?? false}
          label={label()}
          onSelect={properties.onSelect}
          selected={properties.selected ?? false}
        />
      </article>
    );
  },
  showcaseTrayNoteCardModuleSolid = {
    TrayNoteCard,
    collectionName: collectionNameSolid,
    noteLabel: noteLabelSolid,
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { NoteImage };

export default showcaseTrayNoteCardModuleSolid;
