"use no memo";

import noteScrapeModule, {
  type ScrapeProgress,
  type ScrapeSummary,
} from "../lib/note-scrape";
import type { JSX } from "react";

interface NoteEditorDangerZoneProperties {
  readonly onDelete: (() => void) | undefined;
  readonly saving: boolean;
}

const { formatScrapeSummary } = noteScrapeModule,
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
  canResolveScrapeUrl = function canResolveScrapeUrl(
    isScraping: boolean,
    url: string,
  ): boolean {
    return !isScraping && Boolean(url.trim());
  },
  // Create mode titles the screen with the mode's own wording; edit mode
  // Titles it with the note's denomination, falling back the same way the
  // Slideshow does when the note has none.
  resolveScreenTitle = function resolveScreenTitle(
    isCreateMode: boolean,
    denomination: string,
  ): string {
    if (isCreateMode) {
      return "Add note";
    }
    return denomination.trim() || "Untitled note";
  },
  resolveScrapeSummaryText = function resolveScrapeSummaryText(
    scrapeSummary: ScrapeSummary | undefined,
    scrapedCount: number,
    scrapeProgress: ScrapeProgress,
  ): string {
    if (scrapeSummary) {
      return formatScrapeSummary({
        ...scrapeSummary,
        count: scrapedCount,
        source: scrapeProgress.source,
      });
    }
    return "";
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
  loadingScreen = function loadingScreen(isCreateMode: boolean): JSX.Element {
    let content = "Loading note...";
    if (isCreateMode) {
      content = "Preparing form...";
    }
    return (
      <section className="panel narrow-stack note-editor-screen">
        <p>{content}</p>
      </section>
    );
  },
  NoteEditorDangerZone = function NoteEditorDangerZone(
    properties: NoteEditorDangerZoneProperties,
  ): JSX.Element {
    return (
      <div className="note-editor-danger-zone">
        <button
          className="button button-danger-soft"
          data-shortcut="Ctrl+D"
          disabled={properties.saving}
          onClick={properties.onDelete}
          type="button"
        >
          Delete note
        </button>
      </div>
    );
  },
  noteEditFormHelpersModule = {
    NoteEditorDangerZone,
    canNavigateTo,
    canResolveScrapeUrl,
    loadingScreen,
    resolveEmptyPositionMessage,
    resolveScrapeSummaryText,
    resolveScreenTitle,
    resolveWrapperClassName,
  };

export default noteEditFormHelpersModule;
