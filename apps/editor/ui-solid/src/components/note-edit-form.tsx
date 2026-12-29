/* oxlint-disable eslint/arrow-body-style, eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-ternary, eslint/sort-imports, solid/no-react-specific-props, typescript/explicit-function-return-type, typescript/no-unnecessary-condition, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style, unicorn-js/consistent-boolean-name, unicorn-js/no-unused-properties -- Note editor form composes its header, fields, image slots, scrape overlay, and image preview. */
import { For, Show, createMemo } from "solid-js";
import type { JSX } from "@solidjs/web";
import CollectionPositionFields from "./collection-position-fields";
import FieldLabel from "./note-form/field-label";
import ImagePopover from "./image-popover";
import NoteCounter from "./note-counter";
import NoteImageSlots from "./note-form/note-image-slots";
import ScrapedDetailsPanel from "./note-form/scraped-details-panel";
import ScrapeConflictOverlay from "./note-form/scrape-conflict-overlay";
import TagSuggestionCloud from "./note-form/tag-suggestion-cloud";
import tagsFieldModule from "./tags-field";
import type { TagsFieldHandle } from "./tags-field-controller";
import desktopBridgeModule from "../lib/desktop-bridge";
import noteScrapeModule from "../lib/note-scrape";
import noteFormModule, {
  type NoteFormState,
  type PositionMode,
  type SaveIntent,
  type SaveSuccessHandler,
  type TextFieldName,
} from "../lib/note-form";
import ariaBoolean from "../lib/aria";
import reactiveModule from "../lib/reactive";
import toastModule from "./toast";
import useNoteEditorShortcuts from "../lib/use-note-editor-shortcuts";
import useNoteForm from "../lib/use-note-form";

interface NoteEditFormProperties {
  readonly cancelLabel?: string;
  readonly currentNotePosition?: number;
  readonly initialPositionMode?: PositionMode;
  readonly initialPositionReferenceId?: number;
  readonly nextNoteId?: number;
  readonly noteId?: number | string;
  readonly onAddBefore?: () => void;
  readonly onCancel?: () => void;
  readonly onDelete?: () => void;
  readonly onDirtyChange?: (isDirty: boolean) => void;
  readonly onImagePreviewChange?: (isOpen: boolean) => void;
  readonly onJumpToPosition?: (position: number) => void;
  readonly onNavigateNext?: () => void;
  readonly onNavigatePrevious?: () => void;
  readonly onReady?: () => void;
  readonly onSaveSuccess?: SaveSuccessHandler;
  readonly overlay?: boolean;
  readonly previousNoteId?: number;
  readonly selectedCollectionId?: number;
  readonly showCounter?: boolean;
  readonly shortcutsDisabled?: boolean;
  readonly totalNotesInView?: number;
}

