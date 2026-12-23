import allNotesRouteModel from "./all-notes-route-model";
import { useNavigate } from "react-router-dom";

interface AllNotesRouteSlideshowOptions {
  readonly allNotesUrl: (hash?: string) => {
    readonly hash: string;
    readonly pathname: string;
    readonly search: string;
  };
  readonly hash: string;
  readonly previewKinds: readonly string[];
}

interface AllNotesRouteSlideshow {
  readonly handleChangeSlideshowIndex: (
    updater: number | ((current: number) => number),
    visibleNotes: readonly { readonly id: number }[],
  ) => void;
  readonly handleClosePreview: (noteId: number) => void;
  readonly handleCloseSlideshow: () => void;
  readonly handleOpenPreview: (noteId: number, kind: string) => void;
  readonly jumpPreview: (
    edge: "start" | "end",
    visibleNotes: readonly { readonly id: number }[],
  ) => boolean;
  readonly jumpToPreview: (
    position: number,
    visibleNotes: readonly { readonly id: number }[],
  ) => void;
  readonly movePreview: (
    offset: number,
    visibleNotes: readonly { readonly id: number }[],
  ) => void;
  readonly openSlideshow: (noteId: number) => void;
  readonly previewKind: string | undefined;
  readonly slideshowActive: boolean;
  readonly slideshowNoteId: number | undefined;
}

const {
    boundedSlideshowIndex,
    edgeNoteIndex,
    edgePreviewKind,
    findSlideshowIndex,
    parseSlideshowHash,
    previewMoveTarget,
  } = allNotesRouteModel,
  useAllNotesRouteSlideshow = function useAllNotesRouteSlideshow({
    allNotesUrl,
    hash,
    previewKinds,
  }: AllNotesRouteSlideshowOptions): AllNotesRouteSlideshow {
    const navigate = useNavigate();

    // The slideshow hash names one note and, optionally, one page of its image
    // Popover. Walking the room replaces the entry so Back returns to the list.
    {
      const slideshowRoute = parseSlideshowHash(hash),
        slideshowNoteId = slideshowRoute?.noteId ?? undefined,
        previewKind = slideshowRoute?.previewKind ?? undefined,
        isSlideshowActive = slideshowNoteId !== undefined,
        openSlideshow = function openSlideshow(noteId: number): void {
          void navigate(allNotesUrl(`#slideshow/${noteId}`));
        },
        handleCloseSlideshow = function handleCloseSlideshow(): void {
          void navigate(allNotesUrl(), { replace: true });
        },
        applySlideshowIndex = function applySlideshowIndex(
          updater: number | ((current: number) => number),
          visibleNotes: readonly { readonly id: number }[],
          slideshowIndex: number,
        ): void {
          const boundedIndex = boundedSlideshowIndex(
              updater,
              slideshowIndex,
              visibleNotes.length,
            ),
            nextNote = visibleNotes.at(boundedIndex);

          if (nextNote) {
            void navigate(allNotesUrl(`#slideshow/${nextNote.id}`), {
              replace: true,
            });
          }
        },
        handleChangeSlideshowIndex = function handleChangeSlideshowIndex(
          updater: number | ((current: number) => number),
          visibleNotes: readonly { readonly id: number }[],
        ): void {
          const slideshowIndex = findSlideshowIndex(
            visibleNotes,
            slideshowNoteId,
          );

          if (visibleNotes.length === 0 || slideshowIndex < 0) {
            return;
          }

          applySlideshowIndex(updater, visibleNotes, slideshowIndex);
        },
        handleOpenPreview = function handleOpenPreview(
          noteId: number,
          kind: string,
        ): void {
          void navigate(allNotesUrl(`#slideshow/${noteId}/preview/${kind}`));
        },
        handleClosePreview = function handleClosePreview(noteId: number): void {
          void navigate(allNotesUrl(`#slideshow/${noteId}`), { replace: true });
        },
        navigateToPreviewTarget = function navigateToPreviewTarget({
          offset,
          previewKind: currentPreviewKind,
          slideshowIndex,
          visibleNotes,
        }: {
          readonly offset: number;
          readonly previewKind: string;
          readonly slideshowIndex: number;
          readonly visibleNotes: readonly { readonly id: number }[];
        }): void {
          const target = previewMoveTarget({
            offset,
            previewKind: currentPreviewKind,
            previewKinds,
            slideshowIndex,
            visibleNotes,
          });

          if (target) {
            void navigate(
              allNotesUrl(
                `#slideshow/${visibleNotes[target.noteIndex].id}/preview/${previewKinds[target.itemIndex]}`,
              ),
              { replace: true },
            );
          }
        },
        movePreview = function movePreview(
          offset: number,
          visibleNotes: readonly { readonly id: number }[],
        ): void {
          const slideshowIndex = findSlideshowIndex(
            visibleNotes,
            slideshowNoteId,
          );

          if (
            !isSlideshowActive ||
            visibleNotes.length === 0 ||
            previewKind === undefined ||
            previewKind === ""
          ) {
            return;
          }

          navigateToPreviewTarget({
            offset,
            previewKind,
            slideshowIndex,
            visibleNotes,
          });
        },
        jumpToPreview = function jumpToPreview(
          position: number,
          visibleNotes: readonly { readonly id: number }[],
        ): void {
          if (
            !isSlideshowActive ||
            visibleNotes.length === 0 ||
            previewKind === undefined ||
            previewKind === ""
          ) {
            return;
          }

          const perNote = previewKinds.length,
            target = Math.min(
              Math.max(position, 1),
              visibleNotes.length * perNote,
            ),
            nextNoteIndex = Math.floor((target - 1) / perNote),
            nextItemIndex = (target - 1) % perNote,
            nextNote = visibleNotes.at(nextNoteIndex);

          if (nextNote) {
            void navigate(
              allNotesUrl(
                `#slideshow/${nextNote.id}/preview/${previewKinds[nextItemIndex]}`,
              ),
              { replace: true },
            );
          }
        },
        doesJumpPreview = function doesJumpPreview(
          edge: "start" | "end",
          visibleNotes: readonly { readonly id: number }[],
        ): boolean {
          if (
            !isSlideshowActive ||
            visibleNotes.length === 0 ||
            previewKind === undefined ||
            previewKind === ""
          ) {
            return false;
          }

          const nextNoteIndex = edgeNoteIndex(edge, visibleNotes),
            nextNote = visibleNotes.at(nextNoteIndex),
            nextKind = edgePreviewKind(edge, previewKinds);

          if (
            !nextNote ||
            (nextNote.id === slideshowNoteId && nextKind === previewKind)
          ) {
            return false;
          }

          void navigate(
            allNotesUrl(`#slideshow/${nextNote.id}/preview/${nextKind}`),
            { replace: true },
          );

          return true;
        };

      return {
        handleChangeSlideshowIndex,
        handleClosePreview,
        handleCloseSlideshow,
        handleOpenPreview,
        jumpPreview: doesJumpPreview,
        jumpToPreview,
        movePreview,
        openSlideshow,
        previewKind,
        slideshowActive: isSlideshowActive,
        slideshowNoteId,
      };
    }
  };

export default useAllNotesRouteSlideshow;
