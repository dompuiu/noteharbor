"use no memo";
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
  readonly images: ComponentProps<typeof NoteImageSlots>["images"];
  readonly isCreateMode: boolean;
  readonly placement: ReadonlyFormPlacement;
  readonly saving: boolean;
  readonly scrape: ReadonlyFormScrape;
  readonly setTagCloudQuery: Dispatch<SetStateAction<string>>;
  readonly suggestions: readonly string[];
  readonly tagCloudQuery: string;
}

interface NoteEditorSectionProperties {
  readonly editor: ReadonlyFormEditor;
  readonly imagesGroupId: string;
  readonly selectedCollectionId: number | undefined;
  readonly tagsFieldRef: LockedReferenceObject<TagsFieldHandle | null>;
}

type UrlFieldProperties = ComponentProps<typeof NoteUrlField>;
type TagsSectionProperties = ComponentProps<typeof NoteTagsSection>;
type CollectionPositionProperties = ComponentProps<
  typeof CollectionPositionFields
>;
type PositionDataProperties = Pick<
  CollectionPositionProperties,
  | "collections"
  | "currentCollectionId"
  | "emptyPositionMessage"
  | "positionError"
  | "positionLoading"
  | "positionMode"
  | "positionNotes"
  | "positionReferenceId"
  | "selectedCollectionId"
  | "showAfterAction"
  | "showCollectionAfter"
  | "showKeepPosition"
>;
type PositionHandlerProperties = Pick<
  CollectionPositionProperties,
  | "onCollectionChange"
  | "onPositionModeChange"
  | "onPositionReferenceChange"
  | "onShowCollectionAfterChange"
>;

