/* oxlint-disable eslint/sort-imports -- Tray note body preserves the compact card anatomy shared by the pinned note and its siblings. */
import { For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import type DomainTypes from "../types/domain";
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

const {
    collectionName: collectionNameSolid,
    gradeLabel: gradeLabelSolid,
    text: textSolid,
  } = showcaseTrayNoteCardHelpersModule,
  TrayNotesMeta = function TrayNotesMeta(
    properties: TrayNotesMetaProperties,
  ): JSX.Element {
    return (
      <>
        <span class="showcase-tray-collection">
          {collectionNameSolid(
            properties.collections,
            properties.note.collection_id,
          )}
        </span>
        <span class="showcase-tray-serial">
          {textSolid(properties.note.serial) || "No serial"}
        </span>
        <span class="showcase-tray-grade">
          {gradeLabelSolid(properties.note)}
        </span>
      </>
    );
  },
  TrayTagList = function TrayTagList(
    properties: TrayTagListProperties,
  ): JSX.Element {
    return (
      <Show when={properties.tags.length > 0}>
        <span class="showcase-tray-tags">
          <For each={properties.tags}>
            {(tag) => <span class="showcase-tray-tag">{tag}</span>}
          </For>
        </span>
      </Show>
    );
  },
  TrayNoteFooter = function TrayNoteFooter(
    properties: TrayNoteFooterProperties,
  ): JSX.Element {
    return (
      <span class="showcase-tray-select-foot">
        <span>{properties.ownership}</span>
        <span class="showcase-tray-check">{properties.selection}</span>
      </span>
    );
  },
  TrayNoteBody = function TrayNoteBody(
    properties: TrayBodyProperties,
  ): JSX.Element {
    return (
      <>
        <TrayNotesMeta
          collections={properties.collections}
          note={properties.note}
        />
        <TrayTagList tags={properties.tags} />
        <TrayNoteFooter
          ownership={properties.ownership}
          selection={properties.selection}
        />
      </>
    );
  };

export default TrayNoteBody;
