import type DomainTypes from "../types/domain";

type PositionMode = "keep" | "start" | "end" | "before" | "after";
type ThumbSide = "front" | "back";
type ImageVariant = "full" | "thumbnail";
type SaveIntent = "stay" | "return";
type TextFieldName =
  | "catalog_number"
  | "denomination"
  | "grade"
  | "grading_company"
  | "issue_date"
  | "notes"
  | "serial"
  | "url"
  | "watermark";

interface SaveSuccessResult {
  readonly collection?: DomainTypes.Collection;
  readonly intent: SaveIntent;
  readonly message?: string;
  readonly note: DomainTypes.Note;
  readonly reorderedNotes?: readonly DomainTypes.Note[];
}

type SaveSuccessHandler = (result: SaveSuccessResult) => void;

interface NoteFormState {
  readonly denomination: string;
  readonly issue_date: string;
  readonly catalog_number: string;
  readonly grading_company: string;
  readonly grade: string;
  readonly watermark: string;
  readonly serial: string;
  readonly url: string;
  readonly notes: string;
  readonly owned: boolean;
  readonly tags: readonly string[];
  readonly [field: string]: string | boolean | readonly string[];
}

interface ImageSlot {
  readonly key: string;
  readonly type: ThumbSide;
  readonly variant: ImageVariant;
  readonly label: string;
}

interface NoteDraftImages {
  readonly currentImages: readonly DomainTypes.ImageRecord[];
  readonly deletedSlots: Readonly<Record<string, boolean | undefined>>;
  readonly generatedThumbnails: Readonly<Record<ThumbSide, boolean>>;
  readonly pendingImages: Readonly<Record<string, LockedFile | undefined>>;
  readonly pendingScrapedImages: Readonly<Record<string, string | undefined>>;
}

interface EditorState extends NoteDraftImages {
  readonly destinationCollectionId: number | undefined;
  readonly form: NoteFormState;
  readonly positionMode: PositionMode;
  readonly positionReferenceId: number | undefined;
  readonly scrapeDetails: DomainTypes.JsonValue | undefined;
}

interface SaveNoteDraftInput {
  readonly destinationCollectionId: number | undefined;
  readonly draft: Readonly<Omit<NoteDraftImages, "currentImages">> & {
    readonly form: NoteFormState;
    readonly scrapeDetails: DomainTypes.JsonValue | undefined;
  };
  readonly isCreateMode: boolean;
  readonly movingToDifferentCollection: boolean;
  readonly noteId: number | string | undefined;
  readonly positionMode: PositionMode;
  readonly positionReferenceId: number | undefined;
  readonly selectedCollectionId: number | undefined;
  readonly targetCollectionId: number;
}

interface SaveNoteDraftResult {
  readonly moved: boolean;
  readonly note: DomainTypes.Note;
  readonly reorderedNotes: readonly DomainTypes.Note[] | undefined;
}

// eslint-disable-next-line import/no-named-export -- Named type exports: the module default is its runtime value.
export type {
  EditorState,
  ImageSlot,
  NoteDraftImages,
  NoteFormState,
  PositionMode,
  SaveIntent,
  SaveNoteDraftInput,
  SaveNoteDraftResult,
  SaveSuccessHandler,
  SaveSuccessResult,
  TextFieldName,
  ThumbSide,
};
