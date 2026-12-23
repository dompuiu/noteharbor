import type DomainTypes from "../types/domain";

type TableRouteKind = "table" | "create" | "edit" | "slideshow";

export default interface TableRouteShape {
  readonly afterId: number | undefined;
  readonly beforeId: number | undefined;
  readonly kind: TableRouteKind;
  readonly noteId: number | undefined;
  readonly overlayCreate: boolean;
  readonly overlayEdit: boolean;
  readonly previewKind: string | undefined;
  readonly slideshowCollectionId: number | undefined;
  readonly slideshowConditions:
    | readonly DomainTypes.FilterCondition[]
    | undefined;
  readonly slideshowFilters: Readonly<Record<string, string>> | undefined;
  readonly slideshowQuery: string | undefined;
  readonly slideshowSortDirection: DomainTypes.SortDirection | undefined;
  readonly slideshowSortKey: string | undefined;
}
