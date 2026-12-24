import type DomainTypes from "../types/domain";
import type UiTypes from "../types/ui";
import stateModule from "./use-all-notes-screen-data-state";
import summaryModule from "./use-all-notes-screen-data-summary";

type ScreenInputs = ReturnType<typeof stateModule.useScreenInputs>;
type RouteState = ReturnType<typeof stateModule.useScreenRouteState>;
type DeferredView = ReturnType<typeof stateModule.useScreenDeferredView>;
type ScreenCounts = ReturnType<typeof summaryModule.useScreenCounts>;
type ScreenSlideshow = ReturnType<typeof summaryModule.useScreenSlideshow>;

interface AllNotesScreenDataResult {
  readonly canResetView: boolean;
  readonly collectionCount: number;
  readonly collectionOptions: readonly {
    readonly label: string;
    readonly value: string;
  }[];
  readonly collectionsError: string;
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly confirm: ScreenInputs["confirm"];
  readonly confirmDialog: LockedReactNode;
  readonly confirmOpen: boolean;
  readonly creatingNote: boolean;
  readonly deferredConditions: readonly DomainTypes.FilterCondition[];
  readonly displayError: string;
  readonly editingNote: ScreenInputs["editingNote"];
  readonly editorDirtyReference: LockedReferenceObject<boolean>;
  readonly handleEditorDirtyChange: (isDirty: boolean) => void;
  readonly hasActiveFilters: boolean;
  readonly imagePreviewOpenReference: LockedReferenceObject<boolean>;
  readonly isEmptyLibrary: boolean;
  readonly isRowsPending: boolean;
  readonly lastVisibleDataColumnKey: string | undefined;
  readonly loading: boolean;
  readonly notes: readonly DomainTypes.Note[];
  readonly previewKind: string | undefined;
  readonly refreshCollections: ScreenInputs["refreshCollections"];
  readonly reload: ScreenInputs["reload"];
  readonly route: RouteState["route"];
  readonly searchColumns: readonly DomainTypes.TableColumn[];
  readonly selectedCollection: DomainTypes.Collection | undefined;
  readonly selectedCollectionId: number | undefined;
  readonly setCreatingNote: ScreenInputs["setCreatingNote"];
  readonly setEditingNote: ScreenInputs["setEditingNote"];
  readonly setImagePreviewOpen: ScreenInputs["setImagePreviewOpen"];
  readonly setSavedSort: ScreenInputs["setSavedSort"];
  readonly setVisibleColumnKeys: ScreenInputs["setVisibleColumnKeys"];
  readonly slideshowActive: boolean;
  readonly slideshowIndex: number;
  readonly slideshowNotes: readonly DomainTypes.Note[];
  readonly slideshowOpen: boolean;
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
  readonly subtitle: string;
  readonly tagNames: readonly string[];
  readonly toastHostReference:
    | LockedReferenceObject<UiTypes.ToastHandle | null>
    | undefined;
  readonly totalCount: number;
  readonly visibleColumnKeys: readonly string[];
  readonly visibleColumns: readonly DomainTypes.TableColumn[];
  readonly visibleNotes: readonly DomainTypes.Note[];
}

interface ScreenDataContext {
  readonly counts: ScreenCounts;
  readonly deferred: DeferredView;
  readonly inputs: ScreenInputs;
  readonly routeState: RouteState;
  readonly slideshow: ScreenSlideshow;
  readonly tagNames: readonly string[];
}

type FirstScreenFields = Pick<
  AllNotesScreenDataResult,
  | "canResetView"
  | "collectionCount"
  | "collectionOptions"
  | "collectionsError"
  | "conditions"
  | "confirm"
  | "confirmDialog"
  | "confirmOpen"
  | "creatingNote"
  | "deferredConditions"
  | "displayError"
  | "editingNote"
>;
type SecondScreenFields = Pick<
  AllNotesScreenDataResult,
  | "editorDirtyReference"
  | "handleEditorDirtyChange"
  | "hasActiveFilters"
  | "imagePreviewOpenReference"
  | "isEmptyLibrary"
  | "isRowsPending"
  | "lastVisibleDataColumnKey"
>;
type ThirdScreenFields = Pick<
  AllNotesScreenDataResult,
  | "loading"
  | "notes"
  | "previewKind"
  | "refreshCollections"
  | "reload"
  | "route"
  | "searchColumns"
>;
type FourthScreenFields = Pick<
  AllNotesScreenDataResult,
  | "selectedCollection"
  | "selectedCollectionId"
  | "setCreatingNote"
  | "setEditingNote"
  | "setImagePreviewOpen"
  | "setSavedSort"
  | "setVisibleColumnKeys"
  | "slideshowActive"
  | "slideshowIndex"
  | "slideshowNotes"
  | "slideshowOpen"
  | "sortDirection"
  | "sortKey"
