import type { Dispatch, JSX, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import ShowcaseDragDock from "./showcase-drag-dock";
import ShowcaseScreenDialogs from "./showcase-screen-dialogs";
import ShowcaseScreenOverlays from "./showcase-screen-overlays";
import showcaseScreenModule from "../lib/showcase-screen";
import showcaseTreeModule from "../lib/showcase-tree";
import type useShowcaseActions from "../lib/use-showcase-actions";
import type useShowcaseDialogs from "../lib/use-showcase-dialogs";
import type useShowcaseDnd from "../lib/use-showcase-dnd";
import type useShowcaseNoteEditor from "../lib/use-showcase-note-editor";
import type useShowcasePreview from "../lib/use-showcase-preview";
import type useShowcaseView from "../lib/use-showcase-view";

type LayerDialogs = Readonly<
  Omit<ReturnType<typeof useShowcaseDialogs>, "otherShowcases">
> & {
  readonly otherShowcases: readonly DomainTypes.Showcase[];
};
type LayerNoteEditor = Readonly<
  Omit<ReturnType<typeof useShowcaseNoteEditor>, "noteEditorOverlayRef">
> & {
  readonly noteEditorOverlayRef: LockedReferenceObject<LockedHTMLElement | null>;
};

interface ShowcaseScreenLayersProperties {
  readonly actions: Readonly<ReturnType<typeof useShowcaseActions>>;
  readonly collections: readonly DomainTypes.Collection[];
  readonly confirmDialog: LockedReactNode;
  readonly confirmOpen: boolean;
  readonly dialogs: LayerDialogs;
  readonly dnd: Readonly<ReturnType<typeof useShowcaseDnd>>;
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly noteEditor: LayerNoteEditor;
  readonly preview: Readonly<ReturnType<typeof useShowcasePreview>>;
  readonly setShowShortcutsHelp: Dispatch<SetStateAction<boolean>>;
  readonly showcaseName: string;
  readonly showShortcutsHelp: boolean;
  readonly view: Readonly<ReturnType<typeof useShowcaseView>>;
}

const { dragOutcomeLabel } = showcaseScreenModule,
  { collectShowcaseNoteIds } = showcaseTreeModule,
  ShowcaseScreenLayers = function ShowcaseScreenLayers({
    actions,
    collections,
    confirmDialog,
    confirmOpen,
    dialogs,
    dnd,
    nodes,
    noteEditor,
    preview,
    setShowShortcutsHelp,
    showcaseName,
    showShortcutsHelp,
    view,
  }: ShowcaseScreenLayersProperties): JSX.Element {
    const collectionNames: Record<number, string> = Object.fromEntries(
        collections.map((collection) => [collection.id, collection.name]),
      ),
      showcaseNoteIds: readonly number[] = collectShowcaseNoteIds(nodes),
      { editingNote } = noteEditor;
    return (
      <>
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
          confirmDialog={confirmDialog}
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
      </>
    );
  };

export default ShowcaseScreenLayers;
