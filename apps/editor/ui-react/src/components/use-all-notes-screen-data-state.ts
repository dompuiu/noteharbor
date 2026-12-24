import {
  type Dispatch,
  type SetStateAction,
  useCallback,
  useDeferredValue,
  useMemo,
  useRef,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import allNotesColumnsModule from "../lib/all-notes-columns";
import collectionsModule from "../lib/collections";
import confirmDialogModule from "./confirm-dialog";
import noteViewModule from "../lib/note-view";
import tableColumnsModule from "../lib/table-columns";
import tableRouteModule from "../lib/table-route";
import toastModule from "./toast";
import useAllNotes from "../lib/use-all-notes";
import useAllNotesRoute from "../lib/use-all-notes-route";
import useAllNotesTableState from "../lib/use-all-notes-table-state";

type CollectionsModel = ReturnType<typeof useCollections>;
type ConfirmationModel = ReturnType<typeof useConfirmation>;
type NotesModel = ReturnType<typeof useAllNotes>;
type RouteModel = ReturnType<typeof useAllNotesRoute>;
type TableStateModel = ReturnType<typeof useAllNotesTableState>;
interface CollectionsState {
  readonly collections: CollectionsModel["collections"];
  readonly collectionsError: CollectionsModel["collectionsError"];
  readonly loadingCollections: CollectionsModel["loadingCollections"];
  readonly refreshCollections: CollectionsModel["refreshCollections"];
}

interface DialogState {
  readonly confirm: ConfirmationModel["confirm"];
  readonly confirmDialog: LockedReactNode;
  readonly confirmOpen: boolean;
}

interface EditorModesState {
  readonly creatingNote: boolean;
  readonly editingNote: EditingNote | undefined;
  readonly setCreatingNote: Dispatch<SetStateAction<boolean>>;
  readonly setEditingNote: Dispatch<SetStateAction<EditingNote | undefined>>;
}

interface EditorReferencesState {
  readonly editorDirtyReference: LockedReferenceObject<boolean>;
  readonly handleEditorDirtyChange: (isDirty: boolean) => void;
  readonly imagePreviewOpenReference: LockedReferenceObject<boolean>;
  readonly setImagePreviewOpen: (isOpen: boolean) => void;
  readonly toastHostReference:
    | LockedReferenceObject<UiTypes.ToastHandle | null>
    | undefined;
}

interface TableState {
  readonly savedSort: TableStateModel["savedSort"];
  readonly setSavedSort: TableStateModel["setSavedSort"];
  readonly setVisibleColumnKeys: TableStateModel["setVisibleColumnKeys"];
  readonly visibleColumnKeys: TableStateModel["visibleColumnKeys"];
}

interface NotesState {
  readonly loadError: NotesModel["loadError"];
  readonly notes: NotesModel["notes"];
  readonly notesLoading: NotesModel["notesLoading"];
  readonly reload: NotesModel["reload"];
  readonly reloadToken: NotesModel["reloadToken"];
}

interface ScreenInputs
  extends
    CollectionsState,
    DialogState,
    EditorModesState,
    EditorReferencesState,
    TableState,
    NotesState {}

interface EditingNote {
  readonly collectionId: number;
  readonly id: number;
}

interface ScreenColumns {
  readonly searchColumns: readonly DomainTypes.TableColumn[];
  readonly visibleColumns: readonly DomainTypes.TableColumn[];
}

interface ScreenSelection {
  readonly selectedCollection: DomainTypes.Collection | undefined;
  readonly selectedCollectionId: number | undefined;
}

interface ScreenRouteState {
  readonly columns: ScreenColumns;
  readonly route: RouteModel;
  readonly selection: ScreenSelection;
}

type UseViewInputs = (
  inputs: ScreenInputs,
  routeState: ScreenRouteState,
) => ViewInputs;

interface ViewInputs {
  readonly collectionId: number | undefined;
  readonly collectionSortKey: string;
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly notes: readonly DomainTypes.Note[];
  readonly searchColumns: readonly DomainTypes.TableColumn[];
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
}

interface ScreenDeferredView {
  readonly deferredConditions: readonly DomainTypes.FilterCondition[];
  readonly isRowsPending: boolean;
  readonly visibleNotes: readonly DomainTypes.Note[];
}

const { allNotesColumns, allNotesDefaultSortKey } = allNotesColumnsModule,
  { columnsVisibleIn, searchColumnsFor } = tableColumnsModule,
  { applyNoteView } = noteViewModule,
  { previewKinds } = tableRouteModule,
  { useCollections } = collectionsModule,
  { useConfirmation } = confirmDialogModule,
  { useToastHost } = toastModule,
  useScreenCollections = function useScreenCollections(): CollectionsState {
    const {
      collections,
      collectionsError,
      loadingCollections,
      refreshCollections,
    } = useCollections();
    return {
      collections,
      collectionsError,
      loadingCollections,
      refreshCollections,
    };
  },
  useDialogState = function useDialogState(): DialogState {
    const {
      confirm,
      dialog: confirmDialog,
      isOpen: confirmOpen,
    } = useConfirmation();
    return { confirm, confirmDialog, confirmOpen };
  },
  useEditorModes = function useEditorModes(): EditorModesState {
    const [creatingNote, setCreatingNote] = useState(false),
      [editingNote, setEditingNote] = useState<EditingNote | undefined>();
    return { creatingNote, editingNote, setCreatingNote, setEditingNote };
  },
  useEditorReferences = function useEditorReferences(): EditorReferencesState {
    const editorDirtyReference = useRef(false),
      imagePreviewOpenReference = useRef(false),
      toastHostReference = useToastHost(),
      handleEditorDirtyChange = useCallback((isDirty: boolean): void => {
        editorDirtyReference.current = isDirty;
      }, []),
      setImagePreviewOpen = useCallback((isOpen: boolean): void => {
        imagePreviewOpenReference.current = isOpen;
      }, []);
    return {
      editorDirtyReference,
      handleEditorDirtyChange,
      imagePreviewOpenReference,
      setImagePreviewOpen,
      toastHostReference,
    };
  },
  useTableState = function useTableState(): TableState {
    const { savedSort, setSavedSort, setVisibleColumnKeys, visibleColumnKeys } =
      useAllNotesTableState();
    return { savedSort, setSavedSort, setVisibleColumnKeys, visibleColumnKeys };
  },
  useScreenNotes = function useScreenNotes(
    collectionsState: CollectionsState,
  ): NotesState {
    const { collections, collectionsError, loadingCollections } =
        collectionsState,
      { loadError, notes, notesLoading, reload, reloadToken } = useAllNotes({
        collections,
        collectionsError,
        loadingCollections,
      });
    return { loadError, notes, notesLoading, reload, reloadToken };
  },
  useScreenInputs = function useScreenInputs(): ScreenInputs {
    const collections = useScreenCollections(),
      dialog = useDialogState(),
      editorModes = useEditorModes(),
      editorReferences = useEditorReferences(),
      notes = useScreenNotes(collections),
      table = useTableState();
    return {
      ...collections,
      ...dialog,
      ...editorModes,
      ...editorReferences,
      ...notes,
      ...table,
    };
  },
  useScreenColumns = function useScreenColumns(
    visibleColumnKeys: readonly string[],
  ): ScreenColumns {
    const visibleColumns = useMemo<readonly DomainTypes.TableColumn[]>(
        () => columnsVisibleIn(allNotesColumns, visibleColumnKeys),
        [visibleColumnKeys],
      ),
      searchColumns = useMemo<readonly DomainTypes.TableColumn[]>(
        () => searchColumnsFor(visibleColumnKeys),
        [visibleColumnKeys],
      );
    return { searchColumns, visibleColumns };
  },
  useScreenSelection = function useScreenSelection(
    collections: readonly DomainTypes.Collection[],
    rawCollection: number | undefined,
  ): ScreenSelection {
    const selectedCollection =
        collections.find((entry) => entry.id === rawCollection) ?? undefined,
      selectedCollectionId = selectedCollection?.id ?? undefined;
    return { selectedCollection, selectedCollectionId };
  },
  useScreenRouteState = function useScreenRouteState(
    inputs: ScreenInputs,
  ): ScreenRouteState {
    const route = useAllNotesRoute({
        previewKinds: [...previewKinds],
        savedSort: inputs.savedSort,
        setSavedSort: inputs.setSavedSort,
      }),
      columns = useScreenColumns(inputs.visibleColumnKeys),
      selection = useScreenSelection(inputs.collections, route.rawCollection);
    return { columns, route, selection };
  },
  useViewInputs: UseViewInputs = function useViewInputs(inputs, routeState) {
    const { conditions, sortDirection, sortKey } = routeState.route,
      { notes } = inputs,
      { searchColumns } = routeState.columns,
      { selectedCollectionId: selectedId } = routeState.selection;
    return useMemo<ViewInputs>(() => {
      const returnValue = {
        collectionId: selectedId,
        collectionSortKey: allNotesDefaultSortKey,
        conditions,
        notes,
        searchColumns,
        sortDirection,
        sortKey,
      };
      return returnValue;
    }, [selectedId, conditions, notes, searchColumns, sortDirection, sortKey]);
  },
  useDeferredView = function useDeferredView(
    viewInputs: ViewInputs,
  ): ScreenDeferredView {
    const deferredView = useDeferredValue(viewInputs),
      visibleNotes = useMemo(
        () => applyNoteView(deferredView.notes, deferredView),
        [deferredView],
      );
    return {
      deferredConditions: deferredView.conditions,
      isRowsPending: deferredView !== viewInputs,
      visibleNotes,
    };
  },
  useScreenDeferredView = function useScreenDeferredView(
    inputs: ScreenInputs,
    routeState: ScreenRouteState,
  ): ScreenDeferredView {
    const viewInputs = useViewInputs(inputs, routeState);
    return useDeferredView(viewInputs);
  },
  screenDataStateModule = {
    useScreenDeferredView,
    useScreenInputs,
    useScreenRouteState,
  };

export default screenDataStateModule;
