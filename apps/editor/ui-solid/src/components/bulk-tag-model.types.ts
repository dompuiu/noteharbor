interface TagUnionRow {
  readonly name: string;
  readonly count: number;
  readonly key: string;
}

interface BulkTagRowProperties {
  readonly row: TagUnionRow;
  readonly staged: boolean;
  readonly selectedCount: number;
  readonly onUnstageRemoval: (key: string) => void;
  readonly onStageRemoval: (key: string) => void;
}

interface BulkTagListSectionProperties {
  readonly stagedRemove: readonly string[];
  readonly selectedCount: number;
  readonly rows: readonly TagUnionRow[];
  readonly onUnstageRemoval: (key: string) => void;
  readonly onStageRemoval: (key: string) => void;
}

export default interface BulkTagTypes {
  readonly tagUnionRow: TagUnionRow;
  readonly bulkTagRowProperties: BulkTagRowProperties;
  readonly bulkTagListSectionProperties: BulkTagListSectionProperties;
}
