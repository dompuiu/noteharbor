import type { Dispatch, JSX, SetStateAction } from "react";
import type { CardFilter } from "../lib/showcase-screen";
import type DomainTypes from "../types/domain";
import ShowcaseCanvas from "./showcase-canvas";
import ShowcaseFilterRail from "./showcase-filter-rail";
import ShowcaseScreenHeader from "./showcase-screen-header";
import ShowcaseStatus from "./showcase-status";
import catalogLayoutModule from "../lib/catalog-layout";
import photoSizeModule from "../lib/photo-size";
import showcaseScreenHelpersModule from "./showcase-screen-helpers";
import type useShowcaseActions from "../lib/use-showcase-actions";
import type useShowcaseDialogs from "../lib/use-showcase-dialogs";
import type useShowcaseDnd from "../lib/use-showcase-dnd";
import type useShowcaseNameField from "../lib/use-showcase-name-field";
import type useShowcaseNoteEditor from "../lib/use-showcase-note-editor";
import type useShowcasePreview from "../lib/use-showcase-preview";
import type useShowcaseTree from "../lib/use-showcase-tree";
import type useShowcaseView from "../lib/use-showcase-view";

type CatalogLayout = ReturnType<typeof catalogLayoutModule.useCatalogLayout>[0];
type PhotoSize = ReturnType<typeof photoSizeModule.usePhotoSize>[0];
type StageDialogs = Readonly<
  Omit<ReturnType<typeof useShowcaseDialogs>, "otherShowcases">
> & {
  readonly otherShowcases: readonly DomainTypes.Showcase[];
};
type StageName = Readonly<
  Omit<
    ReturnType<typeof useShowcaseNameField>,
    "nameFieldRef" | "nameTitleButtonRef"
  >
> & {
  readonly nameFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly nameTitleButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
};
type StageNoteEditor = Readonly<
  Omit<ReturnType<typeof useShowcaseNoteEditor>, "noteEditorOverlayRef">
> & {
  readonly noteEditorOverlayRef: LockedReferenceObject<LockedHTMLElement | null>;
};
type StageTree = Readonly<
  Omit<ReturnType<typeof useShowcaseTree>, "nodesRef">
> & {
  readonly nodesRef: LockedReferenceObject<readonly DomainTypes.ShowcaseNode[]>;
};

interface ShowcaseScreenStageProperties {
  readonly actions: Readonly<ReturnType<typeof useShowcaseActions>>;
  readonly cardFilter: CardFilter;
  readonly catalogLayout: CatalogLayout;
  readonly deleting: boolean;
  readonly dialogs: StageDialogs;
  readonly dnd: Readonly<ReturnType<typeof useShowcaseDnd>>;
  readonly focusCardAt: (cardIndex: number) => void;
  readonly handleDelete: () => Promise<void>;
  readonly loading: boolean;
  readonly loadError: string;
  readonly name: StageName;
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly noteEditor: StageNoteEditor;
  readonly photoSize: PhotoSize;
  readonly preview: Readonly<ReturnType<typeof useShowcasePreview>>;
  readonly setCardFilter: Dispatch<SetStateAction<CardFilter>>;
  readonly setCatalogLayout: Dispatch<SetStateAction<CatalogLayout>>;
  readonly setPhotoSize: Dispatch<SetStateAction<PhotoSize>>;
  readonly showcase: DomainTypes.Showcase | undefined;
  readonly showcaseName: string;
  readonly tree: StageTree;
  readonly view: Readonly<ReturnType<typeof useShowcaseView>>;
}

const { isCatalogLayout } = catalogLayoutModule,
  { isPhotoSize } = photoSizeModule,
  { showcaseActionItemsFor, slideshowTitleFor } = showcaseScreenHelpersModule,
  ShowcaseScreenStage = function ShowcaseScreenStage({
    actions,
    cardFilter,
    catalogLayout,
    deleting,
    dialogs,
    dnd,
    focusCardAt,
    handleDelete,
    loading,
    loadError,
    name,
    nodes,
    noteEditor,
    photoSize,
    preview,
    setCardFilter,
    setCatalogLayout,
    setPhotoSize,
    showcase,
    showcaseName,
    tree,
    view,
  }: ShowcaseScreenStageProperties): JSX.Element {
    const handleNameKeyDown = function handleNameKeyDown(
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
      },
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
      <div className="screen-body" inert={noteEditor.editingNote !== undefined}>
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
    );
  };

export default ShowcaseScreenStage;
