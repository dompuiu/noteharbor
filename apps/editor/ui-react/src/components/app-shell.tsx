import type DomainTypes from "../types/domain";
import type { JSX } from "react";
import Sidebar from "./sidebar";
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

const { CollectionsProvider } = collectionsModule,
  { ShowcasesProvider } = showcasesModule,
  { LastVisitedRouteSync } = lastVisitedRouteModule,
  { ToastProvider } = toastModule,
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
  ShellContent = function ShellContent(): JSX.Element {
    const {
        checkingConnection,
        collections,
        collectionsError,
        disconnectedReason,
        handleRetry,
        loadingCollections,
        loadingShowcases,
        pageFocusRef,
        showcases,
        showcasesError,
      } = useShellConnection(),
      showEmptyLibrary = isEmptyLibrary({
        collections,
        collectionsError,
        loadingCollections,
      }),
      // The standalone note editor URL names no collection, so scope it to the
      // First collection in sidebar order — the same destination the home
      // Resolves to.
      noteEditorCollection =
        (collections[0] as DomainTypes.Collection | undefined) ?? undefined,
      content = resolveShellContent({
        checkingConnection,
        collections,
        collectionsError,
        disconnectedReason,
        handleRetry,
        loadingCollections,
        loadingShowcases,
        noteEditorCollection,
        showEmptyLibrary,
        showcases,
        showcasesError,
      });

    return (
      <ToastProvider>
        <div className="app-shell">
          <LastVisitedRouteSync />
          <Sidebar pageFocusRef={pageFocusRef} />
          <AppMain pageFocusRef={pageFocusRef}>{content}</AppMain>
        </div>
      </ToastProvider>
    );
  },
  Shell = function Shell(): JSX.Element {
    return (
      <CollectionsProvider>
        <ShowcasesProvider>
          <ShellContent />
        </ShowcasesProvider>
      </CollectionsProvider>
    );
  },
  appShellModule = {
    Shell,
    ShellContent,
  };

export default appShellModule;
