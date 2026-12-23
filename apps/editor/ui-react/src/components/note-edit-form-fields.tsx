import type {
  ComponentProps,
  Dispatch,
  InputHTMLAttributes,
  JSX,
  SetStateAction,
} from "react";
import type { NoteFormState, PositionMode } from "../lib/note-form";
import NoteTagsSection, {
  type TagsFieldHandle,
} from "./note-form/note-tags-section";
import type { ScrapeProgress, ScrapeSummary } from "../lib/note-scrape";
import type DomainTypes from "../types/domain";
import NoteImageSlots from "./note-form/note-image-slots";
import NoteOwnershipField from "./note-form/note-ownership-field";
import collectionPositionFieldsModule from "./collection-position-fields";
import desktopBridgeModule from "../lib/desktop-bridge";
import noteEditFormHelpersModule from "./note-edit-form-helpers";
import noteIdentityFieldsModule from "./note-form/note-identity-fields";

type ReadonlyFormImages = ComponentProps<typeof NoteImageSlots>["images"];

interface ReadonlyFormPlacement {
  readonly destinationCollectionId: number | undefined;
  readonly destinationNotesError: string;
  readonly destinationNotesLoading: boolean;
  readonly handleDestinationCollectionChange: (
    rawCollectionId: string | number,
  ) => void;
  readonly handlePositionModeChange: (mode: PositionMode) => void;
  readonly movingToDifferentCollection: boolean;
  readonly otherNotes: readonly DomainTypes.Note[];
  readonly positionMode: PositionMode;
  readonly positionReferenceId: number | undefined;
  readonly setPositionReferenceId: Dispatch<SetStateAction<number | undefined>>;
  readonly setShowCollectionAfterSave: Dispatch<SetStateAction<boolean>>;
  readonly showCollectionAfterSave: boolean;
}

interface ReadonlyFormScrape {
  readonly handleAutoPopulate: (url: string) => Promise<void>;
  readonly handleUndoScrape: () => void;
  readonly scrapeProgress: ScrapeProgress;
  readonly scrapeSummary: ScrapeSummary | undefined;
  readonly scrapeUndo: Readonly<Record<string, string>> | undefined;
  readonly scrapedCount: number;
  readonly scrapedFieldSource: (fieldName: string) => string;
  readonly scraping: boolean;
}

interface ReadonlyFormEditor {
  readonly collections: readonly DomainTypes.Collection[];
  readonly firstFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly form: NoteFormState;
  readonly formElementRef: LockedReferenceObject<LockedHTMLFormElement | null>;
  readonly handleFieldChange: (
    event: LockedReactChangeEvent<
      LockedHTMLInputElement | LockedHTMLTextAreaElement
    >,
  ) => void;
  readonly handleOwnedChange: (isOwned: boolean) => void;
  readonly handleSubmit: (
    event: LockedReactFormEvent<LockedHTMLFormElement>,
  ) => Promise<void>;
  readonly handleTagsChange: (tags: readonly string[]) => void;
  readonly images: ReadonlyFormImages;
  readonly isCreateMode: boolean;
  readonly placement: ReadonlyFormPlacement;
  readonly saving: boolean;
  readonly scrape: ReadonlyFormScrape;
  readonly setTagCloudQuery: Dispatch<SetStateAction<string>>;
  readonly suggestions: readonly string[];
  readonly tagCloudQuery: string;
}

interface NoteEditorFormFieldsProperties {
  readonly editor: ReadonlyFormEditor;
  readonly imagesGroupId: string;
  readonly selectedCollectionId: number | undefined;
  readonly tagsFieldRef: LockedReferenceObject<TagsFieldHandle | null>;
}