const { CollectionPositionFields } = collectionPositionFieldsModule,
  { handleNoteEditorTextContextMenu } = desktopBridgeModule,
  {
    canResolveScrapeUrl,
    resolveEmptyPositionMessage,
    resolveScrapeSummaryText,
  } = noteEditFormHelpersModule,
  { NoteIdentityFields, NoteNotesField, NoteUrlField } =
    noteIdentityFieldsModule,
  NoteIdentitySection = function NoteIdentitySection(
    properties: NoteEditorSectionProperties,
  ): JSX.Element {
    const { editor } = properties;
    return (
      <NoteIdentityFields
        firstFieldRef={editor.firstFieldRef}
        form={editor.form}
        onChange={editor.handleFieldChange}
        onContextMenu={handleNoteEditorTextContextMenu}
        scrapedFieldSource={editor.scrape.scrapedFieldSource}
      />
    );
  },
  resolveUrlFieldOptions = function resolveUrlFieldOptions(
    editor: NoteEditorSectionProperties["editor"],
  ): Pick<UrlFieldProperties, "canScrape" | "hasUndo" | "scrapeSummaryText"> {
    const { scrape } = editor;
    return {
      canScrape: canResolveScrapeUrl(scrape.scraping, editor.form.url),
      hasUndo: Boolean(scrape.scrapeSummary && scrape.scrapeUndo),
      scrapeSummaryText: resolveScrapeSummaryText(
        scrape.scrapeSummary,
        scrape.scrapedCount,
        scrape.scrapeProgress,
      ),
    };
  },
  createUrlScrapeHandler = function createUrlScrapeHandler(
    editor: NoteEditorSectionProperties["editor"],
  ): () => void {
    return function handleScrapeUrl(): void {
      void editor.scrape.handleAutoPopulate(editor.form.url);
    };
  },
  buildUrlFieldProperties = function buildUrlFieldProperties(
    properties: NoteEditorSectionProperties,
  ): UrlFieldProperties {
    const { editor } = properties;
    return {
      ...resolveUrlFieldOptions(editor),
      onChange: editor.handleFieldChange,
      onContextMenu: handleNoteEditorTextContextMenu,
      onScrape: createUrlScrapeHandler(editor),
      onUndo: editor.scrape.handleUndoScrape,
      scraping: editor.scrape.scraping,
      url: editor.form.url,
    };
  },
  NoteUrlSection = function NoteUrlSection(
    properties: NoteEditorSectionProperties,
  ): JSX.Element {
    return <NoteUrlField {...buildUrlFieldProperties(properties)} />;
  },
  NoteNotesSection = function NoteNotesSection(
    properties: NoteEditorSectionProperties,
  ): JSX.Element {
    const { editor } = properties;
    return (
      <NoteNotesField
        form={editor.form}
        onChange={editor.handleFieldChange}
        onContextMenu={handleNoteEditorTextContextMenu}
        scrapedFieldSource={editor.scrape.scrapedFieldSource}
      />
    );
  },
  NoteOwnershipSection = function NoteOwnershipSection(
    properties: NoteEditorSectionProperties,
  ): JSX.Element {
    const { editor } = properties;
    return (
      <NoteOwnershipField
        onChange={editor.handleOwnedChange}
        owned={editor.form.owned}
      />
    );
  },
  NoteImagesSection = function NoteImagesSection(
    properties: NoteEditorSectionProperties,
  ): JSX.Element {
    return (
      <NoteImageSlots
        images={properties.editor.images}
        imagesGroupId={properties.imagesGroupId}
      />
    );
  },
  buildTagsInputProperties =
    function buildTagsInputProperties(): InputHTMLAttributes<HTMLInputElement> {
      return {
        "data-note-editor-context-field": "true",
        onContextMenu: handleNoteEditorTextContextMenu,
      } as InputHTMLAttributes<HTMLInputElement>;
    },
  buildTagsSectionProperties = function buildTagsSectionProperties(
    properties: NoteEditorSectionProperties,
  ): TagsSectionProperties {
    const { editor, tagsFieldRef } = properties;
    return {
      inputProps: buildTagsInputProperties(),
      onChange: editor.handleTagsChange,
      onSearch: editor.setTagCloudQuery,
      onSelectSuggestion: (tag): void => {
        tagsFieldRef.current?.add(tag);
      },
      selected: editor.form.tags,
      suggestions: editor.suggestions,
      tagCloudQuery: editor.tagCloudQuery,
      tagsFieldRef,
    };
  },
  NoteTagsSectionView = function NoteTagsSectionView(
    properties: NoteEditorSectionProperties,
  ): JSX.Element {
    return <NoteTagsSection {...buildTagsSectionProperties(properties)} />;
  },
  resolvePositionEmptyMessage = function resolvePositionEmptyMessage(
    properties: NoteEditorSectionProperties,
  ): string | undefined {
    return resolveEmptyPositionMessage(
      properties.editor.placement.destinationCollectionId,
      properties.selectedCollectionId,
    );
  },
  shouldShowKeepPosition = function shouldShowKeepPosition(
    editor: NoteEditorSectionProperties["editor"],
  ): boolean {
    return (
      !editor.isCreateMode && !editor.placement.movingToDifferentCollection
    );
  },
  buildPositionDataProperties = function buildPositionDataProperties(
    properties: NoteEditorSectionProperties,
  ): PositionDataProperties {
    const { editor, selectedCollectionId } = properties,
      { placement } = editor;
    return {
      collections: editor.collections,
      currentCollectionId: selectedCollectionId,
      emptyPositionMessage: resolvePositionEmptyMessage(properties),
      positionError: placement.destinationNotesError,
      positionLoading: placement.destinationNotesLoading,
      positionMode: placement.positionMode,
      positionNotes: placement.otherNotes,
      positionReferenceId: placement.positionReferenceId,
      selectedCollectionId: placement.destinationCollectionId,
      showAfterAction: "saving",
      showCollectionAfter: placement.showCollectionAfterSave,
      showKeepPosition: shouldShowKeepPosition(editor),
    };
  },
  buildPositionHandlerProperties = function buildPositionHandlerProperties(
    properties: NoteEditorSectionProperties,
  ): PositionHandlerProperties {
    const { placement } = properties.editor;
    return {
      onCollectionChange: placement.handleDestinationCollectionChange,
      onPositionModeChange: placement.handlePositionModeChange,
      onPositionReferenceChange: placement.setPositionReferenceId,
      onShowCollectionAfterChange: placement.setShowCollectionAfterSave,
    };
  },
  NotePositionSection = function NotePositionSection(
    properties: NoteEditorSectionProperties,
  ): JSX.Element {
    const positionProperties = {
      ...buildPositionDataProperties(properties),
      ...buildPositionHandlerProperties(properties),
    };
    return <CollectionPositionFields {...positionProperties} />;
  },
  noteEditFormSectionsModule = {
    NoteIdentitySection,
    NoteImagesSection,
    NoteNotesSection,
    NoteOwnershipSection,
    NotePositionSection,
    NoteTagsSectionView,
    NoteUrlSection,
  };
export default noteEditFormSectionsModule;
