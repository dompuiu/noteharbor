import COLLECTION_DRAFT_DISCARDED from "./draft-messages";
import type DomainTypes from "../types/domain";
import type { NavigateFunction } from "react-router-dom";
import type { SidebarItem } from "./sidebar-model";
import type UiTypes from "../types/ui";
import routesModule from "./routes";

const { CATALOG_ROUTES, NEW_COLLECTION_ID, SHOWCASE_ROUTES } = routesModule,
  // The rail's creation actions and their one toast channel. Showcases create
  // A real server row and open it; collections stage a draft and open its edit
  // Canvas until Save, Cancel, or leaving the route discards it.
  useSidebarItemActions = function useSidebarItemActions({
    beginPendingCollection,
    createShowcase,
    discardPendingCollection,
    navigate,
    toastHost,
  }: {
    readonly beginPendingCollection: () => void;
    readonly createShowcase: (name?: string) => Promise<DomainTypes.Showcase>;
    readonly discardPendingCollection: () => boolean;
    readonly navigate: NavigateFunction;
    readonly toastHost:
      | LockedReferenceObject<UiTypes.ToastHandle | null>
      | undefined;
  }): {
    discardPendingFor: (nextPath: string) => void;
    runNewAction: (actionKind: SidebarItem["actionKind"]) => void;
    toast: (message: string, tone: "danger" | "info") => void;
  } {
    const draftCollectionPath =
        CATALOG_ROUTES.collectionEdit(NEW_COLLECTION_ID),
      toast = function toast(message: string, tone: "danger" | "info"): void {
        toastHost?.current?.show(message, tone);
      },
      openCreatedShowcase = function openCreatedShowcase(
        created: Awaited<ReturnType<typeof createShowcase>>,
      ): void {
        const createdId = created.id as number | undefined;

        if (createdId !== undefined) {
          void navigate(SHOWCASE_ROUTES.showcase(createdId));
        }
      },
      handleNewShowcase = async function handleNewShowcase(): Promise<void> {
        // A showcase is a live document: create the row, then open its one
        // Editable view. There is no draft route to save.
        try {
          openCreatedShowcase(await createShowcase());
        } catch (error) {
          toast(
            (Error.isError(error) && error.message) ||
              "Could not create the showcase.",
            "danger",
          );
        }
      },
      handleNewCollection = function handleNewCollection(): void {
        // Deferred creation, mirroring showcases: stage a draft row and open its
        // Edit canvas. Nothing POSTs until Save; Cancel or leaving the route
        // Discards the draft.
        beginPendingCollection();
        void navigate(draftCollectionPath, { state: { justCreated: true } });
      },
      runNewAction = function runNewAction(
        actionKind: SidebarItem["actionKind"],
      ): void {
        if (actionKind === "new-collection") {
          handleNewCollection();
          return;
        }

        void handleNewShowcase();
      },
      // Leaving a collection draft route drops its staged row. Showcases have no
      // Draft route any more: a new one is a real server row from the start.
      discardPendingFor = function discardPendingFor(nextPath: string): void {
        if (nextPath !== draftCollectionPath && discardPendingCollection()) {
          toast(COLLECTION_DRAFT_DISCARDED, "info");
        }
      };

    return { discardPendingFor, runNewAction, toast };
  };

export default useSidebarItemActions;
