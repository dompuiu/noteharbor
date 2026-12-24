import COLLECTION_DRAFT_DISCARDED from "./draft-messages";
import type DomainTypes from "../types/domain";
import type { NavigateFunction } from "react-router-dom";
import type { SidebarItem } from "./sidebar-model";
import type UiTypes from "../types/ui";
import routesModule from "./routes";

interface UseSidebarItemActionsOptions {
  readonly beginPendingCollection: () => void;
  readonly createShowcase: (name?: string) => Promise<DomainTypes.Showcase>;
  readonly discardPendingCollection: () => boolean;
  readonly navigate: NavigateFunction;
  readonly toastHost:
    | LockedReferenceObject<UiTypes.ToastHandle | null>
    | undefined;
}

interface SidebarItemActionsResult {
  readonly discardPendingFor: (nextPath: string) => void;
  readonly runNewAction: (actionKind: SidebarItem["actionKind"]) => void;
  readonly toast: (message: string, tone: "danger" | "info") => void;
}

interface SidebarItemActionContext extends UseSidebarItemActionsOptions {
  readonly draftCollectionPath: string;
}

const { CATALOG_ROUTES, NEW_COLLECTION_ID, SHOWCASE_ROUTES } = routesModule,
  showSidebarToast = function showSidebarToast(
    context: SidebarItemActionContext,
    message: string,
    tone: "danger" | "info",
  ): void {
    context.toastHost?.current?.show(message, tone);
  },
  openCreatedShowcase = function openCreatedShowcase(
    context: SidebarItemActionContext,
    created: DomainTypes.Showcase,
  ): void {
    const createdId = created.id as number | undefined;
    if (createdId !== undefined) {
      void context.navigate(SHOWCASE_ROUTES.showcase(createdId));
    }
  },
  // A showcase is a live document: create the row, then open its one
  // Editable view. There is no draft route to save.
  handleNewShowcase = async function handleNewShowcase(
    context: SidebarItemActionContext,
  ): Promise<void> {
    try {
      openCreatedShowcase(context, await context.createShowcase());
    } catch (error) {
      showSidebarToast(
        context,
        (Error.isError(error) && error.message) ||
          "Could not create the showcase.",
        "danger",
      );
    }
  },
  // Deferred creation, mirroring showcases: stage a draft row and open its
  // Edit canvas. Nothing POSTs until Save; Cancel or leaving the route
  // Discards the draft.
  handleNewCollection = function handleNewCollection(
    context: SidebarItemActionContext,
  ): void {
    context.beginPendingCollection();
    void context.navigate(context.draftCollectionPath, {
      state: { justCreated: true },
    });
  },
  runNewActionFor = function runNewActionFor(
    context: SidebarItemActionContext,
    actionKind: SidebarItem["actionKind"],
  ): void {
    if (actionKind === "new-collection") {
      handleNewCollection(context);
      return;
    }
    void handleNewShowcase(context);
  },
  // Leaving a collection draft route drops its staged row. Showcases have no
  // Draft route any more: a new one is a real server row from the start.
  discardPendingForPath = function discardPendingForPath(
    context: SidebarItemActionContext,
    nextPath: string,
  ): void {
    if (
      nextPath !== context.draftCollectionPath &&
      context.discardPendingCollection()
    ) {
      showSidebarToast(context, COLLECTION_DRAFT_DISCARDED, "info");
    }
  },
  useSidebarItemActions = function useSidebarItemActions(
    options: UseSidebarItemActionsOptions,
  ): SidebarItemActionsResult {
    const context: SidebarItemActionContext = {
      ...options,
      draftCollectionPath: CATALOG_ROUTES.collectionEdit(NEW_COLLECTION_ID),
    };
    return {
      discardPendingFor: discardPendingForPath.bind(undefined, context),
      runNewAction: runNewActionFor.bind(undefined, context),
      toast: showSidebarToast.bind(undefined, context),
    };
  };

export default useSidebarItemActions;
