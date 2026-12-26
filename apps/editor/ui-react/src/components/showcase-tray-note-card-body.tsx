"use no memo";

import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import type ShowcaseTrayNoteCardTypes from "./showcase-tray-note-card-types";
import showcaseTrayNoteCardHelpersModule from "./showcase-tray-note-card-helpers";

type TrayBodyProperties = ShowcaseTrayNoteCardTypes["TrayBodyProperties"];

interface TrayNotesMetaProperties {
  readonly collections: readonly DomainTypes.Collection[];
  readonly note: DomainTypes.Note;
}

interface TrayTagListProperties {
  readonly tags: readonly string[];
}

interface TrayNoteFooterProperties {
  readonly ownership: string;
  readonly selection: string;
}

const { collectionName, gradeLabel, text } = showcaseTrayNoteCardHelpersModule,
  TrayNotesMeta = function TrayNotesMeta({
    collections,
    note,
  }: TrayNotesMetaProperties): JSX.Element {
    return (
      <>
        <span className="showcase-tray-collection">
          {collectionName(collections, note.collection_id)}
        </span>
        <span className="showcase-tray-serial">
          {text(note.serial) || "No serial"}
        </span>
        <span className="showcase-tray-grade">{gradeLabel(note)}</span>
      </>
    );
  },
  TrayTagList = function TrayTagList({
    tags,
  }: TrayTagListProperties): JSX.Element | undefined {
    if (tags.length === 0) {
      return undefined;
    }
    return (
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
    );
  },
  TrayNoteFooter = function TrayNoteFooter({
    ownership,
    selection,
  }: TrayNoteFooterProperties): JSX.Element {
    return (
      <span className="showcase-tray-select-foot">
        <span>{ownership}</span>
        <span className="showcase-tray-check">{selection}</span>
      </span>
    );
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
        <TrayNotesMeta collections={collections} note={note} />
        <TrayTagList tags={tags} />
        <TrayNoteFooter ownership={ownership} selection={selection} />
      </>
    );
  };

export default TrayNoteBody;
