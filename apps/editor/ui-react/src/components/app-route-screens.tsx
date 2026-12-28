import type AllNotesScreenDefault from "./all-notes-screen";
import type CollectionScreenDefault from "./collection-screen";
import type ImportScreenDefault from "./import-screen";
import type NoteEditFormDefault from "./note-edit-form";
import type ShowcaseScreenDefault from "./showcase-screen";
import { lazy } from "react";

const loadAllNotesScreen = async function loadAllNotesScreen(): Promise<{
    default: typeof AllNotesScreenDefault;
  }> {
    return import("./all-notes-screen");
  },
  loadCollectionScreen = async function loadCollectionScreen(): Promise<{
    default: typeof CollectionScreenDefault;
  }> {
    return import("./collection-screen");
  },
  loadImportScreen = async function loadImportScreen(): Promise<{
    default: typeof ImportScreenDefault;
  }> {
    return import("./import-screen");
  },
  loadNoteEditForm = async function loadNoteEditForm(): Promise<{
    default: typeof NoteEditFormDefault;
  }> {
    return import("./note-edit-form");
  },
  loadShowcaseScreen = async function loadShowcaseScreen(): Promise<{
    default: typeof ShowcaseScreenDefault;
  }> {
    return import("./showcase-screen");
  },
  AllNotesScreen = lazy(loadAllNotesScreen),
  CollectionScreen = lazy(loadCollectionScreen),
  ImportScreen = lazy(loadImportScreen),
  NoteEditForm = lazy(loadNoteEditForm),
  ShowcaseScreen = lazy(loadShowcaseScreen),
  preloadRouteScreens = async function preloadRouteScreens(): Promise<void> {
    await Promise.all([
      loadAllNotesScreen(),
      loadCollectionScreen(),
      loadImportScreen(),
      loadNoteEditForm(),
      loadShowcaseScreen(),
    ]);
  },
  loadRouteScreens = function loadRouteScreens(): void {
    void preloadRouteScreens().catch(() => false);
  },
  // Warm the route chunks once the shell has painted. A callback after idle
  // Keeps the startup parse work off the first frame, and the timeout makes
  // The prefetch still happen on a busy page.
  scheduleRoutePrefetch = function scheduleRoutePrefetch(): void {
    if (typeof requestIdleCallback === "function") {
      requestIdleCallback(loadRouteScreens, { timeout: 1000 });
      return;
    }
    setTimeout(loadRouteScreens, 0);
  },
  routeScreensModule = {
    AllNotesScreen,
    CollectionScreen,
    ImportScreen,
    NoteEditForm,
    ShowcaseScreen,
    preloadRouteScreens,
    scheduleRoutePrefetch,
  };

export default routeScreensModule;
