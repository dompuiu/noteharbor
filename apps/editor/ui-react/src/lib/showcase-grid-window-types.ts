import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import type ShowcaseGridLayoutTypes from "./showcase-grid-layout-types";

type GridWindowState = ShowcaseGridLayoutTypes["WindowState"];
type ScrollerReference = LockedReferenceObject<LockedHTMLElement | undefined>;

interface WindowHeights {
  readonly clear: () => void;
  readonly get: (row: number) => number | undefined;
  readonly set: (row: number, height: number) => unknown;
  readonly size: number;
  readonly values: () => IterableIterator<number>;
}

interface GridWindowMeasurements {
  readonly columns: LockedReferenceObject<number>;
  readonly defaultHeight: LockedReferenceObject<number>;
  readonly gap: LockedReferenceObject<number>;
  readonly geometryReady: LockedReferenceObject<boolean>;
  readonly heights: WindowHeights;
  readonly items: LockedReferenceObject<
    readonly DomainTypes.ShowcaseNode[] | undefined
  >;
  readonly layoutKey: LockedReferenceObject<string>;
  readonly scroller: ScrollerReference;
}

interface PendingFocus {
  readonly index: number;
  readonly selector: string;
}

interface GridReference {
  readonly gridReference: LockedReferenceObject<LockedHTMLElement | undefined>;
}

interface RevealContext extends GridReference {
  readonly items: readonly DomainTypes.ShowcaseNode[];
  readonly measurements: LockedReferenceObject<GridWindowMeasurements>;
  readonly pendingFocus: LockedReferenceObject<PendingFocus | undefined>;
  readonly setWindow: Dispatch<SetStateAction<GridWindowState>>;
}

interface UseShowcaseGridWindowOptions extends GridReference {
  readonly isEnabled: boolean;
  readonly items: readonly DomainTypes.ShowcaseNode[];
  readonly layoutKey: string;
}

interface GridWindowSyncOptions extends GridReference {
  readonly currentWindow: GridWindowState;
  readonly isEnabled: boolean;
  readonly itemCount: number;
  readonly items: readonly DomainTypes.ShowcaseNode[];
  readonly layoutKey: string;
  readonly measurements: LockedReferenceObject<GridWindowMeasurements>;
  readonly pendingFocus: LockedReferenceObject<PendingFocus | undefined>;
  readonly setWindow: Dispatch<SetStateAction<GridWindowState>>;
}

interface GridWindowModel {
  readonly gridWindow: GridWindowState;
  readonly measurements: LockedReferenceObject<GridWindowMeasurements>;
  readonly pendingFocus: LockedReferenceObject<PendingFocus | undefined>;
  readonly setGridWindow: Dispatch<SetStateAction<GridWindowState>>;
}

interface GridControllerOptions extends RevealContext {
  readonly grid: LockedHTMLElement;
}

export default interface ShowcaseGridWindowTypes {
  readonly GridWindowState: GridWindowState;
  readonly WindowHeights: WindowHeights;
  readonly GridWindowMeasurements: GridWindowMeasurements;
  readonly PendingFocus: PendingFocus;
  readonly RevealContext: RevealContext;
  readonly UseShowcaseGridWindowOptions: UseShowcaseGridWindowOptions;
  readonly GridWindowSyncOptions: GridWindowSyncOptions;
  readonly GridWindowModel: GridWindowModel;
  readonly GridControllerOptions: GridControllerOptions;
}
