import { type JSX, useRef, useState } from "react";
import showcaseScreenModule, {
  type ActionMenuItem,
  type CardFilter,
} from "../lib/showcase-screen";
import { useNavigate, useParams } from "react-router-dom";
import type DomainTypes from "../types/domain";
import ShowcaseCanvas from "./showcase-canvas";
import ShowcaseDragDock from "./showcase-drag-dock";
import ShowcaseFilterRail from "./showcase-filter-rail";
import ShowcaseScreenDialogs from "./showcase-screen-dialogs";
import ShowcaseScreenHeader from "./showcase-screen-header";
import ShowcaseScreenOverlays from "./showcase-screen-overlays";
import ShowcaseStatus from "./showcase-status";
import catalogLayoutModule from "../lib/catalog-layout";
import collectionsModule from "../lib/collections";
import confirmDialogModule from "./confirm-dialog";
import photoSizeModule from "../lib/photo-size";
import routesModule from "../lib/routes";
import showcaseTreeModule from "../lib/showcase-tree";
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
  { dragOutcomeLabel, errorText } = showcaseScreenModule,
  { isCatalogLayout, useCatalogLayout } = catalogLayoutModule,
  { isPhotoSize, usePhotoSize } = photoSizeModule,
  { collectShowcaseNoteIds } = showcaseTreeModule,
  { useCollections } = collectionsModule,
  { useConfirmation } = confirmDialogModule,
  { useShowcases } = showcasesModule,
  { useToastHost } = toastModule,
  showcaseActionItemsFor = function showcaseActionItemsFor({
    deleting,
    onDelete,
    onRename,
    showcase,
  }: {
    readonly deleting: boolean;
    readonly onDelete: () => void;
    readonly onRename: () => void;
    readonly showcase: DomainTypes.Showcase | undefined;
  }): readonly ActionMenuItem[] {
    if (!showcase) {
      return [];
    }

    return [
      {
        icon: "edit",
        key: "rename",
        label: "Rename",
        onSelect: onRename,
      },
      {
        danger: true,
        disabled: deleting,
        icon: "delete",
        key: "delete",
        label: "Delete showcase…",
        onSelect: onDelete,
        separated: true,
      },
    ];
  },
  slideshowTitleFor = function slideshowTitleFor(
    isSlideshowReady: boolean,
  ): string {
    if (isSlideshowReady) {
      return "Show the notes you own as a slideshow";
    }
    return "Add an owned note to start a slideshow";
  },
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
      },
      handleNameKeyDown = function handleNameKeyDown(
        event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
      ): void {
        if (event.key === "ArrowDown") {
          event.preventDefault();
          focusCardAt(0);
          return;
        }

        if (event.key !== "Escape") {
          return;
        }

        event.preventDefault();
        event.stopPropagation();
        name.cancelRename();
      },
      handlePhotoSizeChange = function handlePhotoSizeChange(
        value: string,
      ): void {
        if (isPhotoSize(value)) {
          setPhotoSize(value);
        }
      },
      handleCatalogLayoutChange = function handleCatalogLayoutChange(
        value: string,
      ): void {
        if (isCatalogLayout(value)) {
          setCatalogLayout(value);
        }
      };

    {
      const collectionNames: Record<number, string> = Object.fromEntries(
          collections.map((collection) => [collection.id, collection.name]),
        ),
        showcaseNoteIds: readonly number[] = collectShowcaseNoteIds(nodes),
        isSlideshowReady = preview.presentationNotes.length > 0,
        isReorderEnabled = !view.filterActive,
        gridProperties = {
          canDuplicate: dialogs.otherShowcases.length > 0,
          catalogLayout,
          onAdd: (parent: DomainTypes.ShowcaseNode | undefined): void => {
            dialogs.openAdd(parent);
          },
          onAddGroupingAfter: dialogs.addAfter("grouping"),
          onAddNoteAfter: dialogs.addAfter("notes"),
          onAddShellAfter: dialogs.addAfter("catalog"),
          onClearCover: actions.handleClearCover,
          onDragState: dnd.handleDragState,
          onDuplicate: dialogs.openDuplicate,
          onEditNote: noteEditor.openNoteEditor,
          onEditShell: (node: DomainTypes.ShowcaseNode): void => {
            dialogs.setEditShellId(node.id);
          },
          onMove: actions.handleMoveNode,
          onMoveInto: (node: DomainTypes.ShowcaseNode): void => {
            dialogs.setMoveTargetId(node.id);
          },
          onMoveOut: actions.handleMoveOut,
          onOpenGrouping: view.openNode,
          onOpenNote: preview.openShowcasePreview,
          onOpenShell: dialogs.openReplaceFinder,
          onOpenSiblings: dialogs.openSiblingTray,
          onOwnershipToggle: actions.handleOwnershipToggle,
          onPresent: (node: DomainTypes.ShowcaseNode): void => {
            preview.openPresentation(node.id);
          },
          onRemove: actions.handleRemove,
          onRenameGrouping: dialogs.openRename,
          onReorder: actions.handleReorder,
          onReplaceNote: dialogs.openReplaceFinder,
          onSetCover: actions.handleSetCover,
          photoSize,
          reorderEnabled: isReorderEnabled,
        };
      return (
        <section
          className="screen-stack showcase-screen"
          ref={sectionReference}
        >
          <div className="screen-body" inert={editingNote !== undefined}>
            <ShowcaseScreenHeader
              actionItems={showcaseActionItemsFor({
                deleting,
                onDelete: () => {
                  void handleDelete();
                },
                onRename: name.startRename,
                showcase,
              })}
              nameDraft={name.nameDraft}
              nameError={name.nameError}
              nameFieldRef={name.nameFieldRef}
              nameTitleButtonRef={name.nameTitleButtonRef}
              renamingName={name.renamingName}
              savingName={name.savingName}
              showcase={showcase}
              showcaseName={showcaseName}
              onCancelRename={name.cancelRename}
              onDraftChange={(value) => {
                name.setNameDraft(value);
                name.setNameError("");
                tree.setActionError("");
              }}
              onNameKeyDown={handleNameKeyDown}
              onStartRename={name.startRename}
              onSubmitName={(
                event: LockedReactFormEvent<LockedHTMLFormElement>,
              ) => {
                void name.submitRename(event);
              }}
            />

            <ShowcaseStatus
              actionError={tree.actionError}
              announcement={tree.announcement}
              loadError={loadError}
              loading={loading}
              onRetry={() => {
                tree.setLoadAttempt((attempt) => attempt + 1);
              }}
            />

            {!loadError && (
              <ShowcaseFilterRail
                cardFilter={cardFilter}
                catalogLayout={catalogLayout}
                levelTotals={view.levelTotals}
                meterAria={view.meterAria}
                ownedPercent={view.ownedPercent}
                photoSize={photoSize}
                slideshowReady={isSlideshowReady}
                slideshowTitle={slideshowTitleFor(isSlideshowReady)}
                onChangeCardFilter={setCardFilter}
                onChangeCatalogLayout={handleCatalogLayoutChange}
                onChangePhotoSize={handlePhotoSizeChange}
                onFocusFirstCard={() => {
                  focusCardAt(0);
                }}
                onOpenPresentation={() => {
                  preview.openPresentation();
                }}
              />
            )}

            {!loading && !loadError && (
              <ShowcaseCanvas
                activeFilter={view.activeFilter}
                displayNode={view.displayNode}
                displayPath={view.displayPath}
                filterEmpty={view.filterEmpty}
                filteredDisplayChildren={view.filteredDisplayChildren}
                gridProps={gridProperties}
                isRootExpanded={view.isRootExpanded}
                nodes={nodes}
                showcaseName={showcaseName}
                showEmpty={nodes.length === 0}
                onNavigate={view.navigateTo}
                onOpenAddCategory={dialogs.openAddCategory}
                onShowAllCards={() => {
                  setCardFilter("all");
                }}
                onMoveCategory={(
                  node: DomainTypes.ShowcaseNode,
                  direction: number,
                ) => {
                  void actions.handleMoveCategory(node, direction);
                }}
                onRename={dialogs.openRename}
              />
            )}
          </div>

          {Boolean(dnd.dragState) && (
            <ShowcaseDragDock
              displayPath={view.displayPath}
              outcomeLabel={dragOutcomeLabel(dnd.dragState, nodes)}
              onDropAtLevel={dnd.handleDropAtLevel}
            />
          )}

          <ShowcaseScreenDialogs
            addTarget={dialogs.addTarget}
            collections={collections}
            duplicateSourceNode={dialogs.duplicateSourceNode}
            editShellNode={dialogs.editShellNode}
            moveTargetNode={dialogs.moveTargetNode}
            nameDialog={dialogs.nameDialog}
            nameDialogSuggestions={dialogs.nameDialogSuggestions}
            nodes={nodes}
            otherShowcases={dialogs.otherShowcases}
            replaceNode={dialogs.replaceNode}
            onAddGrouping={actions.handleAddGrouping}
            onAddNotes={actions.handleAddNotes}
            onAddShells={actions.handleAddShells}
            onCloseAdd={() => {
              dialogs.setAddTarget(undefined);
            }}
            onCloseDuplicate={dialogs.closeDuplicate}
            onCloseEditShell={() => {
              dialogs.setEditShellId(undefined);
            }}
            onCloseMove={() => {
              dialogs.setMoveTargetId(undefined);
            }}
            onCloseName={() => {
              dialogs.setNameDialog(undefined);
            }}
            onCloseReplace={() => {
              dialogs.setReplaceNodeId(undefined);
            }}
            onDuplicate={actions.handleDuplicateNode}
            onEditShell={actions.handleEditShell}
            onMove={actions.handleMoveNode}
            onReplaceNode={actions.handleReplaceNode}
            onSubmitName={actions.submitNameDialog}
          />

          <ShowcaseScreenOverlays
            activePreviewItem={preview.activePreviewItem}
            collectionNames={collectionNames}
            collections={collections}
            confirmDialog={dialog}
            confirmOpen={confirmOpen}
            editingNote={editingNote}
            noteEditorOverlayRef={noteEditor.noteEditorOverlayRef}
            presentationNotes={preview.presentationNotes}
            presentIndex={preview.presentIndex}
            previewIndex={preview.previewIndex}
            previewItems={preview.previewItems}
            previewOpen={preview.previewOpen}
            showcaseName={showcaseName}
            showcaseNoteIds={showcaseNoteIds}
            showShortcutsHelp={showShortcutsHelp}
            siblingTrayNode={dialogs.siblingTrayNode}
            onBrowseAllSiblings={dialogs.browseAllSiblings}
            onCloseNoteEditor={noteEditor.closeNoteEditor}
            onClosePresentation={preview.closePresentation}
            onCloseSiblingTray={dialogs.closeSiblingTray}
            onGuardNoteEditorExit={noteEditor.guardNoteEditorExit}
            onJumpPreview={preview.jumpShowcasePreview}
            onMovePreview={preview.moveShowcasePreview}
            onNoteDirtyChange={noteEditor.handleNoteEditorDirtyChange}
            onNoteSaved={(result) => {
              void noteEditor.handleNoteSaved(result);
            }}
            onOpenCurrentImage={(node) => {
              preview.openShowcasePreview(node, "front");
            }}
            onPreviewEnd={preview.endShowcasePreview}
            onPreviewStart={preview.startShowcasePreview}
            onReplaceSibling={actions.handleSiblingReplace}
            onSelectPreviewSide={preview.selectShowcaseSide}
            onSetPresentIndex={preview.changePresentIndex}
            onShowShortcutsHelp={setShowShortcutsHelp}
            onClosePreview={preview.closeShowcasePreview}
          />
        </section>
      );
    }
  };

export default ShowcaseScreen;
