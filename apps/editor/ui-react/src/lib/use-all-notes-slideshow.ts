import useAllNotesSlideshowStateModule from "./use-all-notes-slideshow-state";

const useAllNotesSlideshow = function useAllNotesSlideshow(
  options: Parameters<
    typeof useAllNotesSlideshowStateModule.useAllNotesSlideshow
  >[0],
): ReturnType<typeof useAllNotesSlideshowStateModule.useAllNotesSlideshow> {
  return useAllNotesSlideshowStateModule.useAllNotesSlideshow(options);
};

export default useAllNotesSlideshow;
