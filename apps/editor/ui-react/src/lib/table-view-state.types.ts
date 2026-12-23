import type DomainTypes from "../types/domain";

export default interface TableView {
  readonly sortKey: string | undefined;
  readonly sortDirection: DomainTypes.SortDirection;
  readonly visibleColumnKeys: readonly string[];
}
