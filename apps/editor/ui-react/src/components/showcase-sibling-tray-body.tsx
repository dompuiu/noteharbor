"use no memo";

import showcaseTrayNoteCardModule, {
  type NoteImage,
} from "./showcase-tray-note-card";
import type DomainTypes from "../types/domain";
import type { JSX } from "react";

interface ShowcaseSiblingTrayBodyProperties {
  readonly collections: readonly DomainTypes.Collection[];
  readonly error: string;
  readonly inShowcase: Readonly<Set<number>>;
  readonly loading: boolean;
  readonly note: DomainTypes.Note;
  readonly selectedId: number | undefined;
  readonly siblings: readonly DomainTypes.Note[];
  readonly onOpenCurrentImage: () => void;
  readonly onOpenSiblingPhoto: (
    sibling: DomainTypes.Note,
    trigger: LockedHTMLElement | undefined,
    image: NoteImage | undefined,
  ) => void;
  readonly onRetry: () => void;
  readonly onSelect: (
    note: DomainTypes.Note,
    event: LockedReactMouseEvent<LockedHTMLButtonElement>,
  ) => void;
}

interface BodyPartProperties {
  readonly properties: ShowcaseSiblingTrayBodyProperties;
}

interface SiblingTrayItemProperties extends BodyPartProperties {
  readonly sibling: DomainTypes.Note;
}

// The pinned current Note and the filmstrip of its siblings, with the tray's
// Three quiet states.
const { TrayNoteCard } = showcaseTrayNoteCardModule,
  ShowcaseTrayError = function ShowcaseTrayError({
    error,
    onRetry,
  }: {
    readonly error: string;
    readonly onRetry: () => void;
  }): JSX.Element {
    return (
      <div className="showcase-tray-error" role="alert">
        <p>{error}</p>
        <button className="button" onClick={onRetry} type="button">
          Try again
        </button>
      </div>
    );
  },
  TrayListState = function TrayListState({
    properties,
  }: BodyPartProperties): JSX.Element | undefined {
    if (properties.loading) {
      return <p className="showcase-tray-state">Loading siblings…</p>;
    }
    if (properties.error !== "") {
      return (
        <ShowcaseTrayError
          error={properties.error}
          onRetry={properties.onRetry}
        />
      );
    }
    if (properties.siblings.length === 0) {
      return <p className="showcase-tray-state">No siblings found.</p>;
    }
    return undefined;
  },
  SiblingTrayItem = function SiblingTrayItem({
    properties,
    sibling,
  }: SiblingTrayItemProperties): JSX.Element {
    return (
      <TrayNoteCard
        collections={properties.collections}
        inShowcase={properties.inShowcase.has(sibling.id)}
        note={sibling}
        onOpenPhoto={(trigger, image): void => {
          properties.onOpenSiblingPhoto(sibling, trigger, image);
        }}
        onSelect={properties.onSelect}
        selected={sibling.id === properties.selectedId}
      />
    );
  },
  SiblingTrayList = function SiblingTrayList({
    properties,
  }: BodyPartProperties): JSX.Element {
    return (
      <div className="showcase-tray-list">
        <TrayListState properties={properties} />
        {properties.siblings.map((sibling) => {
          const returnValue = (
            <SiblingTrayItem
              key={sibling.id}
              properties={properties}
              sibling={sibling}
            />
          );
          return returnValue;
        })}
      </div>
    );
  },
  ShowcaseSiblingTrayBody = function ShowcaseSiblingTrayBody(
    properties: ShowcaseSiblingTrayBodyProperties,
  ): JSX.Element {
    return (
      <div className="showcase-tray-body">
        <TrayNoteCard
          collections={properties.collections}
          current
          note={properties.note}
          onOpenPhoto={properties.onOpenCurrentImage}
        />
        <SiblingTrayList properties={properties} />
      </div>
    );
  };

export default ShowcaseSiblingTrayBody;
