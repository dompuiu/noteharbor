"use no memo";

import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import Sidebar from "./sidebar";
import type UiTypes from "../types/ui";
import collectionsModule from "../lib/collections";
import isEmptyLibrary from "../lib/library-state";
import lastVisitedRouteModule from "../lib/last-visited-route";
import resolveShellContent from "./app-routes";
import showcasesModule from "../lib/showcases";
import toastModule from "./toast";
import useShellConnection from "../lib/use-shell-connection";

interface AppMainProperties {
  readonly children: LockedReactNode;
  readonly pageFocusRef: LockedReferenceObject<LockedHTMLSpanElement | null>;
}

interface ShellConnectionSnapshot {
  readonly checkingConnection: boolean;
  readonly collections: readonly DomainTypes.Collection[];
  readonly collectionsError: string;
  readonly disconnectedReason: ApiTypes.ConnectionReason | undefined;
  readonly handleRetry: () => Promise<void>;
  readonly loadingCollections: boolean;
  readonly loadingShowcases: boolean;
  readonly showcases: readonly DomainTypes.Showcase[];
  readonly showcasesError: string;
}

interface ShellProperties {
  readonly preferencesReady?: UiTypes.PreferencesReady;
}

type ShellOptions = Parameters<typeof resolveShellContent>[0];

const { CollectionsProvider } = collectionsModule,
  { ShowcasesProvider } = showcasesModule,
  { LastVisitedRouteSync } = lastVisitedRouteModule,
  { ToastProvider } = toastModule,
  firstShellCollection = function firstShellCollection(
    collections: readonly DomainTypes.Collection[],
  ): DomainTypes.Collection | undefined {
    return collections.at(0);
  },
  isShellLibraryEmpty = function isShellLibraryEmpty(
    shell: ShellConnectionSnapshot,
  ): boolean {
    return isEmptyLibrary({
      collections: shell.collections,
      collectionsError: shell.collectionsError,
      loadingCollections: shell.loadingCollections,
    });
  },
  buildShellContentOptions = function buildShellContentOptions(
    shell: ShellConnectionSnapshot,
    preferencesReady?: UiTypes.PreferencesReady,
  ): ShellOptions {
    return {
      checkingConnection: shell.checkingConnection,
      collections: shell.collections,
      collectionsError: shell.collectionsError,
      disconnectedReason: shell.disconnectedReason,
      handleRetry: shell.handleRetry,
      loadingCollections: shell.loadingCollections,
      loadingShowcases: shell.loadingShowcases,
      noteEditorCollection: firstShellCollection(shell.collections),
      preferencesReady,
      showEmptyLibrary: isShellLibraryEmpty(shell),
      showcases: shell.showcases,
      showcasesError: shell.showcasesError,
    };
  },
  AppMain = function AppMain({
    children,
    pageFocusRef,
  }: AppMainProperties): JSX.Element {
    return (
      <div className="app-main">
        <main>
          <span
            aria-hidden="true"
            className="page-focus-anchor"
            ref={(element: LockedHTMLElement | null): void => {
              Reflect.set(pageFocusRef, "current", element);
            }}
            tabIndex={-1}
          />
          {children}
        </main>
      </div>
    );
  },
  ShellContent = function ShellContent({
    preferencesReady,
  }: ShellProperties = {}): JSX.Element {
    const shell = useShellConnection(),
      options = buildShellContentOptions(shell, preferencesReady),
      content = resolveShellContent(options);

    return (
      <ToastProvider>
        <div className="app-shell">
          <LastVisitedRouteSync />
          <Sidebar pageFocusRef={shell.pageFocusRef} />
          <AppMain pageFocusRef={shell.pageFocusRef}>{content}</AppMain>
        </div>
      </ToastProvider>
    );
  },
  Shell = function Shell({
    preferencesReady,
  }: ShellProperties = {}): JSX.Element {
    return (
      <CollectionsProvider>
        <ShowcasesProvider>
          <ShellContent preferencesReady={preferencesReady} />
        </ShowcasesProvider>
      </CollectionsProvider>
    );
  },
  appShellModule = {
    Shell,
    ShellContent,
  };

export default appShellModule;
