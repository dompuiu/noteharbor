import type { Collection, Note } from "../types/domain";
import type { MouseEvent as ReactMouseEvent } from "react";
import { firstAvailableNoteImage } from "../lib/showcaseImages";
import { showcaseNoteTitleParts } from "../lib/showcaseNoteLabels";
import { textValue } from "../lib/text";

export interface NoteImage {
  path: string;
  type: string;
  variant: string;
}

export interface TrayNoteCardProps {
  collections: Collection[];
  current?: boolean;
  inShowcase?: boolean;
  note: Note;
  onOpenPhoto?: (
    trigger: HTMLElement | undefined,
    image: NoteImage | undefined,
  ) => void;
  onSelect?: (note: Note, event: ReactMouseEvent<HTMLButtonElement>) => void;
  selected?: boolean;
}

let text = function text(value: unknown) {
    return textValue(value ?? "").trim();
  },
  gradeLabel = function gradeLabel(note: Note | undefined) {
    const grade = text(note?.grade),
      company = text(note?.grading_company);

    return [grade, company].filter(Boolean).join(" ") || "No grade";
  },
  tagNames = function tagNames(note: Note | undefined): string[] {
    let value: Note["tags"];
    if (Array.isArray(note?.tags)) {
      value = note.tags;
    } else {
      value = [];
    }
    return value
      .map((tag) => {
        if (typeof tag === "string") {
          return tag;
        }
        return tag.name;
      })
      .filter((tag): tag is string => Boolean(tag));
  };

export const noteLabel = function noteLabel(note: Note | undefined) {
    return showcaseNoteTitleParts(note).join(" · ") || "Untitled note";
  },
  collectionName = function collectionName(
    collections: Collection[] | undefined,
    id: number | undefined,
  ) {
    return (
      collections?.find((collection) => collection.id === id)?.name ??
      "Collection"
    );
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
  }: TrayNoteCardProps) {
    const image: NoteImage | undefined = firstAvailableNoteImage(note),
      label = noteLabel(note),
      tags = tagNames(note);
    let body,
      content,
      content2,
      resolvedClassName,
      resolvedClassName2,
      resolvedClassName3,
      resolvedAriaLabel,
      resolvedClassName4,
      resolvedDataShowcaseTrayStop,
      content3,
      content4;

    if (note.owned) {
      content = "Owned";
    } else {
      content = "Seen";
    }

    if (current) {
      content2 = "Current note";
    } else if (inShowcase) {
      content2 = "In this showcase";
    } else if (selected) {
      content2 = "Selected";
    } else {
      content2 = "Select";
    }
    body = (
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
            {tags.map((tag) => (
              <span className="showcase-tray-tag" key={tag}>
                {tag}
              </span>
            ))}
          </span>
        )}
        <span className="showcase-tray-select-foot">
          <span>{content}</span>
          <span className="showcase-tray-check">{content2}</span>
        </span>
      </>
    );

    if (current) {
      resolvedClassName = " showcase-tray-card--current";
    } else {
      resolvedClassName = "";
    }

    if (selected) {
      resolvedClassName2 = " is-selected";
    } else {
      resolvedClassName2 = "";
    }

    if (inShowcase) {
      resolvedClassName3 = " is-in-showcase";
    } else {
      resolvedClassName3 = "";
    }

    if (current) {
      resolvedAriaLabel = "View images of the current note";
    } else {
      resolvedAriaLabel = `View images of ${label}`;
    }

    if (current) {
      resolvedClassName4 = " showcase-tray-current-photo";
    } else {
      resolvedClassName4 = "";
    }

    if (current) {
      resolvedDataShowcaseTrayStop = "";
    } else {
      resolvedDataShowcaseTrayStop = undefined;
    }

    if (image) {
      content3 = <img alt="" draggable="false" src={image.path} />;
    } else {
      content3 = <span className="showcase-tray-no-image">No image</span>;
    }

    if (current) {
      content4 = (
        <div className="showcase-tray-select showcase-tray-select--current">
          {body}
        </div>
      );
    } else {
      let resolvedAriaLabel2;
      if (inShowcase) {
        resolvedAriaLabel2 = `${label} is in this showcase`;
      } else if (selected) {
        resolvedAriaLabel2 = `${label} selected`;
      } else {
        resolvedAriaLabel2 = `Select ${label}`;
      }
      content4 = (
        <button
          aria-label={resolvedAriaLabel2}
          aria-pressed={selected}
          className="showcase-tray-select"
          data-showcase-tray-stop=""
          disabled={inShowcase}
          onClick={(event) => onSelect?.(note, event)}
          type="button"
        >
          {body}
        </button>
      );
    }
    return (
      <article
        className={`showcase-tray-card${resolvedClassName}${resolvedClassName2}${resolvedClassName3}`}
      >
        <button
          aria-label={resolvedAriaLabel}
          className={`showcase-tray-photo${resolvedClassName4}`}
          data-showcase-tray-stop={resolvedDataShowcaseTrayStop}
          disabled={!image}
          onClick={(event) => onOpenPhoto?.(event.currentTarget, image)}
          type="button"
        >
          {content3}
        </button>
        {content4}
      </article>
    );
  };
