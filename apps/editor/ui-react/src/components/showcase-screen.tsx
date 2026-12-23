import { type JSX, useRef, useState } from "react";
import showcaseScreenModule, { type CardFilter } from "../lib/showcase-screen";
import { useNavigate, useParams } from "react-router-dom";
import ShowcaseScreenLayers from "./showcase-screen-layers";
import ShowcaseScreenStage from "./showcase-screen-stage";
import catalogLayoutModule from "../lib/catalog-layout";
import collectionsModule from "../lib/collections";
import confirmDialogModule from "./confirm-dialog";
import photoSizeModule from "../lib/photo-size";
import routesModule from "../lib/routes";
import showcasesModule from "../lib/showcases";
import toastModule from "./toast";
import useShowcaseActions from "../lib/use-showcase-actions";
import useShowcaseDialogs from "../lib/use-showcase-dialogs";
import useShowcaseDnd from "../lib/use-showcase-dnd";
import useShowcaseNameField from "../lib/use-showcase-name-field";
import useShowcaseNoteEditor from "../lib/use-showcase-note-editor";
import useShowcasePreview from "../lib/use-showcase-preview";
import useShowcaseShortcuts from "../lib/use-showcase-shortcuts";
import useShowcaseTree from "../lib/use-showcase-tree";
import useShowcaseView from "../lib/use-showcase-view";

