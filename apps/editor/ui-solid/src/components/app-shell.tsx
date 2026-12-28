import { Loading, Show } from "solid-js";
import reactiveModule, { type PageFocusController } from "../lib/reactive";
import ConnectionError from "./connection-error";
import type { JSX } from "@solidjs/web";
import RouteFallback from "./route-fallback";
import Sidebar from "./sidebar";
import collectionsModule from "../lib/collections";
import lastVisitedRouteModule from "../lib/last-visited-route";
import showcasesModule from "../lib/showcases";
import toastModule from "./toast";
import useShellConnection from "../lib/use-shell-connection";

interface ShellProperties {
  readonly children?: ReadonlyContent;
}

interface AppMainProperties {
  readonly children?: ReadonlyContent;
  readonly pageFocus: Readonly<PageFocusController>;
}

const { CollectionsProvider } = collectionsModule,
  { ShowcasesProvider } = showcasesModule,
  { LastVisitedRouteSync } = lastVisitedRouteModule,
  { ToastProvider } = toastModule,
  AppMain = function AppMain(
    properties: Readonly<AppMainProperties>,
  ): JSX.Element {
    return (
      <div class="app-main">
        <main>
          <span
            aria-hidden="true"
            class="page-focus-anchor"
            ref={(element: LockedHTMLElement | null) => {
              properties.pageFocus.setAnchor(element);
            }}
            tabindex={-1}
          />
          {properties.children}
        </main>
      </div>
    );
  },
  // eslint-disable-next-line max-lines-per-function -- composes the shell chrome, connection state, and route outlet.
  ShellContent = function ShellContent(
    properties: Readonly<ShellProperties> = {},
  ): JSX.Element {
    const pageFocus = reactiveModule.createPageFocusController(),
      shell = useShellConnection();
    return (
      <ToastProvider>
        <div class="app-shell">
          <LastVisitedRouteSync />
          <Sidebar pageFocus={pageFocus} />
          <AppMain pageFocus={pageFocus}>
            <Show
              keyed
              fallback={
                <Loading fallback={<RouteFallback />}>
                  {properties.children}
                </Loading>
              }
              when={shell.disconnectedReason()}
            >
              {(disconnected) => {
                const errorCard = (
                  <ConnectionError
                    checking={shell.checkingConnection()}
                    onRetry={() => {
                      void shell.handleRetry();
                    }}
                    reason={disconnected}
                  />
                );
                return errorCard;
              }}
            </Show>
          </AppMain>
        </div>
      </ToastProvider>
    );
  },
  Shell = function Shell(
    properties: Readonly<ShellProperties> = {},
  ): JSX.Element {
    return (
      <CollectionsProvider>
        <ShowcasesProvider>
          <ShellContent>{properties.children}</ShellContent>
        </ShowcasesProvider>
      </CollectionsProvider>
    );
  },
  appShellModule = {
    Shell,
    ShellContent,
  };

export default appShellModule;
