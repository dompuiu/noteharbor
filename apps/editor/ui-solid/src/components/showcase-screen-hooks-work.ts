/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- The showcase-screen-hooks-work module keeps the ported React structure and co-located handlers. */
import type DomainTypes from "../types/domain";
import type ShowcaseScreenModelTypes from "./showcase-screen-model-types";
import routesModule from "../lib/routes";
import showcaseScreenModule from "../lib/showcase-screen";
import useShowcaseActions from "../lib/showcase-actions-model";
import useShowcaseDnd from "../lib/use-showcase-dnd";
import useShowcaseNoteEditor from "../lib/showcase-note-editor-model";
import useShowcasePreview from "../lib/use-showcase-preview";
import useShowcaseScreenBase from "./showcase-screen-hooks-base";
import useShowcaseShortcuts from "../lib/use-showcase-shortcuts";

type ScreenBase = ShowcaseScreenModelTypes["ScreenBase"];
type ScreenName = ShowcaseScreenModelTypes["ScreenName"];
type ScreenActions = ShowcaseScreenModelTypes["ScreenActions"];
type ScreenPreview = ShowcaseScreenModelTypes["ScreenPreview"];
type ScreenNoteEditor = ShowcaseScreenModelTypes["ScreenNoteEditor"];
type ScreenDnd = ShowcaseScreenModelTypes["ScreenDnd"];
type ShowcaseScreenModel = ShowcaseScreenModelTypes["ShowcaseScreenModel"];
const {
    DEFAULT_DESTINATION: DEFAULT_DESTINATIONSolid,
    SHOWCASE_ROUTES: SHOWCASE_ROUTESSolid,
  } = routesModule,
  { errorText: errorTextSolid } = showcaseScreenModule,
  useShowcaseActionsStateSolid = function useShowcaseActionsStateSolid(
    baseSolid: ScreenBase,
  ): ScreenActions {
    return useShowcaseActions({
      get cardFilter() {
        return baseSolid.layout.cardFilter;
      },
      get confirm() {
        return baseSolid.libraries.confirm;
      },
      get dialogs() {
        return baseSolid.dialogs;
      },
      get displayNode() {
        return baseSolid.view.displayNode;
      },
      get loading() {
        return baseSolid.tree.loading;
      },
      get refreshShowcases() {
        return baseSolid.libraries.refreshShowcases;
      },
      get sectionRef() {
        return baseSolid.layout.sectionReference;
      },
      get showcaseId() {
        return baseSolid.identity.showcaseId;
      },
      get showcases() {
        return baseSolid.libraries.showcases;
      },
      get toastHost() {
        return baseSolid.libraries.toastHost;
      },
      get tree() {
        return baseSolid.tree;
      },
      get urlDrillIds() {
        return baseSolid.view.urlDrillIds;
      },
    });
  },
  useShowcasePreviewStateSolid = function useShowcasePreviewStateSolid(
    baseSolid: ScreenBase,
  ): ScreenPreview {
    return useShowcasePreview({
      get loading() {
        return baseSolid.tree.loading;
      },
      get nodes() {
        return baseSolid.tree.nodes;
      },
      get sectionRef() {
        return baseSolid.layout.sectionReference;
      },
      get siblingTrayNodeId() {
        return baseSolid.dialogs.siblingTrayNodeId;
      },
    });
  },
  useShowcaseNoteEditorStateSolid = function useShowcaseNoteEditorStateSolid(
    baseSolid: ScreenBase,
  ): ScreenNoteEditor {
    return useShowcaseNoteEditor({
      get confirm() {
        return baseSolid.libraries.confirm;
      },
      get confirmOpen() {
        return baseSolid.libraries.confirmOpen;
      },
      get loadError() {
        return baseSolid.tree.loadError;
      },
      get loading() {
        return baseSolid.tree.loading;
      },
      get nodes() {
        return baseSolid.tree.nodes;
      },
      get onTreeLoaded() {
        return baseSolid.tree.setNodes;
      },
      get refreshShowcases() {
        return baseSolid.libraries.refreshShowcases;
      },
      get reportActionError() {
        return baseSolid.tree.reportActionError;
      },
      get sectionRef() {
        return baseSolid.layout.sectionReference;
      },
      get showcaseId() {
        return baseSolid.identity.showcaseId;
      },
      get toastHost() {
        return baseSolid.libraries.toastHost;
      },
    });
  },
  isShortcutsEnabledForSolid = function isShortcutsEnabledForSolid(
    baseSolid: ScreenBase,
    previewSolid: ScreenPreview,
    noteEditorSolid: ScreenNoteEditor,
  ): boolean {
    return (
      !baseSolid.layout.showShortcutsHelp &&
      baseSolid.dialogs.addTarget === undefined &&
      baseSolid.dialogs.replaceNodeId === undefined &&
      baseSolid.dialogs.nameDialog === undefined &&
      baseSolid.dialogs.editShellId === undefined &&
      noteEditorSolid.editingNote === undefined &&
      baseSolid.dialogs.siblingTrayNodeId === undefined &&
      !baseSolid.libraries.confirmOpen &&
      previewSolid.presentIndex === undefined &&
      !previewSolid.previewOpen
    );
  },
  createShortcutsAddAfterHandlerSolid =
    function createShortcutsAddAfterHandlerSolid(
      baseSolid: ScreenBase,
    ): (
      parentSolid: DomainTypes.ShowcaseNode | undefined,
      nodeSolid: DomainTypes.ShowcaseNode,
    ) => void {
      return (parentSolid, nodeSolid): void => {
        baseSolid.dialogs.openAdd(parentSolid, nodeSolid.id, "notes");
      };
    },
  createShortcutsHelpHandlerSolid = function createShortcutsHelpHandlerSolid(
    baseSolid: ScreenBase,
  ): () => void {
    return (): void => {
      baseSolid.layout.setShowShortcutsHelp(true);
    };
  },
  useShowcaseShortcutsStateSolid = function useShowcaseShortcutsStateSolid(
    baseSolid: ScreenBase,
    previewSolid: ScreenPreview,
    noteEditorSolid: ScreenNoteEditor,
  ): ReturnType<typeof useShowcaseShortcuts> {
    return useShowcaseShortcuts({
      get drillDepth() {
        return baseSolid.view.urlDrillIds.length;
      },
      get enabled() {
        return isShortcutsEnabledForSolid(
          baseSolid,
          previewSolid,
          noteEditorSolid,
        );
      },
      get nodesRef() {
        return baseSolid.tree.nodesRef;
      },
      get onAddAfter() {
        return createShortcutsAddAfterHandlerSolid(baseSolid);
      },
      get onNavigateUp() {
        return baseSolid.view.navigateTo;
      },
      get onShowHelp() {
        return createShortcutsHelpHandlerSolid(baseSolid);
      },
      get sectionRef() {
        return baseSolid.layout.sectionReference;
      },
    });
  },
  useShowcaseDndStateSolid = function useShowcaseDndStateSolid(
    baseSolid: ScreenBase,
    actionsSolid: ScreenActions,
  ): ScreenDnd {
    return useShowcaseDnd({
      get nodesRef() {
        return baseSolid.tree.nodesRef;
      },
      get onMoveNode() {
        return actionsSolid.handleMoveNode;
      },
    });
  },
  createOpenNextHandlerSolid = function createOpenNextHandlerSolid(
    navigateSolid: ScreenBase["identity"]["navigate"],
  ): (nextShowcaseIdSolid: number | undefined) => void {
    return (nextShowcaseIdSolid): void => {
      if (nextShowcaseIdSolid === undefined) {
        navigateSolid(DEFAULT_DESTINATIONSolid);
      } else {
        navigateSolid(SHOWCASE_ROUTESSolid.showcase(nextShowcaseIdSolid));
      }
    };
  },
  deleteShowcaseAndNavigateSolid =
    async function deleteShowcaseAndNavigateSolid(
      baseSolid: ScreenBase,
      nameSolid: ScreenName,
      openNextSolid: (nextShowcaseIdSolid: number | undefined) => void,
    ): Promise<void> {
      const { showcase: showcaseSolid } = baseSolid.identity;
      if (!showcaseSolid) {
        return;
      }
      try {
        const { nextShowcaseId: nextShowcaseIdSolid } =
          await baseSolid.libraries.deleteShowcase(showcaseSolid.id);
        openNextSolid(nextShowcaseIdSolid);
      } catch (error) {
        nameSolid.setNameError(
          errorTextSolid(error, "Could not delete the showcase."),
        );
        baseSolid.deleteState.setDeleting(false);
      }
    },
  isShowcaseDeleteConfirmedSolid =
    async function isShowcaseDeleteConfirmedSolid(
      baseSolid: ScreenBase,
      showcaseSolid: DomainTypes.Showcase,
    ): Promise<boolean> {
      const confirmedSolid = await baseSolid.libraries.confirm({
        body: "This removes the showcase and everything in it. The notes stay in their collections.",
        confirmLabel: "Delete",
        title: `Delete "${showcaseSolid.name}"?`,
      });
      return confirmedSolid;
    },
  createShowcaseDeleteHandlerSolid = function createShowcaseDeleteHandlerSolid(
    baseSolid: ScreenBase,
    nameSolid: ScreenName,
  ): () => Promise<void> {
    const openNextSolid = createOpenNextHandlerSolid(
      baseSolid.identity.navigate,
    );
    return async function handleDeleteSolid(): Promise<void> {
      const { showcase: showcaseSolid } = baseSolid.identity;
      if (!showcaseSolid || baseSolid.deleteState.deleting) {
        return;
      }
      {
        const confirmedSolid = await isShowcaseDeleteConfirmedSolid(
          baseSolid,
          showcaseSolid,
        );
        if (!confirmedSolid) {
          return;
        }
      }
      baseSolid.deleteState.setDeleting(true);
      await deleteShowcaseAndNavigateSolid(baseSolid, nameSolid, openNextSolid);
    };
  },
  useShowcaseScreenModelSolid =
    function useShowcaseScreenModelSolid(): ShowcaseScreenModel {
      const baseSolid = useShowcaseScreenBase(),
        actionsSolid = useShowcaseActionsStateSolid(baseSolid),
        previewSolid = useShowcasePreviewStateSolid(baseSolid),
        noteEditorSolid = useShowcaseNoteEditorStateSolid(baseSolid),
        { focusCardAt: focusCardAtSolid } = useShowcaseShortcutsStateSolid(
          baseSolid,
          previewSolid,
          noteEditorSolid,
        ),
        dndSolid = useShowcaseDndStateSolid(baseSolid, actionsSolid),
        handleDeleteSolid = createShowcaseDeleteHandlerSolid(
          baseSolid,
          baseSolid.name,
        );
      return {
        actions: actionsSolid,
        base: baseSolid,
        dnd: dndSolid,
        focusCardAt: focusCardAtSolid,
        handleDelete: handleDeleteSolid,
        noteEditor: noteEditorSolid,
        preview: previewSolid,
      };
    };

export default useShowcaseScreenModelSolid;
