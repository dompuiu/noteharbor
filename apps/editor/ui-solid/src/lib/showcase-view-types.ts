/* oxlint-disable eslint/capitalized-comments, unicorn-js/no-adjacent-block-comments -- The showcase-view-types module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import type {
  CardFilter,
  CardFilterOption,
  MeterAria,
} from "./showcase-screen";
import type { CatalogCounts } from "./showcase-tree";
import type DomainTypes from "../types/domain";
import type showcaseViewState from "./use-showcase-view-state";
/* jscpd:ignore-start */
import type { useNavigate } from "@solidjs/router";

interface UseShowcaseViewOptions {
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly loading: boolean;
  readonly cardFilter: CardFilter;
  readonly showcaseId: number;
  readonly showcaseName: string;
  readonly sectionRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly setAnnouncement: (message: string) => void;
}

interface ShowcaseLocationView {
  readonly hash: string;
  readonly pathname: string;
  readonly search: string;
}

interface ShowcaseViewDisplayFields {
  readonly activeFilter: CardFilterOption;
  readonly announcedCount: number;
  readonly displayNode: DomainTypes.ShowcaseNode | undefined;
  readonly displayPath: readonly DomainTypes.ShowcaseNode[];
  readonly filterActive: boolean;
  readonly filterEmpty: boolean;
  readonly filteredDisplayChildren: readonly DomainTypes.ShowcaseNode[];
  readonly isRootExpanded: boolean;
}

interface ShowcaseViewMetricFields {
  readonly levelTotals: CatalogCounts;
  readonly meterAria: MeterAria;
  readonly navigateTo: (targetIndex: number) => void;
  readonly openNode: (node: DomainTypes.ShowcaseNode | undefined) => void;
  readonly ownedPercent: number;
  readonly urlDrillIds: readonly number[];
}

interface UseShowcaseViewResult
  extends ShowcaseViewDisplayFields, ShowcaseViewMetricFields {}

type ShowcaseViewDerived = ReturnType<
  typeof showcaseViewState.resolveViewDerived
>;

interface ShowcaseViewContext {
  readonly derived: ShowcaseViewDerived;
  readonly drillKey: string;
  readonly location: ShowcaseLocationView;
  readonly navigate: ReturnType<typeof useNavigate>;
  readonly options: Readonly<UseShowcaseViewOptions>;
  readonly restoreFocusReference: LockedReferenceObject<number | undefined>;
}

export default interface ShowcaseViewTypes {
  readonly ShowcaseLocationView: ShowcaseLocationView;
  readonly ShowcaseViewContext: ShowcaseViewContext;
  readonly ShowcaseViewDerived: ShowcaseViewDerived;
  readonly ShowcaseViewDisplayFields: ShowcaseViewDisplayFields;
  readonly ShowcaseViewMetricFields: ShowcaseViewMetricFields;
  readonly UseShowcaseViewOptions: UseShowcaseViewOptions;
  readonly UseShowcaseViewResult: UseShowcaseViewResult;
}
/* jscpd:ignore-end */
