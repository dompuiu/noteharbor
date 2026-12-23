import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import showcaseImagesModule from "../lib/showcase-images";
import showcaseNoteLabelsModule from "../lib/showcase-note-labels";
import textValue from "../lib/text";

interface NoteImage {
  readonly path: string;
  readonly type: string;
  readonly variant: string;
}

interface TrayNoteCardProperties {
  readonly collections: readonly DomainTypes.Collection[];
  readonly current?: boolean;
  readonly inShowcase?: boolean;
  readonly note: DomainTypes.Note;
  readonly onOpenPhoto?: (
    trigger: LockedHTMLElement | undefined,
    image: NoteImage | undefined,
  ) => void;
  readonly onSelect?: (
    note: DomainTypes.Note,
    event: LockedReactMouseEvent<LockedHTMLButtonElement>,
  ) => void;
  readonly selected?: boolean;
}

interface TrayBodyProperties {
  readonly collections: readonly DomainTypes.Collection[];
  readonly note: DomainTypes.Note;
  readonly ownership: string;
  readonly selection: string;
  readonly tags: readonly string[];
}

interface TraySelectAreaProperties {
  readonly body: TrayBodyProperties;
  readonly current: boolean;
  readonly inShowcase: boolean;
  readonly label: string;
  readonly onSelect?: (
    note: DomainTypes.Note,
    event: LockedReactMouseEvent<LockedHTMLButtonElement>,
  ) => void;
  readonly selected: boolean;
}

const { firstAvailableNoteImage } = showcaseImagesModule,
  { showcaseNoteTitleParts } = showcaseNoteLabelsModule,
  text = function text(value: unknown): string {
    return textValue(value ?? "").trim();
  },
  gradeLabel = function gradeLabel(note: DomainTypes.Note | undefined): string {
    const grade = text(note?.grade),
      company = text(note?.grading_company);

    return [grade, company].filter(Boolean).join(" ") || "No grade";
  },
  tagNames = function tagNames(
    note: DomainTypes.Note | undefined,
  ): readonly string[] {
    let value: DomainTypes.Note["tags"] = [];
    if (Array.isArray(note?.tags)) {
      value = note.tags;
    }
    return value
      .map((tag) => {
        if (typeof tag === "string") {
          return tag;
        }
        return tag.name;
      })
      .filter((tag): tag is string => Boolean(tag));
  },
  ownershipLabel = function ownershipLabel(note: DomainTypes.Note): string {
    if (note.owned) {
      return "Owned";
    }
    return "Seen";
  },
  selectionStatus = function selectionStatus(
    isCurrent: boolean,
    isInShowcase: boolean,
    isSelected: boolean,
  ): string {
    if (isCurrent) {
      return "Current note";
    }
    if (isInShowcase) {
      return "In this showcase";
    }
    if (isSelected) {
      return "Selected";
    }
    return "Select";
  },
  cardClassName = function cardClassName(
    isCurrent: boolean,
    isSelected: boolean,
    isInShowcase: boolean,
  ): string {
    let elementClass = "";
    if (isCurrent) {
      elementClass += " showcase-tray-card--current";
    }
    if (isSelected) {
      elementClass += " is-selected";
    }
    if (isInShowcase) {
      elementClass += " is-in-showcase";
    }
    return elementClass;
  },
  photoButtonClassName = function photoButtonClassName(
    isCurrent: boolean,
  ): string {
    if (isCurrent) {
      return " showcase-tray-current-photo";
    }
    return "";
  },
  photoAriaLabel = function photoAriaLabel(
    isCurrent: boolean,
    label: string,
  ): string {
    if (isCurrent) {
      return "View images of the current note";
    }
    return `View images of ${label}`;
  },
  photoTrayStop = function photoTrayStop(
    isCurrent: boolean,
  ): string | undefined {
    if (isCurrent) {
      return "";
    }
    return undefined;
  },
  collectionName = function collectionName(
    collections: readonly DomainTypes.Collection[] | undefined,
    id: number | undefined,
  ): string {
    return (
      collections?.find((collection) => collection.id === id)?.name ??
      "Collection"
    );
  },
  selectButtonAriaLabel = function selectButtonAriaLabel(
    isInShowcase: boolean,
    isSelected: boolean,
    label: string,
  ): string {
    if (isInShowcase) {
      return `${label} is in this showcase`;
    }
    if (isSelected) {
      return `${label} selected`;
    }
    return `Select ${label}`;
  },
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
