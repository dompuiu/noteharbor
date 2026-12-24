import type { JSX, ReactNode } from "react";
import type DomainTypes from "../types/domain";
import type TableNoteDeletionTypes from "./use-table-note-deletion.types";
import noteRowsModule from "./note-rows";
import tableCellsModule from "./table-cells";

type ConfirmOptions = TableNoteDeletionTypes["confirmOptions"];

interface ConfirmNoteListProperties {
  readonly listedNotes: readonly DomainTypes.Note[];
  readonly remainingCount: number;
}

interface DeleteNoteThumbnailProperties {
  readonly thumbnail: string | undefined;
}

const { noteDisplayName, noteIdentityDetails } = noteRowsModule,
  { noteThumbnailPath } = tableCellsModule,
  ConfirmNoteListItem = function ConfirmNoteListItem({
    note,
  }: {
    readonly note: DomainTypes.Note;
  }): JSX.Element {
    return (
      <li>
        <span className="confirm-note-name">{noteDisplayName(note)}</span>
        <span className="confirm-note-sub">{noteIdentityDetails(note)}</span>
      </li>
    );
  },
  renderConfirmNoteItem = function renderConfirmNoteItem(
    note: DomainTypes.Note,
  ): JSX.Element {
    return <ConfirmNoteListItem key={note.id} note={note} />;
  },
  ConfirmNoteList = function ConfirmNoteList({
    listedNotes,
    remainingCount,
  }: ConfirmNoteListProperties): JSX.Element {
    return (
      <div className="confirm-note-list">
        <ul>{listedNotes.map((note) => renderConfirmNoteItem(note))}</ul>
        {remainingCount > 0 && (
          <p className="confirm-note-more">and {remainingCount} more</p>
        )}
      </div>
    );
  },
  deletePreviewList = function deletePreviewList(
    listedNotes: readonly DomainTypes.Note[],
    remainingCount: number,
  ): JSX.Element | undefined {
    if (listedNotes.length === 0) {
      return undefined;
    }
    return (
      <ConfirmNoteList
        listedNotes={listedNotes}
        remainingCount={remainingCount}
      />
    );
  },
  LISTED_DELETE_PREVIEW_COUNT = 3,
  deleteConfirmationTitle = function deleteConfirmationTitle(
    selectedCount: number,
  ): string {
    if (selectedCount === 1) {
      return "Delete 1 selected note?";
    }
    return `Delete ${selectedCount} selected notes?`;
  },
  // Name the rows being destroyed, in the order they appear on screen.
  // "Delete 3 selected notes?" asks the collector to trust a count; the
  // First identities prove the selection is the one they meant.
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
      body: "This cannot be undone.",
      children: deletePreviewList(listedNotes, remainingCount),
      confirmLabel: "Delete",
      title: deleteConfirmationTitle(selectedIds.length),
    };
  },
  deleteNoteThumbnail = function deleteNoteThumbnail(
    note: DomainTypes.Note | undefined,
  ): string | undefined {
    if (note) {
      return noteThumbnailPath(note);
    }
    return undefined;
  },
  deleteNoteDetails = function deleteNoteDetails(
    note: DomainTypes.Note | undefined,
  ): string {
    if (note) {
      return noteIdentityDetails(note);
    }
    return "";
  },
  deleteNoteTitle = function deleteNoteTitle(
    note: DomainTypes.Note | undefined,
    noteId: number,
  ): string {
    if (note) {
      return noteDisplayName(note);
    }
    return `note ${noteId}`;
  },
  // The note's picture is a convenience in a confirmation; a missing file
  // Leaves the identity text alone rather than showing a broken-image glyph.
  DeleteNoteThumbnail = function DeleteNoteThumbnail({
    thumbnail,
  }: DeleteNoteThumbnailProperties): JSX.Element | undefined {
    if (thumbnail === undefined || thumbnail.length === 0) {
      return undefined;
    }

    return (
      <img
        alt=""
        className="confirm-note-thumb"
        onError={(event: LockedReactSyntheticEvent<LockedHTMLImageElement>) => {
          Reflect.set(event.currentTarget, "hidden", true);
        }}
        src={thumbnail}
      />
    );
  },
  deleteNoteConfirmationChildren = function deleteNoteConfirmationChildren(
    note: DomainTypes.Note | undefined,
    thumbnail: string | undefined,
    details: string,
  ): ReactNode {
    if (!note) {
      return undefined;
    }

    return (
      <div className="confirm-note">
        <DeleteNoteThumbnail thumbnail={thumbnail} />
        <span className="confirm-note-meta">
          {details || "No grade, serial or date recorded."}
        </span>
      </div>
    );
  },
  singleDeleteConfirmationOptions = function singleDeleteConfirmationOptions(
    note: DomainTypes.Note | undefined,
    noteId: number,
  ): ConfirmOptions {
    const thumbnail = deleteNoteThumbnail(note),
      details = deleteNoteDetails(note),
      childrenValue = deleteNoteConfirmationChildren(note, thumbnail, details),
      titleText = deleteNoteTitle(note, noteId);

    return {
      body: "This cannot be undone.",
      // The title names the note; this shows it, so a collector confirms the
      // Object rather than a word three other rows also answer to.
      children: childrenValue,
      confirmLabel: "Delete",
      title: `Delete ${titleText}?`,
    };
  },
  noteDeletionConfirmModule = {
    bulkDeleteConfirmationOptions,
    singleDeleteConfirmationOptions,
  };

export default noteDeletionConfirmModule;
