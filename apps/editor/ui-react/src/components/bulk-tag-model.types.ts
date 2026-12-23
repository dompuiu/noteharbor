interface TagUnionRow {
  readonly key: string;
  readonly name: string;
  readonly count: number;
}

interface BulkTagRowProperties {
  readonly onStageRemoval: (key: string) => void;
  readonly onUnstageRemoval: (key: string) => void;
  readonly row: TagUnionRow;
  readonly selectedCount: number;
  readonly staged: boolean;
}

interface BulkTagListSectionProperties {
  readonly onStageRemoval: (key: string) => void;
  readonly onUnstageRemoval: (key: string) => void;
  readonly rows: readonly TagUnionRow[];
  readonly selectedCount: number;
  readonly stagedRemove: readonly string[];
}

export default interface BulkTagTypes {
  readonly bulkTagListSectionProperties: BulkTagListSectionProperties;
  readonly bulkTagRowProperties: BulkTagRowProperties;
  readonly tagUnionRow: TagUnionRow;
}
