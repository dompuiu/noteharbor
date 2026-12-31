/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Confirmation content composes the note identity, thumbnail and bulk preview. */
import { For, Show } from "solid-js";
import type DomainTypes from "../types/domain";
import type { JSX } from "@solidjs/web";
import tableCellsModule from "./table-cells";

type ConfirmOptions = Pick<
  UiTypes.ConfirmationOptions,
  "body" | "confirmLabel" | "title"
> & {
  readonly children?: () => JSX.Element;
};

interface ConfirmNoteListProperties {
  readonly listedNotes: readonly DomainTypes.Note[];
  readonly remainingCount: number;
}

interface DeleteNoteThumbnailProperties {
  readonly thumbnail: string | undefined;
}

const { noteThumbnailPath } = tableCellsModule,
  DELETE_IRREVERSIBLE_BODY = "This cannot be undone.",
  LISTED_DELETE_PREVIEW_COUNT = 3,
  noteDisplayName = function noteDisplayName(
    note: DomainTypes.Note | undefined,
  ): string {
    const catalog = (note?.catalog_number ?? "").trim(),
      denomination = (note?.denomination ?? "").trim(),
      name = [catalog, denomination].filter(Boolean).join(" · ");
    if (name.length > 0) {
      return name;
    }
    return `Note ${String(note?.id ?? "")}`.trimEnd();
  },
  noteIdentityDetails = function noteIdentityDetails(
    note: DomainTypes.Note | undefined,
  ): string {
    let value = "";
    if (note?.serial !== undefined && note.serial.length > 0) {
      value = `serial ${note.serial}`;
    }
    return [note?.grading_company, note?.grade, value, note?.issue_date]
      .map((part) => (part ?? "").trim())
      .filter(Boolean)
      .join(" · ");
  },
  ConfirmNoteListItem = function ConfirmNoteListItem(properties: {
    readonly note: DomainTypes.Note;
  }): JSX.Element {
    return (
      <li>
        <span class="confirm-note-name">
          {noteDisplayName(properties.note)}
        </span>
        <span class="confirm-note-sub">
          {noteIdentityDetails(properties.note)}
        </span>
      </li>
    );
  },
  ConfirmNoteList = function ConfirmNoteList(
    properties: ConfirmNoteListProperties,
  ): JSX.Element {
    return (
      <div class="confirm-note-list">
        <ul>
          <For each={properties.listedNotes}>
            {(note) => <ConfirmNoteListItem note={note} />}
          </For>
        </ul>
        <Show when={properties.remainingCount > 0}>
          <p class="confirm-note-more">and {properties.remainingCount} more</p>
        </Show>
      </div>
    );
  },
  DeleteNoteThumbnail = function DeleteNoteThumbnail(
    properties: DeleteNoteThumbnailProperties,
  ): JSX.Element {
    return (
      <Show
        when={
          properties.thumbnail !== undefined && properties.thumbnail.length > 0
        }
      >
        <img
          alt=""
          class="confirm-note-thumb"
          onError={(event): void => {
            event.currentTarget.hidden = true;
          }}
          src={properties.thumbnail}
        />
      </Show>
    );
  },
  deleteConfirmationTitle = function deleteConfirmationTitle(
    selectedCount: number,
  ): string {
    if (selectedCount === 1) {
      return "Delete 1 selected note?";
    }
    return `Delete ${String(selectedCount)} selected notes?`;
  },
  buildBulkChildren = function buildBulkChildren(
    listedNotes: readonly DomainTypes.Note[],
    remainingCount: number,
  ): (() => JSX.Element) | undefined {
    if (listedNotes.length === 0) {
      return undefined;
    }
    return function ConfirmNotePreview(): JSX.Element {
      return (
        <ConfirmNoteList
          listedNotes={listedNotes}
          remainingCount={remainingCount}
        />
      );
    };
  },
  bulkDeleteConfirmationOptions = function bulkDeleteConfirmationOptions(
    selectedIds: readonly number[],
    orderedNotes: readonly DomainTypes.Note[],
    selectedIdSet: Readonly<Set<number>>,
  ): ConfirmOptions {
    const selectedNotesToDelete = orderedNotes.filter((note) =>
        selectedIdSet.has(note.id),
      ),
      listedNotes = selectedNotesToDelete.slice(0, LISTED_DELETE_PREVIEW_COUNT),
      remainingCount = selectedNotesToDelete.length - listedNotes.length;
    return {
      body: DELETE_IRREVERSIBLE_BODY,
      children: buildBulkChildren(listedNotes, remainingCount),
      confirmLabel: "Delete",
      title: deleteConfirmationTitle(selectedIds.length),
    };
  },
  deleteNoteTitle = function deleteNoteTitle(
    note: DomainTypes.Note | undefined,
    noteId: number,
  ): string {
    if (note) {
      return noteDisplayName(note);
    }
    return `note ${String(noteId)}`;
  },
  buildSingleChildren = function buildSingleChildren(
    note: DomainTypes.Note | undefined,
    details: string,
  ): (() => JSX.Element) | undefined {
    if (note === undefined) {
      return undefined;
    }
    const thumbnail = noteThumbnailPath(note);
    return function ConfirmNoteDetails(): JSX.Element {
      return (
        <div class="confirm-note">
          <DeleteNoteThumbnail thumbnail={thumbnail} />
          <span class="confirm-note-meta">
            {details || "No grade, serial or date recorded."}
          </span>
        </div>
      );
    };
  },
  singleDeleteConfirmationOptions = function singleDeleteConfirmationOptions(
    note: DomainTypes.Note | undefined,
    noteId: number,
  ): ConfirmOptions {
    const details = noteIdentityDetails(note);
    return {
      body: DELETE_IRREVERSIBLE_BODY,
      children: buildSingleChildren(note, details),
      confirmLabel: "Delete",
      title: `Delete ${deleteNoteTitle(note, noteId)}?`,
    };
  },
  noteDeletionConfirmModule = {
    bulkDeleteConfirmationOptions,
    noteDisplayName,
    noteIdentityDetails,
    singleDeleteConfirmationOptions,
  };

export default noteDeletionConfirmModule;