// One showcase, one always-editable canvas. Adds, renames, removals, and drag
// Reorders write immediately (with a toast when a write fails); there is no
// Draft, Save, Cancel, or separate edit route. A Catalog shell is a planned
// Card: it carries its catalog metadata and notes only and becomes a real note
// In place when the collector picks one.
const { DEFAULT_DESTINATION, SHOWCASE_ROUTES } = routesModule,
  { errorText } = showcaseScreenModule,
  { useCatalogLayout } = catalogLayoutModule,
  { usePhotoSize } = photoSizeModule,
  { useCollections } = collectionsModule,
  { useConfirmation } = confirmDialogModule,
  { useShowcases } = showcasesModule,
  { useToastHost } = toastModule,
  ShowcaseScreen = function ShowcaseScreen(): JSX.Element {
    const { id } = useParams(),
      navigate = useNavigate(),
      { showcases, deleteShowcase, renameShowcase, refreshShowcases } =
        useShowcases(),
      { collections } = useCollections(),
      toastHost = useToastHost(),
      { confirm, dialog, isOpen: confirmOpen } = useConfirmation(),
      showcaseId = Number(id),
      showcase =
        showcases.find((entry) => entry.id === showcaseId) ?? undefined,
      showcaseName = showcase?.name ?? "Showcase",
      sectionReference = useRef<HTMLElement | null>(null),
      [deleting, setDeleting] = useState(false),
      [cardFilter, setCardFilter] = useState<CardFilter>("all"),
      [photoSize, setPhotoSize] = usePhotoSize(),
      [catalogLayout, setCatalogLayout] = useCatalogLayout(),
      [showShortcutsHelp, setShowShortcutsHelp] = useState(false),
      tree = useShowcaseTree({ refreshShowcases, showcaseId, toastHost }),
      { nodes, loading, loadError } = tree,
      name = useShowcaseNameField({
        renameShowcase,
        showcase,
        showcaseName,
      }),
      view = useShowcaseView({
        cardFilter,
        loading,
        nodes,
        sectionRef: sectionReference,
        setAnnouncement: tree.setAnnouncement,
        showcaseId,
        showcaseName,
      }),
      dialogs = useShowcaseDialogs({
        categories: tree.categories,
        nodes,
        onDeleteSuggestion: tree.handleDeleteSuggestion,
        sectionRef: sectionReference,
        showcaseId,
        showcases,
      }),
      actions = useShowcaseActions({
        cardFilter,
        confirm,
        dialogs,
        displayNode: view.displayNode,
        loading,
        refreshShowcases,
        sectionRef: sectionReference,
        showcaseId,
        showcases,
        toastHost,
        tree,
        urlDrillIds: view.urlDrillIds,
      }),
      preview = useShowcasePreview({
        loading,
        nodes,
        sectionRef: sectionReference,
        siblingTrayNodeId: dialogs.siblingTrayNodeId,
      }),
      noteEditor = useShowcaseNoteEditor({
        confirm,
        confirmOpen,
        loadError,
        loading,
        nodes,
        onTreeLoaded: tree.setNodes,
        refreshShowcases,
        reportActionError: tree.reportActionError,
        sectionRef: sectionReference,
        showcaseId,
        toastHost,
      }),
      { editingNote } = noteEditor,
      isShortcutsEnabled =
        !showShortcutsHelp &&
        dialogs.addTarget === undefined &&
        dialogs.replaceNodeId === undefined &&
        dialogs.nameDialog === undefined &&
        dialogs.editShellId === undefined &&
        editingNote === undefined &&
        dialogs.siblingTrayNodeId === undefined &&
        !confirmOpen &&
        preview.presentIndex === undefined &&
        !preview.previewOpen,
      { focusCardAt } = useShowcaseShortcuts({
        drillDepth: view.urlDrillIds.length,
        enabled: isShortcutsEnabled,
        nodesRef: tree.nodesRef,
        onAddAfter: (parent, node) => {
          dialogs.openAdd(parent, node.id, "notes");
        },
        onNavigateUp: view.navigateTo,
        onShowHelp: () => {
          setShowShortcutsHelp(true);
        },
        sectionRef: sectionReference,
      }),
      dnd = useShowcaseDnd({
        nodesRef: tree.nodesRef,
        onMoveNode: actions.handleMoveNode,
      }),
      openNext = function openNext(nextShowcaseId: number | undefined): void {
        if (nextShowcaseId === undefined) {
          void navigate(DEFAULT_DESTINATION);
        } else {
          void navigate(SHOWCASE_ROUTES.showcase(nextShowcaseId));
        }
      },
      deleteAndNavigate = async function deleteAndNavigate(
        showcaseId: number,
      ): Promise<void> {
        try {
          const { nextShowcaseId } = await deleteShowcase(showcaseId);
          openNext(nextShowcaseId);
        } catch (error) {
          name.setNameError(errorText(error, "Could not delete the showcase."));
          setDeleting(false);
        }
      },
      handleDelete = async function handleDelete(): Promise<void> {
        if (!showcase || deleting) {
          return;
        }

        const confirmed = await confirm({
          body: "This removes the showcase and everything in it. The notes stay in their collections.",
          confirmLabel: "Delete",
          title: `Delete "${showcase.name}"?`,
        });

        if (!confirmed) {
          return;
        }

        setDeleting(true);
        await deleteAndNavigate(showcase.id);
      };

    return (
      <section className="screen-stack showcase-screen" ref={sectionReference}>
        <ShowcaseScreenStage
          actions={actions}
          cardFilter={cardFilter}
          catalogLayout={catalogLayout}
          deleting={deleting}
          dialogs={dialogs}
          dnd={dnd}
          focusCardAt={focusCardAt}
          handleDelete={handleDelete}
          loading={loading}
          loadError={loadError}
          name={name}
          nodes={nodes}
          noteEditor={noteEditor}
          photoSize={photoSize}
          preview={preview}
          setCardFilter={setCardFilter}
          setCatalogLayout={setCatalogLayout}
          setPhotoSize={setPhotoSize}
          showcase={showcase}
          showcaseName={showcaseName}
          tree={tree}
          view={view}
        />

        <ShowcaseScreenLayers
          actions={actions}
          collections={collections}
          confirmDialog={dialog}
          confirmOpen={confirmOpen}
          dialogs={dialogs}
          dnd={dnd}
          nodes={nodes}
          noteEditor={noteEditor}
          preview={preview}
          setShowShortcutsHelp={setShowShortcutsHelp}
          showcaseName={showcaseName}
          showShortcutsHelp={showShortcutsHelp}
          view={view}
        />
      </section>
    );
  };

export default ShowcaseScreen;
