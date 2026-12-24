import type {
  ConflictDecision,
  ScrapeSummary,
} from "../../src/lib/note-scrape";
import type { Dispatch, SetStateAction } from "react";
import type { Mock } from "vitest";
import type { NoteFormState } from "../../src/lib/note-form";
import type useNoteScrape from "../../src/lib/use-note-scrape";

interface ConflictSelectionTarget {
  readonly handleApplyScrapeConflictSelections: () => void;
  readonly handleKeepAllScrapedConflictsCurrent: () => void;
  readonly handleScrapeConflictSelection: (
    fieldName: string,
    decision: ConflictDecision,
  ) => void;
  readonly handleUseAllScrapedConflicts: () => void;
  readonly scrapeConflictOverlayOpen: boolean;
  readonly scrapeConflictSelections: Readonly<Record<string, ConflictDecision>>;
  readonly scrapeSummary: ScrapeSummary | undefined;
}

interface ScrapeSetup {
  formRef: { current: NoteFormState };
  result: { current: ReturnType<typeof useNoteScrape> };
  setForm: Mock<
    (updater: NoteFormState | ((value: NoteFormState) => NoteFormState)) => void
  >;
  setPendingScrapedImages: Mock;
  unmount: () => void;
}

interface ScrapeMockState {
  readonly bridge: Readonly<Record<string, unknown>> | undefined;
  readonly desktop: boolean;
}

interface ScrapePreviewData {
  readonly images: readonly {
    readonly sourceUrl: string;
    readonly type: string;
    readonly variant: string;
  }[];
  readonly scraped_data: {
    readonly denomination: string;
    readonly issue_date: string;
    readonly serial: string;
  };
}

interface ScrapeSupportOptions {
  readonly api: {
    readonly scrapePreview: {
      readonly mockResolvedValueOnce: (
        value: Readonly<ScrapePreviewData>,
      ) => void;
    };
  };
  readonly state: ScrapeMockState;
}

interface ToastExpectation {
  readonly bridge: Readonly<NonNullable<ScrapeMockState["bridge"]>>;
  readonly expectedToast: string;
  readonly isUnmount?: boolean;
}

interface ConcurrentStatus {
  readonly resolve: (value: Readonly<{ readonly available: boolean }>) => void;
}

type PendingImagesMock = Mock<
  Dispatch<SetStateAction<Readonly<Record<string, string | undefined>>>>
>;

interface ScrapeSupport {
  readonly exerciseConflictSelectionActions: (
    result: Readonly<{ readonly current: ConflictSelectionTarget }>,
  ) => void;
  readonly exerciseConcurrentScrapes: (
    status: Readonly<ConcurrentStatus>,
  ) => Promise<void>;
  readonly expectScrapeToastForBridge: (
    bridge: Readonly<NonNullable<ScrapeMockState["bridge"]>>,
    expectedToast: string,
    isUnmount?: boolean,
  ) => Promise<void>;
  readonly openConflictScrape: () => Promise<
    Pick<ScrapeSetup, "result" | "setPendingScrapedImages">
  >;
  readonly runAutoPopulate: () => Promise<ScrapeSetup>;
  readonly setup: (form?: Readonly<Partial<NoteFormState>>) => ScrapeSetup;
  readonly setupTest: () => void;
}

export default interface UseNoteScrapeSupportTypes {
  readonly ConcurrentStatus: ConcurrentStatus;
  readonly ConflictSelectionTarget: ConflictSelectionTarget;
  readonly PendingImagesMock: PendingImagesMock;
  readonly ScrapeMockState: ScrapeMockState;
  readonly ScrapePreviewData: ScrapePreviewData;
  readonly ScrapeSetup: ScrapeSetup;
  readonly ScrapeSupport: ScrapeSupport;
  readonly ScrapeSupportOptions: ScrapeSupportOptions;
  readonly ToastExpectation: ToastExpectation;
}
