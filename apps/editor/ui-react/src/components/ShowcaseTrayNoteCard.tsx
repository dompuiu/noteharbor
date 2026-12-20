import type { MouseEvent as ReactMouseEvent } from "react";
import { firstAvailableNoteImage } from "../lib/showcaseImages";
import { showcaseNoteTitleParts } from "../lib/showcaseNoteLabels";
import type { Collection, Note } from "../types/domain";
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
  onOpenPhoto?: (trigger: HTMLElement | null, image: NoteImage | null) => void;
  onSelect?: (note: Note, event: ReactMouseEvent<HTMLButtonElement>) => void;
  selected?: boolean;
}

let text = function text(value: unknown) {
    return textValue(value ?? "").trim();
  },
  gradeLabel = function gradeLabel(note: Note | null | undefined) {
    const grade = text(note?.grade),
      company = text(note?.grading_company);

    return [grade, company].filter(Boolean).join(" ") || "No grade";
  },
  tagNames = function tagNames(note: Note | null | undefined): string[] {
    return (Array.isArray(note?.tags) ? note.tags : [])
      .map((tag) => (typeof tag === "string" ? tag : tag.name))
      .filter((tag): tag is string => Boolean(tag));
  };

export const noteLabel = function noteLabel(note: Note | null | undefined) {
    return showcaseNoteTitleParts(note).join(" · ") || "Untitled note";
  },
  collectionName = function collectionName(
    collections: Collection[] | null | undefined,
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
    const image: NoteImage | null = firstAvailableNoteImage(note),
      label = noteLabel(note),
      tags = tagNames(note),
      body = (
        <>
          <span className="showcase-tray-collection">
            {collectionName(collections, note.collection_id)}
          </span>
          <span className="showcase-tray-serial">
            {text(note.serial) || "No serial"}
          </span>
          <span className="showcase-tray-grade">{gradeLabel(note)}</span>
          {tags.length > 0 ? (
            <span className="showcase-tray-tags">
              {tags.map((tag) => (
                <span className="showcase-tray-tag" key={tag}>
                  {tag}
                </span>
              ))}
            </span>
          ) : null}
          <span className="showcase-tray-select-foot">
            <span>{note.owned ? "Owned" : "Seen"}</span>
            <span className="showcase-tray-check">
              {current
                ? "Current note"
                : inShowcase
                  ? "In this showcase"
                  : selected
                    ? "Selected"
                    : "Select"}
            </span>
          </span>
        </>
      );

    return (
      <article
        className={`showcase-tray-card${current ? " showcase-tray-card--current" : ""}${selected ? " is-selected" : ""}${inShowcase ? " is-in-showcase" : ""}`}
      >
        <button
          aria-label={
            current
              ? "View images of the current note"
              : `View images of ${label}`
          }
          className={`showcase-tray-photo${current ? " showcase-tray-current-photo" : ""}`}
          data-showcase-tray-stop={current ? "" : undefined}
          disabled={!image}
          onClick={(event) => onOpenPhoto?.(event.currentTarget, image)}
          type="button"
        >
          {image ? (
            <img alt="" draggable="false" src={image.path} />
          ) : (
            <span className="showcase-tray-no-image">No image</span>
          )}
        </button>
        {current ? (
          <div className="showcase-tray-select showcase-tray-select--current">
            {body}
          </div>
        ) : (
          <button
            aria-label={
              inShowcase
                ? `${label} is in this showcase`
                : selected
                  ? `${label} selected`
                  : `Select ${label}`
            }
            aria-pressed={selected}
            className="showcase-tray-select"
            data-showcase-tray-stop=""
            disabled={inShowcase}
            onClick={(event) => onSelect?.(note, event)}
            type="button"
          >
            {body}
          </button>
        )}
      </article>
    );
  };
