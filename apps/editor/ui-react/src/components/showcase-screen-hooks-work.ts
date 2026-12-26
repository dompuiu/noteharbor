"use no memo";

import type DomainTypes from "../types/domain";
import type ShowcaseScreenModelTypes from "./showcase-screen-model-types";
import routesModule from "../lib/routes";
import showcaseScreenModule from "../lib/showcase-screen";
import useShowcaseActions from "../lib/use-showcase-actions";
import useShowcaseDnd from "../lib/use-showcase-dnd";
import useShowcaseNoteEditor from "../lib/use-showcase-note-editor";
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
const { DEFAULT_DESTINATION, SHOWCASE_ROUTES } = routesModule,
  { errorText } = showcaseScreenModule,
  useShowcaseActionsState = function useShowcaseActionsState(
    base: ScreenBase,
  ): ScreenActions {
    return useShowcaseActions({
      cardFilter: base.layout.cardFilter,
      confirm: base.libraries.confirm,
      dialogs: base.dialogs,
      displayNode: base.view.displayNode,
      loading: base.tree.loading,
      refreshShowcases: base.libraries.refreshShowcases,
      sectionRef: base.layout.sectionReference,
      showcaseId: base.identity.showcaseId,
      showcases: base.libraries.showcases,
      toastHost: base.libraries.toastHost,
      tree: base.tree,
      urlDrillIds: base.view.urlDrillIds,
    });
  },
  useShowcasePreviewState = function useShowcasePreviewState(
    base: LockNode<ScreenBase>,
  ): ScreenPreview {
    return useShowcasePreview({
      loading: base.tree.loading,
      nodes: base.tree.nodes,
      sectionRef: base.layout.sectionReference,
      siblingTrayNodeId: base.dialogs.siblingTrayNodeId,
    });
  },
  useShowcaseNoteEditorState = function useShowcaseNoteEditorState(
    base: LockNode<ScreenBase>,
  ): ScreenNoteEditor {
    return useShowcaseNoteEditor({
      confirm: base.libraries.confirm,
      confirmOpen: base.libraries.confirmOpen,
      loadError: base.tree.loadError,
      loading: base.tree.loading,
      nodes: base.tree.nodes,
      onTreeLoaded: base.tree.setNodes,
      refreshShowcases: base.libraries.refreshShowcases,
      reportActionError: base.tree.reportActionError,
      sectionRef: base.layout.sectionReference,
      showcaseId: base.identity.showcaseId,
      toastHost: base.libraries.toastHost,
    });
  },
  isShortcutsEnabledFor = function isShortcutsEnabledFor(
    base: LockNode<ScreenBase>,
    preview: ScreenPreview,
    noteEditor: ScreenNoteEditor,
  ): boolean {
    return (
      !base.layout.showShortcutsHelp &&
      base.dialogs.addTarget === undefined &&
      base.dialogs.replaceNodeId === undefined &&
      base.dialogs.nameDialog === undefined &&
      base.dialogs.editShellId === undefined &&
      noteEditor.editingNote === undefined &&
      base.dialogs.siblingTrayNodeId === undefined &&
      !base.libraries.confirmOpen &&
      preview.presentIndex === undefined &&
      !preview.previewOpen
    );
  },
  createShortcutsAddAfterHandler = function createShortcutsAddAfterHandler(
    base: LockNode<ScreenBase>,
  ): (
    parent: DomainTypes.ShowcaseNode | undefined,
    node: DomainTypes.ShowcaseNode,
  ) => void {
    return (parent, node): void => {
      base.dialogs.openAdd(parent, node.id, "notes");
    };
  },
  createShortcutsHelpHandler = function createShortcutsHelpHandler(
    base: LockNode<ScreenBase>,
  ): () => void {
    return (): void => {
      base.layout.setShowShortcutsHelp(true);
    };
  },
  useShowcaseShortcutsState = function useShowcaseShortcutsState(
    base: LockNode<ScreenBase>,
    preview: ScreenPreview,
    noteEditor: ScreenNoteEditor,
  ): ReturnType<typeof useShowcaseShortcuts> {
    return useShowcaseShortcuts({
      drillDepth: base.view.urlDrillIds.length,
      enabled: isShortcutsEnabledFor(base, preview, noteEditor),
      nodesRef: base.tree.nodesRef,
      onAddAfter: createShortcutsAddAfterHandler(base),
      onNavigateUp: base.view.navigateTo,
      onShowHelp: createShortcutsHelpHandler(base),
      sectionRef: base.layout.sectionReference,
    });
  },
  useShowcaseDndState = function useShowcaseDndState(
    base: LockNode<ScreenBase>,
    actions: ScreenActions,
  ): ScreenDnd {
    return useShowcaseDnd({
      nodesRef: base.tree.nodesRef,
      onMoveNode: actions.handleMoveNode,
    });
  },
  createOpenNextHandler = function createOpenNextHandler(
    navigate: ScreenBase["identity"]["navigate"],
  ): (nextShowcaseId: number | undefined) => void {
    return (nextShowcaseId): void => {
      if (nextShowcaseId === undefined) {
        void navigate(DEFAULT_DESTINATION);
      } else {
        void navigate(SHOWCASE_ROUTES.showcase(nextShowcaseId));
      }
    };
  },
  deleteShowcaseAndNavigate = async function deleteShowcaseAndNavigate(
    base: LockNode<ScreenBase>,
    name: ScreenName,
    openNext: (nextShowcaseId: number | undefined) => void,
  ): Promise<void> {
    const { showcase } = base.identity;
    if (!showcase) {
      return;
    }
    try {
      const { nextShowcaseId } = await base.libraries.deleteShowcase(
        showcase.id,
      );
      openNext(nextShowcaseId);
    } catch (error) {
      name.setNameError(errorText(error, "Could not delete the showcase."));
      base.deleteState.setDeleting(false);
    }
  },
  isShowcaseDeleteConfirmed = async function isShowcaseDeleteConfirmed(
    base: LockNode<ScreenBase>,
    showcase: DomainTypes.Showcase,
  ): Promise<boolean> {
    const confirmed = await base.libraries.confirm({
      body: "This removes the showcase and everything in it. The notes stay in their collections.",
      confirmLabel: "Delete",
      title: `Delete "${showcase.name}"?`,
    });
    return confirmed;
  },
  createShowcaseDeleteHandler = function createShowcaseDeleteHandler(
    base: LockNode<ScreenBase>,
    name: ScreenName,
  ): () => Promise<void> {
    const openNext = createOpenNextHandler(base.identity.navigate);
    return async function handleDelete(): Promise<void> {
      const { showcase } = base.identity;
      if (!showcase || base.deleteState.deleting) {
        return;
      }
      {
        const confirmed = await isShowcaseDeleteConfirmed(base, showcase);
        if (!confirmed) {
          return;
        }
      }
      base.deleteState.setDeleting(true);
      await deleteShowcaseAndNavigate(base, name, openNext);
    };
  },
  useShowcaseScreenModel =
    function useShowcaseScreenModel(): ShowcaseScreenModel {
      const base = useShowcaseScreenBase(),
        actions = useShowcaseActionsState(base),
        preview = useShowcasePreviewState(base),
        noteEditor = useShowcaseNoteEditorState(base),
        { focusCardAt } = useShowcaseShortcutsState(base, preview, noteEditor),
        dnd = useShowcaseDndState(base, actions),
        handleDelete = createShowcaseDeleteHandler(base, base.name);
      return {
        actions,
        base,
        dnd,
        focusCardAt,
        handleDelete,
        noteEditor,
        preview,
      };
    };

export default useShowcaseScreenModel;