>;
type FifthScreenFields = Pick<
  AllNotesScreenDataResult,
  | "subtitle"
  | "tagNames"
  | "toastHostReference"
  | "totalCount"
  | "visibleColumnKeys"
  | "visibleColumns"
  | "visibleNotes"
>;

const { useScreenDeferredView, useScreenInputs, useScreenRouteState } =
    stateModule,
  { useScreenCounts, useScreenSlideshow, useScreenTagNames } = summaryModule,
  useScreenDataContext = function useScreenDataContext(): ScreenDataContext {
    const inputs = useScreenInputs(),
      routeState = useScreenRouteState(inputs),
      deferred = useScreenDeferredView(inputs, routeState),
      tagNames = useScreenTagNames(inputs.notes),
      counts = useScreenCounts(
        inputs,
        routeState,
        deferred.visibleNotes.length,
      ),
      slideshow = useScreenSlideshow(inputs, routeState, deferred);
    return { counts, deferred, inputs, routeState, slideshow, tagNames };
  },
  buildFirstScreenFields = function buildFirstScreenFields(
    context: ScreenDataContext,
  ): FirstScreenFields {
    return {
      canResetView:
        context.counts.hasActiveFilters ||
        context.routeState.route.sortKey !== undefined,
      collectionCount: context.counts.collectionCount,
      collectionOptions: context.counts.collectionOptions,
      collectionsError: context.inputs.collectionsError,
      conditions: context.routeState.route.conditions,
      confirm: context.inputs.confirm,
      confirmDialog: context.inputs.confirmDialog,
      confirmOpen: context.inputs.confirmOpen,
      creatingNote: context.inputs.creatingNote,
      deferredConditions: context.deferred.deferredConditions,
      displayError: context.slideshow.displayError,
      editingNote: context.inputs.editingNote,
    };
  },
  buildSecondScreenFields = function buildSecondScreenFields(
    context: ScreenDataContext,
  ): SecondScreenFields {
    return {
      editorDirtyReference: context.inputs.editorDirtyReference,
      handleEditorDirtyChange: context.inputs.handleEditorDirtyChange,
      hasActiveFilters: context.counts.hasActiveFilters,
      imagePreviewOpenReference: context.inputs.imagePreviewOpenReference,
      isEmptyLibrary: context.counts.isEmptyLibrary,
      isRowsPending: context.deferred.isRowsPending,
      lastVisibleDataColumnKey: context.slideshow.lastVisibleDataColumnKey,
    };
  },
  buildThirdScreenFields = function buildThirdScreenFields(
    context: ScreenDataContext,
  ): ThirdScreenFields {
    return {
      loading: context.slideshow.loading,
      notes: context.inputs.notes,
      previewKind: context.routeState.route.previewKind,
      refreshCollections: context.inputs.refreshCollections,
      reload: context.inputs.reload,
      route: context.routeState.route,
      searchColumns: context.routeState.columns.searchColumns,
    };
  },
  buildFourthScreenFields = function buildFourthScreenFields(
    context: ScreenDataContext,
  ): FourthScreenFields {
    return {
      selectedCollection: context.routeState.selection.selectedCollection,
      selectedCollectionId: context.routeState.selection.selectedCollectionId,
      setCreatingNote: context.inputs.setCreatingNote,
      setEditingNote: context.inputs.setEditingNote,
      setImagePreviewOpen: context.inputs.setImagePreviewOpen,
      setSavedSort: context.inputs.setSavedSort,
      setVisibleColumnKeys: context.inputs.setVisibleColumnKeys,
      slideshowActive: context.routeState.route.slideshowActive,
      slideshowIndex: context.slideshow.slideshowIndex,
      slideshowNotes: context.slideshow.slideshowNotes,
      slideshowOpen: context.slideshow.slideshowOpen,
      sortDirection: context.routeState.route.sortDirection,
      sortKey: context.routeState.route.sortKey,
    };
  },
  buildFifthScreenFields = function buildFifthScreenFields(
    context: ScreenDataContext,
  ): FifthScreenFields {
    return {
      subtitle: context.counts.subtitle,
      tagNames: context.tagNames,
      toastHostReference: context.inputs.toastHostReference,
      totalCount: context.counts.totalCount,
      visibleColumnKeys: context.inputs.visibleColumnKeys,
      visibleColumns: context.routeState.columns.visibleColumns,
      visibleNotes: context.deferred.visibleNotes,
    };
  },
  useAllNotesScreenData =
    function useAllNotesScreenData(): AllNotesScreenDataResult {
      const context = useScreenDataContext();
      return {
        ...buildFirstScreenFields(context),
        ...buildSecondScreenFields(context),
        ...buildThirdScreenFields(context),
        ...buildFourthScreenFields(context),
        ...buildFifthScreenFields(context),
      };
    },
  screenDataResultModule = { useAllNotesScreenData };

export default screenDataResultModule;
