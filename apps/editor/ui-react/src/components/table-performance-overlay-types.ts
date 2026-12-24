interface CommitBurst {
  readonly duration: number;
  readonly lastCommitAt: number;
  readonly rowIds: Readonly<Set<number>>;
}

interface CommitBurstUpdate {
  readonly actualDuration: number;
  readonly burstRef: LockedReferenceObject<CommitBurst | undefined>;
  readonly renderedRowIds: readonly number[];
}

interface CommitUpdateOptions {
  readonly actualDuration: number;
  readonly renderedRowIds: readonly number[];
}

interface TableCommitMeasure {
  readonly actualDuration: number;
  readonly baseDuration: number;
  readonly id: string;
  readonly phase: "mount" | "update" | "nested-update";
  readonly rows: number;
  readonly startTime: number;
}

type ProfilerArguments = readonly [
  id: string,
  phase: "mount" | "update" | "nested-update",
  actualDuration: number,
  baseDuration: number,
  startTime: number,
];

interface ProfilerFields {
  readonly actualDuration: number;
  readonly baseDuration: number;
  readonly id: string;
  readonly phase: "mount" | "update" | "nested-update";
  readonly startTime: number;
}

interface PerformanceContext {
  readonly burstReference: LockedReferenceObject<CommitBurst | undefined>;
  readonly durationReference: LockedReferenceObject<LockedHTMLSpanElement | null>;
  readonly latestReference: LockedReferenceObject<{
    readonly duration: string;
    readonly rows: string;
  }>;
  readonly rows: Readonly<Set<number>>;
  readonly rowsReference: LockedReferenceObject<LockedHTMLSpanElement | null>;
}

interface PerformanceModel {
  readonly context: PerformanceContext;
  readonly handleProfilerRender: (...arguments_: ProfilerArguments) => void;
}

interface TablePerformanceOverlayProperties {
  readonly children: LockedReactNode;
}

interface PerformanceMetricProperties {
  readonly elementClass: string;
  readonly reference: LockedReferenceObject<LockedHTMLSpanElement | null>;
  readonly value: string;
}

interface PerformanceMetricContextProperties {
  readonly context: PerformanceContext;
}

type PerformanceGlobal = typeof globalThis & {
  readonly __noteHarborPerformanceRows?: Readonly<Set<number>>;
};

export default interface TablePerformanceOverlayTypes {
  readonly CommitBurst: CommitBurst;
  readonly CommitBurstUpdate: CommitBurstUpdate;
  readonly CommitUpdateOptions: CommitUpdateOptions;
  readonly TableCommitMeasure: TableCommitMeasure;
  readonly ProfilerArguments: ProfilerArguments;
  readonly ProfilerFields: ProfilerFields;
  readonly PerformanceContext: PerformanceContext;
  readonly PerformanceModel: PerformanceModel;
  readonly TablePerformanceOverlayProperties: TablePerformanceOverlayProperties;
  readonly PerformanceMetricProperties: PerformanceMetricProperties;
  readonly PerformanceMetricContextProperties: PerformanceMetricContextProperties;
  readonly PerformanceGlobal: PerformanceGlobal;
}
