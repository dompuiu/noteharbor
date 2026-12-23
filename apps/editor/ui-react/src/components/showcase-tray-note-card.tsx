import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import type ShowcaseTrayNoteCardTypes from "./showcase-tray-note-card-types";
import showcaseNoteLabelsModule from "../lib/showcase-note-labels";
import showcaseTrayNoteCardHelpersModule from "./showcase-tray-note-card-helpers";

type NoteImage = ShowcaseTrayNoteCardTypes["NoteImage"];
type TrayBodyProperties = ShowcaseTrayNoteCardTypes["TrayBodyProperties"];
type TrayNoteCardProperties =
  ShowcaseTrayNoteCardTypes["TrayNoteCardProperties"];
type TraySelectAreaProperties =
  ShowcaseTrayNoteCardTypes["TraySelectAreaProperties"];

const { showcaseNoteTitleParts } = showcaseNoteLabelsModule,
  {
    cardClassName,
    collectionName,
    firstAvailableNoteImage,
    gradeLabel,
    ownershipLabel,
    photoAriaLabel,
    photoButtonClassName,
    photoTrayStop,
    selectButtonAriaLabel,
    selectionStatus,
    tagNames,
    text,
  } = showcaseTrayNoteCardHelpersModule,
  TrayNoteBody = function TrayNoteBody({
    collections,
    note,
    ownership,
    selection,
    tags,
  }: TrayBodyProperties): JSX.Element {
    return (
      <>
        <span className="showcase-tray-collection">
          {collectionName(collections, note.collection_id)}
        </span>
        <span className="showcase-tray-serial">
          {text(note.serial) || "No serial"}
        </span>
        <span className="showcase-tray-grade">{gradeLabel(note)}</span>
        {tags.length > 0 && (
          <span className="showcase-tray-tags">
            {tags.map((tag) => {
              const returnValue = (
                <span className="showcase-tray-tag" key={tag}>
                  {tag}
                </span>
              );
              return returnValue;
            })}
          </span>
        )}
        <span className="showcase-tray-select-foot">
          <span>{ownership}</span>
          <span className="showcase-tray-check">{selection}</span>
        </span>
      </>
    );
  },
  TrayPhotoContent = function TrayPhotoContent({
    image,
  }: {
    readonly image: NoteImage | undefined;
  }): JSX.Element {
    if (image) {
      return <img alt="" draggable="false" src={image.path} />;
    }
    return <span className="showcase-tray-no-image">No image</span>;
  },
  TrayPhotoButton = function TrayPhotoButton({
    current,
    image,
    label,
    onOpenPhoto,
  }: {
    readonly current: boolean;
    readonly image: NoteImage | undefined;
    readonly label: string;
    readonly onOpenPhoto?: TrayNoteCardProperties["onOpenPhoto"];
  }): JSX.Element {
    return (
      <button
        aria-label={photoAriaLabel(current, label)}
        className={`showcase-tray-photo${photoButtonClassName(current)}`}
        data-showcase-tray-stop={photoTrayStop(current)}
        disabled={!image}
        onClick={(event: LockedReactMouseEvent<LockedHTMLButtonElement>) =>
          onOpenPhoto?.(event.currentTarget, image)
        }
        type="button"
      >
        <TrayPhotoContent image={image} />
      </button>
    );
  },
  TraySelectArea = function TraySelectArea({
    body,
    current,
    inShowcase,
    label,
    onSelect,
    selected,
  }: TraySelectAreaProperties): JSX.Element {
    if (current) {
      return (
        <div className="showcase-tray-select showcase-tray-select--current">
          <TrayNoteBody {...body} />
        </div>
      );
    }
    return (
      <button
        aria-label={selectButtonAriaLabel(inShowcase, selected, label)}
        aria-pressed={selected}
        className="showcase-tray-select"
        data-showcase-tray-stop=""
        disabled={inShowcase}
        onClick={(event: LockedReactMouseEvent<LockedHTMLButtonElement>) =>
          onSelect?.(body.note, event)
        }
        type="button"
      >
        <TrayNoteBody {...body} />
      </button>
    );
  },
  noteLabel = function noteLabel(note: DomainTypes.Note | undefined): string {
    return showcaseNoteTitleParts(note).join(" · ") || "Untitled note";
  },
  // One sibling card, and the pinned current Note in the same anatomy. The
  // Current card has no select action; it names itself instead.
  TrayNoteCard = function TrayNoteCard({
    collections,
    current = false,
    inShowcase = false,
    note,
    onOpenPhoto,
    onSelect,
    selected = false,
  }: TrayNoteCardProperties): JSX.Element {
    const image: NoteImage | undefined = firstAvailableNoteImage(note),
      label = noteLabel(note),
      tags = tagNames(note),
      body: TrayBodyProperties = {
        collections,
        note,
        ownership: ownershipLabel(note),
        selection: selectionStatus(current, inShowcase, selected),
        tags,
      };

    return (
      <article
        className={`showcase-tray-card${cardClassName(current, selected, inShowcase)}`}
      >
        <TrayPhotoButton
          current={current}
          image={image}
          label={label}
          onOpenPhoto={onOpenPhoto}
        />
        <TraySelectArea
          body={body}
          current={current}
          inShowcase={inShowcase}
          label={label}
          onSelect={onSelect}
          selected={selected}
        />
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