const { handleNoteEditorTextContextMenu } = desktopBridgeModule,
  { createDomId } = reactiveModule,
  { TagsField } = tagsFieldModule,
  { formatScrapeSummary } = noteScrapeModule,
  { NOTE_FIELD_LABELS, NOTE_TEXT_FIELD_NAMES, fieldInputId } = noteFormModule,
  { Toast } = toastModule,
  IDENTITY_FIELDS = NOTE_TEXT_FIELD_NAMES.filter(
    (name) => name !== "url" && name !== "notes",
  ),
  resolveScreenTitle = function resolveScreenTitle(
    isCreateMode: boolean,
    denomination: string,
  ): string {
    if (isCreateMode) {
      return "Add note";
    }
    return denomination.trim() || "Untitled note";
  },
  resolveWrapperClassName = function resolveWrapperClassName(
    isOverlay: boolean,
  ): string {
    if (isOverlay) {
      return "edit-note-overlay-content";
    }
    return "screen-stack note-editor-screen";
  },
  canNavigateTo = function canNavigateTo(
    noteId: number | undefined,
    isSaving: boolean,
  ): boolean {
    return Boolean(noteId) && !isSaving;
  },
  resolveEmptyPositionMessage = function resolveEmptyPositionMessage(
    destinationCollectionId: number | undefined,
    selectedCollectionId: number | undefined,
  ): string | undefined {
    if (destinationCollectionId !== selectedCollectionId) {
      return "This note will be the only one in the destination collection.";
    }
    return undefined;
  },
  resolveCancelLabel = function resolveCancelLabel(
    isCreateMode: boolean,
  ): string {
    if (isCreateMode) {
      return "Add & close";
    }
    return "Save & close";
  },
  resolveSaveLabel = function resolveSaveLabel(
    isSaving: boolean,
    isCreateMode: boolean,
  ): string {
    if (isSaving) {
      if (isCreateMode) {
        return "Adding...";
      }
      return "Saving...";
    }
    if (isCreateMode) {
      return "Add";
    }
    return "Save";
  },
  resolveScrapeSummaryText = function resolveScrapeSummaryText(
    scrapeSummary: { readonly reason: string } | undefined,
    scrapedCount: number,
    scrapeProgress: { readonly count: number; readonly source: string },
  ): string {
    if (scrapeSummary) {
      return formatScrapeSummary({
        count: scrapedCount,
        reason: scrapeSummary.reason as "filled" | "match" | "kept",
        source: scrapeProgress.source,
      });
    }
    return "";
  },
  identityFieldValues = function identityFieldValues(
    form: NoteFormState,
    name: TextFieldName,
  ): string {
    return form[name] ?? "";
  },
  NoteEditForm = function NoteEditForm(
    properties: NoteEditFormProperties,
  ): JSX.Element {
    const imagesGroupId = createDomId("note-images"),
      tagsFieldReference: { current?: TagsFieldHandle } = {},
      editor = useNoteForm({
        get initialPositionMode(): PositionMode {
          return properties.initialPositionMode ?? "end";
        },
        get initialPositionReferenceId(): number | undefined {
          return properties.initialPositionReferenceId;
        },
        get noteId(): number | string | undefined {
          return properties.noteId;
        },
        get onDirtyChange(): ((isDirty: boolean) => void) | undefined {
          return properties.onDirtyChange;
        },
        get onImagePreviewChange(): ((isOpen: boolean) => void) | undefined {
          return properties.onImagePreviewChange;
        },
        get onReady(): (() => void) | undefined {
          return properties.onReady;
        },
        get onSaveSuccess(): SaveSuccessHandler | undefined {
          return properties.onSaveSuccess;
        },
        get selectedCollectionId(): number | undefined {
          return properties.selectedCollectionId;
        },
      }),
      screenTitle = createMemo(() =>
        resolveScreenTitle(editor.isCreateMode, editor.form.denomination),
      ),
      wrapperClassName = (): string =>
        resolveWrapperClassName(properties.overlay ?? false),
      canNavigateNext = (): boolean =>
        canNavigateTo(properties.nextNoteId, editor.saving),
      canNavigatePrevious = (): boolean =>
        canNavigateTo(properties.previousNoteId, editor.saving),
      isShowCounter = (): boolean => properties.showCounter ?? true,
      updatePositionCounter = function updatePositionCounter(
        position: number | undefined,
      ): void {
        if (position !== undefined) {
          properties.onJumpToPosition?.(position);
        }
      },
      scrapedFrom = function scrapedFrom(fieldName: string): string {
        return editor.scrape.scrapedFieldSource(fieldName);
      },
      identityDescribedBy = function identityDescribedBy(
        name: TextFieldName,
      ): string | undefined {
        const source = scrapedFrom(name);
        if (source.length > 0) {
          return `${fieldInputId(name)}-source`;
        }
        return undefined;
      },
      notesDescribedBy = (): string | undefined => {
        if (scrapedFrom("notes").length > 0) {
          return `${fieldInputId("notes")}-source`;
        }
        return undefined;
      },
      hasTargetCollection = (): boolean => editor.placement.hasTargetCollection,
      isSaveDisabled = (): boolean => {
        return (
          editor.saving ||
          editor.placement.positionInvalid ||
          !hasTargetCollection()
        );
      },
      canScrape = (): boolean =>
        !editor.scrape.scraping && Boolean(editor.form.url.trim()),
      hasUndo = (): boolean =>
        Boolean(editor.scrape.scrapeSummary && editor.scrape.scrapeUndo),
      scrapeSummaryText = (): string => {
        return resolveScrapeSummaryText(
          editor.scrape.scrapeSummary,
          editor.scrape.scrapedCount,
          editor.scrape.scrapeProgress,
        );
      },
      scrapeAriaLabel = (): string => {
        if (editor.scrape.scraping) {
          return "Scraping grading page…";
        }
        return "Scrape grading page";
      },
      scrapeButtonLabel = (): string => {
        if (editor.scrape.scraping) {
          return "Scraping…";
        }
        return "Scrape page";
      },
      showCurrentPosition = (): boolean => {
        return (
          isShowCounter() ||
          (!editor.isCreateMode && Boolean(properties.onAddBefore))
        );
      },
      showKeepPosition = (): boolean =>
        !editor.isCreateMode && !editor.placement.movingToDifferentCollection,
      imagePreviewItem = () => editor.images.imagePreviewItem,
      imagePreviewItems = () => editor.images.imagePreviewItems,
      handleCopyDetails = function handleCopyDetails(): void {
        void editor.handleCopyNoteDetails();
      },
      handlePasteDetails = function handlePasteDetails(): void {
        void editor.handlePasteNoteDetails();
      },
      handleScrape = function handleScrape(): void {
        void editor.scrape.handleAutoPopulate(editor.form.url);
      },
      handleFormSubmit = function handleFormSubmit(
        event: LockedDOMSubmitEvent<LockedHTMLFormElement>,
      ): void {
        void editor.handleSubmit(event);
      };

    useNoteEditorShortcuts(() => {
      return {
        canNavigateNext: canNavigateNext(),
        canNavigatePrevious: canNavigatePrevious(),
        imagePreviewOpen: editor.images.imagePreviewKey !== undefined,
        isCreateMode: editor.isCreateMode,
        loading: editor.loading,
        onAddBefore: properties.onAddBefore,
        onDelete: properties.onDelete,
        onNavigateNext: properties.onNavigateNext,
        onNavigatePrevious: properties.onNavigatePrevious,
        onSaveRequest: (intent: SaveIntent): void => {
          editor.setSaveIntent(intent);
          editor.formElementRef.current?.requestSubmit();
        },
        positionInvalid: editor.placement.positionInvalid,
        saving: editor.saving,
        scrapeConflictOpen: editor.scrape.scrapeConflictOverlayOpen,
        shortcutsDisabled: properties.shortcutsDisabled ?? false,
      };
    });

    return (
      <Show
        when={!editor.loading}
        fallback={
          <section class="panel narrow-stack note-editor-screen">
            <p>
              {editor.isCreateMode ? "Preparing form..." : "Loading note..."}
            </p>
          </section>
        }
      >
        <section class={wrapperClassName()}>
          <Show when={editor.scrape.scrapeConflictOverlayOpen}>
            <ScrapeConflictOverlay scrape={editor.scrape} />
          </Show>
          <div class="panel">
            <div class="panel-heading note-editor-heading">
              <div class="panel-heading-copy">
                <div class="note-editor-title">
                  <Show when={editor.placement.captionCollection}>
                    <p class="eyebrow collection-eyebrow">
                      {editor.placement.captionCollection?.name}
                    </p>
                  </Show>
                  <h1>{screenTitle()}</h1>
                </div>
                <Show when={showCurrentPosition()}>
                  <div class="note-editor-position">
                    <Show when={isShowCounter()}>
                      <NoteCounter
                        addMode={editor.isCreateMode}
                        canGoNext={canNavigateNext()}
                        canGoPrevious={canNavigatePrevious()}
                        counterTitle={
                          editor.isCreateMode
                            ? "A new note will be inserted here"
                            : "Current note in table view"
                        }
                        jumpLabel="Current note position"
                        onJump={updatePositionCounter}
                        onNext={properties.onNavigateNext}
                        onPrevious={properties.onNavigatePrevious}
                        position={properties.currentNotePosition}
                        total={properties.totalNotesInView ?? 0}
                      />
                    </Show>
                    <Show
                      when={
                        !editor.isCreateMode &&
                        properties.onAddBefore !== undefined
                      }
                    >
                      <button
                        class="button"
                        data-shortcut="Ctrl+A"
                        disabled={editor.saving}
                        onClick={(): void => {
                          properties.onAddBefore?.();
                        }}
                        type="button"
                      >
                        Add before
                      </button>
                    </Show>
                  </div>
                </Show>
              </div>
              <div class="inline-actions">
                <button
                  aria-label="Paste note details"
                  class="icon-link"
                  onClick={handlePasteDetails}
                  title="Paste note details"
                  type="button"
                >
                  <svg
                    aria-hidden="true"
                    height="16"
                    viewBox="0 0 24 24"
                    width="16"
                  >
                    <path
                      d="M9 5h6"
                      fill="none"
                      stroke="currentColor"
                      stroke-linecap="round"
                      stroke-width="2"
                    />
                    <path
                      d="M9 3h6a2 2 0 012 2v1H7V5a2 2 0 012-2z"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2"
                    />
                    <path
                      d="M8 6H6a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V8a2 2 0 00-2-2h-2"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2"
                    />
                    <path
                      d="M12 10v6"
                      fill="none"
                      stroke="currentColor"
                      stroke-linecap="round"
                      stroke-width="2"
                    />
                    <path
                      d="M9.5 13.5L12 16l2.5-2.5"
                      fill="none"
                      stroke="currentColor"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                    />
                  </svg>
                </button>
                <button
                  aria-label="Copy note details"
                  class="icon-link"
                  onClick={handleCopyDetails}
                  title="Copy note details"
                  type="button"
                >
                  <svg
                    aria-hidden="true"
                    height="16"
                    viewBox="0 0 24 24"
                    width="16"
                  >
                    <rect
                      fill="none"
                      height="10"
                      rx="2"
                      stroke="currentColor"
                      stroke-width="2"
                      width="10"
                      x="9"
                      y="9"
                    />
                    <rect
                      fill="none"
                      height="10"
                      rx="2"
                      stroke="currentColor"
                      stroke-width="2"
                      width="10"
                      x="5"
                      y="5"
                    />
                  </svg>
                </button>
                <Show
                  when={properties.onCancel}
                  fallback={
                    <a
                      class="button"
                      href={editor.cancelHref}
                      title={properties.cancelLabel ?? "Cancel"}
                    >
                      {properties.cancelLabel ?? "Cancel"}
                    </a>
                  }
                >
                  <button
                    class="button"
                    data-shortcut="Esc"
                    onClick={(): void => {
                      properties.onCancel?.();
                    }}
                    type="button"
                  >
                    {properties.cancelLabel ?? "Cancel"}
                  </button>
                </Show>
                <button
                  class="button"
                  data-shortcut="Ctrl+Shift+S"
                  disabled={isSaveDisabled()}
                  form="edit-note-form"
                  onClick={(): void => {
                    editor.setSaveIntent("return");
                  }}
                  type="submit"
                >
                  {resolveCancelLabel(editor.isCreateMode)}
                </button>
                <button
                  class="button button-primary"
                  data-shortcut="Ctrl+S"
                  disabled={isSaveDisabled()}
                  form="edit-note-form"
                  onClick={(): void => {
                    editor.setSaveIntent("stay");
                  }}
                  type="submit"
                >
                  {resolveSaveLabel(editor.saving, editor.isCreateMode)}
                </button>
              </div>
            </div>
            <Show when={editor.error}>
              <p class="error-text" role="alert">
                {editor.error}
              </p>
            </Show>
            <p
              aria-atomic="true"
              aria-live="polite"
              class="note-editor-announcer"
            >
              {editor.saveAnnouncement}
            </p>
            <Show when={editor.scrape.scrapeToast}>
              <Toast tone="danger">{editor.scrape.scrapeToast}</Toast>
            </Show>
            <form
              aria-busy={ariaBoolean(editor.saving)}
              autocomplete="off"
              class="form-grid"
              id="edit-note-form"
              onSubmit={handleFormSubmit}
              ref={(element: LockedHTMLFormElement | null): void => {
                editor.formElementRef.current = element;
              }}
            >
              <For each={IDENTITY_FIELDS}>
                {(name) => {
                  const inputId = fieldInputId(name);
                  return (
                    <div class="field-block">
                      <FieldLabel
                        htmlFor={inputId}
                        label={NOTE_FIELD_LABELS[name]}
                        scrapedFrom={scrapedFrom(name)}
                        sourceId={`${inputId}-source`}
                      />
                      <input
                        aria-describedby={identityDescribedBy(name)}
                        autocomplete="off"
                        data-note-editor-context-field="true"
                        id={inputId}
                        name={name}
                        onInput={editor.handleFieldChange}
                        onContextMenu={handleNoteEditorTextContextMenu}
                        ref={(element: LockedHTMLInputElement | null): void => {
                          if (name === "denomination") {
                            editor.firstFieldRef.current = element;
                          }
                        }}
                        value={identityFieldValues(editor.form, name)}
                      />
                    </div>
                  );
                }}
              </For>
              <div class="field-block">
                <FieldLabel htmlFor={fieldInputId("url")} label="URL">
                  <div
                    class={[
                      "scrape-result",
                      {
                        "scrape-result--idle": scrapeSummaryText().length === 0,
                      },
                    ]}
                  >
                    <p
                      aria-atomic="true"
                      aria-live="polite"
                      class="scrape-result-message"
                    >
                      {scrapeSummaryText()}
                    </p>
                    <Show when={hasUndo()}>
                      <button
                        class="scrape-result-undo"
                        onClick={editor.scrape.handleUndoScrape}
                        title="Restore the fields this scrape changed"
                        type="button"
                      >
                        Undo
                      </button>
                    </Show>
                  </div>
                </FieldLabel>
                <div class="url-field-row">
                  <input
                    autocomplete="off"
                    data-note-editor-context-field="true"
                    id={fieldInputId("url")}
                    name="url"
                    onInput={editor.handleFieldChange}
                    onContextMenu={handleNoteEditorTextContextMenu}
                    value={editor.form.url}
                  />
                  <button
                    aria-busy={ariaBoolean(editor.scrape.scraping)}
                    aria-label={scrapeAriaLabel()}
                    class="button url-scrape-button"
                    disabled={!canScrape()}
                    onClick={handleScrape}
                    title="Scrape the grading page at this URL with Auto Populate — opens Chrome and the tab if needed"
                    type="button"
                  >
                    <Show
                      when={editor.scrape.scraping}
                      fallback={<span aria-hidden="true">✦</span>}
                    >
                      <span aria-hidden="true" class="scrape-spinner" />
                    </Show>
                    <span>{scrapeButtonLabel()}</span>
                  </button>
                </div>
              </div>
              <div class="field-block full-span">
                <FieldLabel
                  htmlFor={fieldInputId("notes")}
                  label="Notes"
                  scrapedFrom={scrapedFrom("notes")}
                  sourceId={`${fieldInputId("notes")}-source`}
                />
                <textarea
                  aria-describedby={notesDescribedBy()}
                  autocomplete="off"
                  class="note-textarea"
                  data-note-editor-context-field="true"
                  id={fieldInputId("notes")}
                  name="notes"
                  onInput={editor.handleFieldChange}
                  onContextMenu={handleNoteEditorTextContextMenu}
                  rows={4}
                  value={editor.form.notes}
                />
              </div>
              <div class="field-block full-span">
                <label class="field-checkbox" for={fieldInputId("owned")}>
                  <input
                    aria-describedby={`${fieldInputId("owned")}-hint`}
                    checked={editor.form.owned}
                    id={fieldInputId("owned")}
                    name="owned"
                    onChange={(event): void => {
                      editor.handleOwnedChange(event.currentTarget.checked);
                    }}
                    type="checkbox"
                  />
                  <span>I own this note</span>
                </label>
                <p
                  class="muted field-checkbox-hint"
                  id={`${fieldInputId("owned")}-hint`}
                >
                  Ownership applies to the note across the library.
                </p>
              </div>
              <NoteImageSlots
                images={editor.images}
                imagesGroupId={imagesGroupId}
              />
              <div class="field-block full-span">
                <TagsField
                  inputProps={{
                    "data-note-editor-context-field": "true",
                    onContextMenu: handleNoteEditorTextContextMenu,
                  }}
                  label="Tags"
                  onChange={editor.handleTagsChange}
                  onHandle={(handle): void => {
                    tagsFieldReference.current = handle;
                  }}
                  onSearch={editor.setTagCloudQuery}
                  value={editor.form.tags}
                  vocabulary={editor.suggestions}
                />
                <TagSuggestionCloud
                  onSelect={(tag): void => {
                    tagsFieldReference.current?.add(tag);
                  }}
                  query={editor.tagCloudQuery}
                  selected={editor.form.tags}
                  vocabulary={editor.suggestions}
                />
              </div>
              <CollectionPositionFields
                collections={editor.collections}
                currentCollectionId={properties.selectedCollectionId}
                emptyPositionMessage={resolveEmptyPositionMessage(
                  editor.placement.destinationCollectionId,
                  properties.selectedCollectionId,
                )}
                onCollectionChange={
                  editor.placement.handleDestinationCollectionChange
                }
                onPositionModeChange={editor.placement.handlePositionModeChange}
                onPositionReferenceChange={
                  editor.placement.setPositionReferenceId
                }
                onShowCollectionAfterChange={
                  editor.placement.setShowCollectionAfterSave
                }
                positionError={editor.placement.destinationNotesError}
                positionLoading={editor.placement.destinationNotesLoading}
                positionMode={editor.placement.positionMode}
                positionNotes={editor.placement.otherNotes}
                positionReferenceId={editor.placement.positionReferenceId}
                selectedCollectionId={editor.placement.destinationCollectionId}
                showAfterAction="saving"
                showCollectionAfter={editor.placement.showCollectionAfterSave}
                showKeepPosition={showKeepPosition()}
              />
            </form>
            <ScrapedDetailsPanel scrapeDetails={editor.scrape.scrapeDetails} />
            <Show
              when={!editor.isCreateMode && properties.onDelete !== undefined}
            >
              <div class="note-editor-danger-zone">
                <button
                  class="button button-danger-soft"
                  data-shortcut="Ctrl+D"
                  disabled={editor.saving}
                  onClick={(): void => {
                    properties.onDelete?.();
                  }}
                  type="button"
                >
                  Delete note
                </button>
              </div>
            </Show>
          </div>
          <Show when={imagePreviewItem()}>
            {(item) => {
              return (
                <ImagePopover
                  alt={item().alt}
                  availableSides={imagePreviewItems().map(
                    (entry) => entry.type,
                  )}
                  canGoNext={editor.images.canPageImagePreview}
                  canGoPrevious={editor.images.canPageImagePreview}
                  collectionName={
                    editor.placement.captionCollection?.name ?? ""
                  }
                  counterPosition={editor.images.imagePreviewIndex + 1}
                  counterTotal={imagePreviewItems().length}
                  noteKey={Number(properties.noteId) || 0}
                  noteLabel={editor.images.previewNoteLabel}
                  onClose={editor.images.closeImagePreview}
                  onJump={(position): void => {
                    editor.images.showImagePreview(position - 1);
                  }}
                  onNext={(): void => {
                    editor.images.moveImagePreview(1);
                  }}
                  onPreviewEnd={(): boolean | undefined =>
                    editor.images.showImagePreview(
                      imagePreviewItems().length - 1,
                    )
                  }
                  onPreviewStart={(): boolean | undefined =>
                    editor.images.showImagePreview(0)
                  }
                  onPrevious={(): void => {
                    editor.images.moveImagePreview(-1);
                  }}
                  onSelectSide={editor.images.selectImagePreviewSide}
                  side={item().type}
                  src={item().src}
                  thumb={item().thumb}
                />
              );
            }}
          </Show>
        </section>
      </Show>
    );
  };

export default NoteEditForm;
