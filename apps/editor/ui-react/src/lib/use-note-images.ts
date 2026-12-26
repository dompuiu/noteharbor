"use no memo";

import type {
  UseNoteImagesOptions,
  UseNoteImagesResult,
} from "./use-note-images-types";
import noteImagesHelpersModule from "./use-note-images-helpers";
import noteImagesStateModule from "./use-note-images-state";

const { createNoteImagesResult } = noteImagesHelpersModule,
  { useNoteImagesModel } = noteImagesStateModule,
  useNoteImages = function useNoteImages({
    denomination,
  }: UseNoteImagesOptions): UseNoteImagesResult {
    const model = useNoteImagesModel(denomination);
    return createNoteImagesResult(model);
  };

export default useNoteImages;
