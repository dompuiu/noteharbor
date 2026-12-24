import type DomainTypes from "../types/domain";

// Row identity and list edits shared by the Table screen and the editor flow:
// The name a confirmation shows, the slot a delete leaves the cursor in, and
// The ID renumbering that mirrors the backend.

// Never `note.denomination`.
const noteDisplayName = function noteDisplayName(
    note: DomainTypes.Note | undefined,
  ): string {
    const catalog = (note?.catalog_number ?? "").trim(),
      denomination = (note?.denomination ?? "").trim(),
      name = [catalog, denomination].filter(Boolean).join(" · ");

    return name || `Note ${note?.id ?? ""}`.replace(/\s+$/, "");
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
  // Where a delete leaves the cursor, resolved against the list the delete is
  // Applied to. `rowNoteId` is the note that slides into the highest removed
  // Slot, or the new last row when the removals ran past the end; it is undefined
  // When no removed note was on screen. `emptiesView` is true when the
  // Deletions take the last visible row, which needs the table anchor instead
  // Of a row. The slot is picked before the delete because a position cannot be
  // Resolved against a list that no longer contains the removed rows.
  resolveRowNoteId = function resolveRowNoteId(
    firstRemovedIndex: number,
    remaining: readonly DomainTypes.Note[],
  ): number | undefined {
    if (firstRemovedIndex === -1 || remaining.length === 0) {
      return undefined;
    }
    return remaining[Math.min(firstRemovedIndex, remaining.length - 1)].id;
  },
  deleteFocusAfterRemoval = function deleteFocusAfterRemoval(
    noteList: readonly DomainTypes.Note[],
    removedIds: readonly number[],
  ): { rowNoteId: number | undefined; emptiesView: boolean } {
    const removed = new Set(removedIds),
      remaining = noteList.filter((note) => !removed.has(note.id)),
      firstRemovedIndex = noteList.findIndex((note) => removed.has(note.id)),
      rowNoteIdValue = resolveRowNoteId(firstRemovedIndex, remaining);
    return {
      emptiesView: noteList.length > 0 && remaining.length === 0,
      rowNoteId: rowNoteIdValue,
    };
  },
  landingNote = function landingNote(
    remaining: readonly DomainTypes.Note[],
    removedIndex: number,
  ): DomainTypes.Note {
    return (
      remaining.at(removedIndex) ??
      remaining.at(removedIndex - 1) ??
      remaining[0]
    );
  },
  // Where the slideshow lands after the note with `removedId` leaves its list:
  // The note that slips into the removed slot, else the one before it, else the
  // First. Null means the list emptied and there is no slide to land on. Resolved
  // Against the list the delete is applied to, before the removal lands, so the
  // Landing is known before the route-sync effect reacts to the shorter list.
  slideshowLandingNoteId = function slideshowLandingNoteId(
    noteList: readonly DomainTypes.Note[],
    removedId: number,
  ): number | undefined {
    const removedIndex = noteList.findIndex((note) => note.id === removedId);

    if (removedIndex === -1) {
      return undefined;
    }

    {
      const remaining = noteList.filter((note) => note.id !== removedId);

      if (remaining.length === 0) {
        return undefined;
      }

      return landingNote(remaining, removedIndex).id;
    }
  },
  // Drops `removedId` and closes the ID-column gap the same way the backend
  // Does (`display_order - 1 WHERE display_order > removed_order`), so the
  // Optimistic list never shows stale IDs while the refetch is skipped. A note
  // Without a `display_order` only filters, matching the backend's no-op.
  collectRemovedOrders = function collectRemovedOrders(
    noteList: readonly DomainTypes.Note[],
    removed: Readonly<Set<number>>,
  ): number[] {
    return noteList
      .filter((note) => removed.has(note.id))
      .map((note) => note.display_order)
      .filter((order): order is number => order !== undefined);
  },
  renumberNote = function renumberNote(
    note: DomainTypes.Note,
    removedOrders: readonly number[],
  ): DomainTypes.Note {
    const displayOrder = note.display_order;
    if (displayOrder === undefined) {
      return note;
    }
    {
      const shift = removedOrders.filter(
        (removedOrder) => removedOrder < displayOrder,
      ).length;
      if (shift) {
        return { ...note, display_order: displayOrder - shift };
      }
      return note;
    }
  },
  dropNotesAndRenumber = function dropNotesAndRenumber(
    noteList: readonly DomainTypes.Note[],
    removedIds: readonly number[],
  ): readonly DomainTypes.Note[] {
    const removed = new Set(removedIds);
    if (removed.size === 0) {
      return noteList;
    }
    {
      const removedOrders = collectRemovedOrders(noteList, removed),
        remaining = noteList.filter((note) => !removed.has(note.id));
      if (removedOrders.length === 0) {
        return remaining;
      }
      return remaining.map((note) => renumberNote(note, removedOrders));
    }
  },
  dropNoteAndRenumber = function dropNoteAndRenumber(
    noteList: readonly DomainTypes.Note[],
    removedId: number,
  ): readonly DomainTypes.Note[] {
    return dropNotesAndRenumber(noteList, [removedId]);
  },
  noteRowsModule = {
    deleteFocusAfterRemoval,
    dropNoteAndRenumber,
    dropNotesAndRenumber,
    noteDisplayName,
    noteIdentityDetails,
    slideshowLandingNoteId,
  };

export default noteRowsModule;