const { CollectionPositionFields } = collectionPositionFieldsModule,
  { handleNoteEditorTextContextMenu } = desktopBridgeModule,
  {
    canResolveScrapeUrl,
    resolveEmptyPositionMessage,
    resolveScrapeSummaryText,
  } = noteEditFormHelpersModule,
  { NoteIdentityFields, NoteNotesField, NoteUrlField } =
    noteIdentityFieldsModule,
  NoteEditorFormFields = function NoteEditorFormFields({
    editor,
    imagesGroupId,
    selectedCollectionId,
    tagsFieldRef,
  }: NoteEditorFormFieldsProperties): JSX.Element {
    const {
        collections,
        firstFieldRef,
        form,
        formElementRef,
        handleFieldChange,
        handleOwnedChange,
        handleSubmit,
        handleTagsChange,
        isCreateMode,
        saving,
        setTagCloudQuery,
        suggestions,
        tagCloudQuery,
      } = editor,
      { images, placement, scrape } = editor,
      {
        destinationCollectionId,
        destinationNotesError,
        destinationNotesLoading,
        handleDestinationCollectionChange,
        handlePositionModeChange,
        movingToDifferentCollection,
        otherNotes,
        positionMode,
        positionReferenceId,
        setPositionReferenceId,
        setShowCollectionAfterSave,
        showCollectionAfterSave,
      } = placement,
      {
        handleAutoPopulate,
        handleUndoScrape,
        scrapeProgress,
        scrapeSummary,
        scrapeUndo,
        scrapedCount,
        scrapedFieldSource,
        scraping,
      } = scrape,
      canScrapeUrl = canResolveScrapeUrl(scraping, form.url),
      scrapeSummaryText = resolveScrapeSummaryText(
        scrapeSummary,
        scrapedCount,
        scrapeProgress,
      );

    return (
      <form
        aria-busy={saving || undefined}
        className="form-grid"
        id="edit-note-form"
        autoComplete="off"
        onSubmit={(event: LockedReactFormEvent<LockedHTMLFormElement>) => {
          void handleSubmit(event);
        }}
        ref={(element: unknown): void => {
          Reflect.set(formElementRef, "current", element);
        }}
      >
        <NoteIdentityFields
          firstFieldRef={firstFieldRef}
          form={form}
          onChange={handleFieldChange}
          onContextMenu={handleNoteEditorTextContextMenu}
          scrapedFieldSource={scrapedFieldSource}
        />

        <NoteUrlField
          canScrape={canScrapeUrl}
          hasUndo={Boolean(scrapeSummary && scrapeUndo)}
          onChange={handleFieldChange}
          onContextMenu={handleNoteEditorTextContextMenu}
          onScrape={() => {
            void handleAutoPopulate(form.url);
          }}
          onUndo={handleUndoScrape}
          scrapeSummaryText={scrapeSummaryText}
          scraping={scraping}
          url={form.url}
        />

        <NoteNotesField
          form={form}
          onChange={handleFieldChange}
          onContextMenu={handleNoteEditorTextContextMenu}
          scrapedFieldSource={scrapedFieldSource}
        />

        <NoteOwnershipField owned={form.owned} onChange={handleOwnedChange} />

        <NoteImageSlots images={images} imagesGroupId={imagesGroupId} />

        <NoteTagsSection
          inputProps={
            // TS's InputHTMLAttributes has no data-* index of its own,
            // Though JSX allows the attribute.
            {
              "data-note-editor-context-field": "true",
              onContextMenu: handleNoteEditorTextContextMenu,
            } as InputHTMLAttributes<HTMLInputElement>
          }
          onChange={handleTagsChange}
          onSearch={setTagCloudQuery}
          onSelectSuggestion={(tag) => tagsFieldRef.current?.add(tag)}
          selected={form.tags}
          suggestions={suggestions}
          tagCloudQuery={tagCloudQuery}
          tagsFieldRef={tagsFieldRef}
        />

        <CollectionPositionFields
          collections={collections}
          currentCollectionId={selectedCollectionId}
          emptyPositionMessage={resolveEmptyPositionMessage(
            destinationCollectionId,
            selectedCollectionId,
          )}
          onCollectionChange={handleDestinationCollectionChange}
          onPositionModeChange={handlePositionModeChange}
          onPositionReferenceChange={setPositionReferenceId}
          onShowCollectionAfterChange={setShowCollectionAfterSave}
          positionError={destinationNotesError}
          positionLoading={destinationNotesLoading}
          positionMode={positionMode}
          positionNotes={otherNotes}
          positionReferenceId={positionReferenceId}
          selectedCollectionId={destinationCollectionId}
          showAfterAction="saving"
          showCollectionAfter={showCollectionAfterSave}
          showKeepPosition={!isCreateMode && !movingToDifferentCollection}
        />
      </form>
    );
  };

export default NoteEditorFormFields;
