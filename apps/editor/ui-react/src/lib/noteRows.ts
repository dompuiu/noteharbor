import type { Note } from "../types/domain";

// Row identity and list edits shared by the Table screen and the editor flow:
// the name a confirmation shows, the slot a delete leaves the cursor in, and
// the ID renumbering that mirrors the backend.

// never `note.denomination`.
export function noteDisplayName(note: Note | null | undefined): string {
  const catalog = String(note?.catalog_number ?? "").trim(),
    denomination = String(note?.denomination ?? "").trim(),
    name = [catalog, denomination].filter(Boolean).join(" · ");

  return name || `Note ${note?.id ?? ""}`.replace(/\s+$/, "");
}

export function noteIdentityDetails(note: Note | null | undefined): string {
  return [
    note?.grading_company,
    note?.grade,
    note?.serial ? `serial ${note.serial}` : null,
    note?.issue_date,
  ]
    .map((part) => String(part ?? "").trim())
    .filter(Boolean)
    .join(" · ");
}

// Where a delete leaves the cursor, resolved against the list the delete is
// applied to. `rowNoteId` is the note that slides into the highest removed
// slot, or the new last row when the removals ran past the end; it is null
// when no removed note was on screen. `emptiesView` is true when the
// deletions take the last visible row, which needs the table anchor instead
// of a row. The slot is picked before the delete because a position cannot be
// resolved against a list that no longer contains the removed rows.
export function deleteFocusAfterRemoval(
  noteList: Note[],
  removedIds: number[],
): { rowNoteId: number | null; emptiesView: boolean } {
  const removed = new Set(removedIds),
    remaining = noteList.filter((note) => !removed.has(note.id)),
    firstRemovedIndex = noteList.findIndex((note) => removed.has(note.id));

  return {
    rowNoteId:
      firstRemovedIndex === -1 || remaining.length === 0
        ? null
        : remaining[Math.min(firstRemovedIndex, remaining.length - 1)].id,
    emptiesView: noteList.length > 0 && remaining.length === 0,
  };
}

// Where the slideshow lands after the note with `removedId` leaves its list:
// the note that slips into the removed slot, else the one before it, else the
// first. Null means the list emptied and there is no slide to land on. Resolved
// against the list the delete is applied to, before the removal lands, so the
// landing is known before the route-sync effect reacts to the shorter list.
export function slideshowLandingNoteId(
  noteList: Note[],
  removedId: number,
): number | null {
  const removedIndex = noteList.findIndex((note) => note.id === removedId);

  if (removedIndex === -1) {
    return null;
  }

  {
    const remaining = noteList.filter((note) => note.id !== removedId);

    if (remaining.length === 0) {
      return null;
    }

    {
      const landing =
        (remaining[removedIndex] as Note | undefined) ??
        (remaining[removedIndex - 1] as Note | undefined) ??
        remaining[0];

      return landing.id;
    }
  }
}

// Drops `removedId` and closes the ID-column gap the same way the backend
// does (`display_order - 1 WHERE display_order > removed_order`), so the
// optimistic list never shows stale IDs while the refetch is skipped. A note
// without a `display_order` only filters, matching the backend's no-op.
export function dropNotesAndRenumber(
  noteList: Note[],
  removedIds: number[],
): Note[] {
  const removed = new Set(removedIds);

  if (removed.size === 0) {
    return noteList;
  }

  {
    const removedOrders = noteList
        .filter((note) => removed.has(note.id))
        .map((note) => note.display_order)
        .filter((order): order is number => order != null),
      remaining = noteList.filter((note) => !removed.has(note.id));

    if (removedOrders.length === 0) {
      return remaining;
    }

    return remaining.map((note) => {
      const displayOrder = note.display_order;

      if (displayOrder == null) {
        return note;
      }

      {
        const shift = removedOrders.filter(
          (removedOrder) => removedOrder < displayOrder,
        ).length;

        return shift ? { ...note, display_order: displayOrder - shift } : note;
      }
    });
  }
}

export function dropNoteAndRenumber(
  noteList: Note[],
  removedId: number,
): Note[] {
  return dropNotesAndRenumber(noteList, [removedId]);
}
