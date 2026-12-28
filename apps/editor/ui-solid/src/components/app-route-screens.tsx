import type AllNotesScreenDefault from "./all-notes-screen";
import type CollectionScreenDefault from "./collection-screen";
import type ImportScreenDefault from "./import-screen";
import type NoteEditFormDefault from "./note-edit-form";
import type ShowcaseScreenDefault from "./showcase-screen";
import { lazy } from "solid-js";

const loadAllNotesScreen = async function loadAllNotesScreen(): Promise<{
    default: typeof AllNotesScreenDefault;
  }> {
    const module = await import("./all-notes-screen");
    return module;
  },
  loadCollectionScreen = async function loadCollectionScreen(): Promise<{
    default: typeof CollectionScreenDefault;
  }> {
    const module = await import("./collection-screen");
    return module;
  },
  loadImportScreen = async function loadImportScreen(): Promise<{
    default: typeof ImportScreenDefault;
  }> {
    const module = await import("./import-screen");
    return module;
  },
  loadNoteEditForm = async function loadNoteEditForm(): Promise<{
    default: typeof NoteEditFormDefault;
  }> {
    const module = await import("./note-edit-form");
    return module;
  },
  loadShowcaseScreen = async function loadShowcaseScreen(): Promise<{
    default: typeof ShowcaseScreenDefault;
  }> {
    const module = await import("./showcase-screen");
    return module;
  },
  routeScreenLoaders = [
    loadAllNotesScreen,
    loadCollectionScreen,
    loadImportScreen,
    loadNoteEditForm,
    loadShowcaseScreen,
  ],
  AllNotesScreen = lazy(loadAllNotesScreen),
  CollectionScreen = lazy(loadCollectionScreen),
  ImportScreen = lazy(loadImportScreen),
  NoteEditForm = lazy(loadNoteEditForm),
  ShowcaseScreen = lazy(loadShowcaseScreen),
  preloadRouteScreens = async function preloadRouteScreens(): Promise<void> {
    await Promise.all(
      routeScreenLoaders.map(async (loadRouteScreen) => {
        await loadRouteScreen();
      }),
    );
  },
  loadRouteScreens = function loadRouteScreens(): void {
    void preloadRouteScreens().catch(() => false);
  },
  scheduleRoutePrefetch = function scheduleRoutePrefetch(): void {
    const loadCallback = loadRouteScreens;
    if (typeof requestIdleCallback === "function") {
      requestIdleCallback(loadCallback, { timeout: 1000 });
      return;
    }
    setTimeout(loadCallback, 0);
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
