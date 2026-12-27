"use no memo";

import type { ComponentProps, JSX } from "react";
import type DomainTypes from "../types/domain";
import type ShowcaseTrayNoteCardTypes from "./showcase-tray-note-card-types";
import TrayNoteBody from "./showcase-tray-note-card-body";
import showcaseNoteLabelsModule from "../lib/showcase-note-labels";
import showcaseTrayNoteCardHelpersModule from "./showcase-tray-note-card-helpers";

type NoteImage = ShowcaseTrayNoteCardTypes["NoteImage"];
type TrayBodyProperties = ShowcaseTrayNoteCardTypes["TrayBodyProperties"];
type TrayNoteCardProperties =
  ShowcaseTrayNoteCardTypes["TrayNoteCardProperties"];
type TraySelectAreaProperties =
  ShowcaseTrayNoteCardTypes["TraySelectAreaProperties"];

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

interface TrayNoteCardModel {
  readonly body: TrayBodyProperties;
  readonly image: NoteImage | undefined;
  readonly label: string;
}

const { showcaseNoteTitleParts } = showcaseNoteLabelsModule,
  {
    cardClassName,
    collectionName,
    firstAvailableNoteImage,
    ownershipLabel,
    photoAriaLabel,
    photoButtonClassName,
    photoTrayStop,
    selectButtonAriaLabel,
    selectionStatus,
    tagNames,
  } = showcaseTrayNoteCardHelpersModule,
  TrayPhotoContent = function TrayPhotoContent({
    image,
  }: {
    readonly image: NoteImage | undefined;
  }): JSX.Element {
    if (image) {
      return (
        <img
          alt=""
          decoding="async"
          draggable="false"
          loading="lazy"
          src={image.path}
        />
      );
    }
    return <span className="showcase-tray-no-image">No image</span>;
  },
  createPhotoOpenHandler = function createPhotoOpenHandler(
    image: NoteImage | undefined,
    onOpenPhoto: TrayPhotoButtonProperties["onOpenPhoto"],
  ): (event: LockedReactMouseEvent<LockedHTMLButtonElement>) => void {
    return (event): void => {
      onOpenPhoto?.(event.currentTarget, image);
    };
  },
  TrayPhotoButton = function TrayPhotoButton({
    current,
    image,
    label,
    onOpenPhoto,
  }: TrayPhotoButtonProperties): JSX.Element {
    return (
      <button
        aria-label={photoAriaLabel(current, label)}
        className={`showcase-tray-photo${photoButtonClassName(current)}`}
        data-showcase-tray-stop={photoTrayStop(current)}
        disabled={!image}
        onClick={createPhotoOpenHandler(image, onOpenPhoto)}
        type="button"
      >
        <TrayPhotoContent image={image} />
      </button>
    );
  },
  createSelectHandler = function createSelectHandler(
    note: DomainTypes.Note,
    onSelect: TraySelectButtonProperties["onSelect"],
  ): (event: LockedReactMouseEvent<LockedHTMLButtonElement>) => void {
    return (event): void => {
      onSelect?.(note, event);
    };
  },
  traySelectButtonLabel = function traySelectButtonLabel(
    properties: TraySelectButtonProperties,
  ): string {
    return selectButtonAriaLabel(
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
        aria-label={traySelectButtonLabel(properties)}
        aria-pressed={properties.selected}
        className="showcase-tray-select"
        data-showcase-tray-stop=""
        disabled={properties.inShowcase}
        onClick={createSelectHandler(properties.body.note, properties.onSelect)}
        type="button"
      >
        <TrayNoteBody {...properties.body} />
      </button>
    );
  },
  TraySelectArea = function TraySelectArea(
    properties: TraySelectAreaProperties,
  ): JSX.Element {
    if (properties.current) {
      return (
        <div className="showcase-tray-select showcase-tray-select--current">
          <TrayNoteBody {...properties.body} />
        </div>
      );
    }
    return (
      <TraySelectButton
        body={properties.body}
        inShowcase={properties.inShowcase}
        label={properties.label}
        onSelect={properties.onSelect}
        selected={properties.selected}
      />
    );
  },
  noteLabel = function noteLabel(note: DomainTypes.Note | undefined): string {
    return showcaseNoteTitleParts(note).join(" · ") || "Untitled note";
  },
  traySelectionFor = function traySelectionFor(
    properties: TrayNoteCardProperties,
  ): string {
    return selectionStatus(
      properties.current ?? false,
      properties.inShowcase ?? false,
      properties.selected ?? false,
    );
  },
  trayNoteCardModel = function trayNoteCardModel(
    properties: TrayNoteCardProperties,
  ): TrayNoteCardModel {
    const image: NoteImage | undefined = firstAvailableNoteImage(
        properties.note,
      ),
      label = noteLabel(properties.note),
      tags = tagNames(properties.note);
    return {
      body: {
        collections: properties.collections,
        note: properties.note,
        ownership: ownershipLabel(properties.note),
        selection: traySelectionFor(properties),
        tags,
      },
      image,
      label,
    };
  },
  trayPhotoProperties = function trayPhotoProperties(
    properties: TrayNoteCardProperties,
    model: TrayNoteCardModel,
  ): ComponentProps<typeof TrayPhotoButton> {
    return {
      current: properties.current ?? false,
      image: model.image,
      label: model.label,
      onOpenPhoto: properties.onOpenPhoto,
    };
  },
  traySelectProperties = function traySelectProperties(
    properties: TrayNoteCardProperties,
    model: TrayNoteCardModel,
  ): TraySelectAreaProperties {
    return {
      body: model.body,
      current: properties.current ?? false,
      inShowcase: properties.inShowcase ?? false,
      label: model.label,
      onSelect: properties.onSelect,
      selected: properties.selected ?? false,
    };
  },
  trayCardClassName = function trayCardClassName(
    properties: TrayNoteCardProperties,
  ): string {
    return `showcase-tray-card${cardClassName(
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
    const model = trayNoteCardModel(properties);
    return (
      <article className={trayCardClassName(properties)}>
        <TrayPhotoButton {...trayPhotoProperties(properties, model)} />
        <TraySelectArea {...traySelectProperties(properties, model)} />
      </article>
    );
  },
  showcaseTrayNoteCardModule = {
    TrayNoteCard,
    collectionName,
    noteLabel,
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { NoteImage };

export default showcaseTrayNoteCardModule;
