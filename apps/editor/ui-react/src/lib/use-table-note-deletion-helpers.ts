import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import type TableNoteDeletionTypes from "./use-table-note-deletion.types";
import noteRowsModule from "./note-rows";

type UseTableNoteDeletionOptions =
  TableNoteDeletionTypes["useTableNoteDeletionOptions"];

const { deleteFocusAfterRemoval, dropNoteAndRenumber, slideshowLandingNoteId } =
    noteRowsModule,
  noteDeleteFocusRemoval = function noteDeleteFocusRemoval(
    isFromSlideshow: boolean,
    orderedNotes: readonly DomainTypes.Note[],
    noteId: number,
  ): ReturnType<typeof deleteFocusAfterRemoval> | undefined {
    if (isFromSlideshow) {
      return undefined;
    }
    return deleteFocusAfterRemoval(orderedNotes, [noteId]);
  },
  noteSlideshowLanding = function noteSlideshowLanding(
    isFromSlideshow: boolean,
    slideshowNotes: readonly DomainTypes.Note[],
    noteId: number,
  ): number | undefined {
    if (!isFromSlideshow) {
      return undefined;
    }
    return slideshowLandingNoteId(slideshowNotes, noteId);
  },
  applyLocalNoteRemoval = function applyLocalNoteRemoval(
    noteId: number,
    setNotes: Dispatch<SetStateAction<readonly DomainTypes.Note[]>>,
    setSelectedIds: Dispatch<SetStateAction<readonly number[]>>,
  ): void {
    setNotes((current) => dropNoteAndRenumber(current, noteId));
    setSelectedIds((current) => current.filter((id) => id !== noteId));
  },
  recordSlideshowLanding = function recordSlideshowLanding(
    pendingSlideshowLandingReference: UseTableNoteDeletionOptions["pendingSlideshowLandingRef"],
    {
      fromSlideshow,
      noteId,
      slideshowLanding,
    }: {
      readonly fromSlideshow: boolean;
      readonly noteId: number;
      readonly slideshowLanding: number | undefined;
    },
  ): void {
    if (!fromSlideshow) {
      return;
    }

    // The route-sync effect is the single place that reacts to a route whose
    // Note has left the list, so record the landing intent and let it move the
    // Slideshow on rather than race it with a second route write here.
    Reflect.set(pendingSlideshowLandingReference, "current", {
      landingId: slideshowLanding ?? undefined,
      removedId: noteId,
    });
  },
  landNoteDeleteFocus = function landNoteDeleteFocus(
    isFromSlideshow: boolean,
    removal: Readonly<ReturnType<typeof deleteFocusAfterRemoval>> | undefined,
    landFocusAfterDelete: UseTableNoteDeletionOptions["landFocusAfterDelete"],
  ): void {
    if (!isFromSlideshow && removal) {
      landFocusAfterDelete(removal);
    }
  },
  noteDeletionHelpersModule = {
    applyLocalNoteRemoval,
    landNoteDeleteFocus,
    noteDeleteFocusRemoval,
    noteSlideshowLanding,
    recordSlideshowLanding,
  };

export default noteDeletionHelpersModule;
