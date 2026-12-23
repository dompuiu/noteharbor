import type { Dispatch, RefObject, SetStateAction } from "react";
import type { NoteFormState, SaveIntent } from "./note-form";
import type DomainTypes from "../types/domain";
import type { NoteScrapeController } from "./use-note-scrape";
import type useNoteImages from "./use-note-images";
import type useNotePlacement from "./use-note-placement";

export default interface UseNoteFormResult {
  readonly cancelHref: string;
  readonly collections: readonly DomainTypes.Collection[];
  readonly dirty: boolean;
  readonly error: string;
  readonly firstFieldRef: RefObject<HTMLInputElement | null>;
  readonly form: NoteFormState;
  readonly formElementRef: RefObject<HTMLFormElement | null>;
  readonly handleCopyNoteDetails: () => Promise<void>;
  readonly handleFieldChange: (
    event: LockedReactChangeEvent<
      LockedHTMLInputElement | LockedHTMLTextAreaElement
    >,
  ) => void;
  readonly handleOwnedChange: (isOwned: boolean) => void;
  readonly handlePasteNoteDetails: () => Promise<void>;
  readonly handleSubmit: (
    event: LockedReactFormEvent<LockedHTMLFormElement>,
  ) => Promise<void>;
  readonly handleTagsChange: (tags: readonly string[]) => void;
  readonly images: ReturnType<typeof useNoteImages>;
  readonly isCreateMode: boolean;
  readonly loading: boolean;
  readonly placement: ReturnType<typeof useNotePlacement>;
  readonly saveAnnouncement: string;
  readonly saving: boolean;
  readonly scrape: NoteScrapeController;
  readonly setSaveIntent: (intent: SaveIntent) => void;
  readonly setTagCloudQuery: Dispatch<SetStateAction<string>>;
  readonly suggestions: readonly string[];
  readonly tagCloudQuery: string;
}
