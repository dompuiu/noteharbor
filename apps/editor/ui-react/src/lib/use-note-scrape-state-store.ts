"use no memo";

import type {
  ConflictDecision,
  ScrapeConflict,
  ScrapeProgress,
  ScrapeSummary,
} from "./note-scrape";
import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import noteScrapeHelpersModule from "./note-scrape-helpers";

interface ScrapeToastState {
  readonly scrapeToast: string | undefined;
  readonly scraping: boolean;
  readonly setScrapeToast: Dispatch<SetStateAction<string | undefined>>;
  readonly setScraping: Dispatch<SetStateAction<boolean>>;
  readonly showScrapeToast: (message: string) => void;
}

interface ScrapeDetailsState {
  readonly scrapeDetails: DomainTypes.JsonValue | undefined;
  readonly scrapeProgress: ScrapeProgress;
  readonly setScrapeDetails: Dispatch<
    SetStateAction<DomainTypes.JsonValue | undefined>
  >;
  readonly setScrapeProgress: Dispatch<SetStateAction<ScrapeProgress>>;
}

interface ScrapeSummaryState {
  readonly scrapeSummary: ScrapeSummary | undefined;
  readonly scrapeUndo: Readonly<Record<string, string>> | undefined;
  readonly setScrapeSummary: Dispatch<
    SetStateAction<ScrapeSummary | undefined>
  >;
  readonly setScrapeUndo: Dispatch<
    SetStateAction<Readonly<Record<string, string>> | undefined>
  >;
}

interface ScrapeConflictState {
  readonly scrapeConflictOverlayOpen: boolean;
  readonly scrapeConflictSelections: Readonly<Record<string, ConflictDecision>>;
  readonly scrapeConflicts: readonly ScrapeConflict[];
  readonly setScrapeConflictOverlayOpen: Dispatch<SetStateAction<boolean>>;
  readonly setScrapeConflictSelections: Dispatch<
    SetStateAction<Readonly<Record<string, ConflictDecision>>>
  >;
  readonly setScrapeConflicts: Dispatch<
    SetStateAction<readonly ScrapeConflict[]>
  >;
}

type SetScrapeToast = Dispatch<SetStateAction<string | undefined>>;
type ScrapeToastTimer = LockedReferenceObject<
  Readonly<ReturnType<typeof setTimeout>> | undefined
>;

const { SCRAPE_TOAST_MS } = noteScrapeHelpersModule,
  scheduleScrapeToastClear = function scheduleScrapeToastClear(
    setScrapeToast: SetScrapeToast,
    scrapeToastTimer: ScrapeToastTimer,
  ): void {
    const timer = setTimeout(() => {
      setScrapeToast(undefined);
    }, SCRAPE_TOAST_MS);
    Reflect.set(scrapeToastTimer, "current", timer);
  },
  useScrapeToastCleanup = function useScrapeToastCleanup(
    scrapeToastTimer: ScrapeToastTimer,
  ): void {
    useEffect(() => {
      const returnValue = (): void => {
        const activeTimer = scrapeToastTimer.current;
        if (activeTimer) {
          clearTimeout(activeTimer);
        }
      };
      return returnValue;
    }, [scrapeToastTimer]);
  },
  useShowScrapeToast = function useShowScrapeToast(
    setScrapeToast: SetScrapeToast,
  ): (message: string) => void {
    const scrapeToastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
      undefined,
    );
    useScrapeToastCleanup(scrapeToastTimer);
    return function showScrapeToast(message: string): void {
      const activeTimer = scrapeToastTimer.current;
      if (activeTimer) {
        clearTimeout(activeTimer);
      }
      setScrapeToast(message);
      scheduleScrapeToastClear(setScrapeToast, scrapeToastTimer);
    };
  },
  useScrapeToastState = function useScrapeToastState(): ScrapeToastState {
    const [scraping, setScraping] = useState(false),
      [scrapeToast, setScrapeToast] = useState<string | undefined>(),
      showScrapeToast = useShowScrapeToast(setScrapeToast);
    return {
      scrapeToast,
      scraping,
      setScrapeToast,
      setScraping,
      showScrapeToast,
    };
  },
  useScrapeDetailsState = function useScrapeDetailsState(): ScrapeDetailsState {
    const [scrapeDetails, setScrapeDetails] = useState<
        DomainTypes.JsonValue | undefined
      >(),
      [scrapeProgress, setScrapeProgress] = useState<ScrapeProgress>({
        count: 0,
        source: "",
      });
    return {
      scrapeDetails,
      scrapeProgress,
      setScrapeDetails,
      setScrapeProgress,
    };
  },
  useScrapeSummaryState = function useScrapeSummaryState(): ScrapeSummaryState {
    const [scrapeSummary, setScrapeSummary] = useState<
        ScrapeSummary | undefined
      >(),
      [scrapeUndo, setScrapeUndo] = useState<
        Readonly<Record<string, string>> | undefined
      >();
    return {
      scrapeSummary,
      scrapeUndo,
      setScrapeSummary,
      setScrapeUndo,
    };
  },
  useScrapeConflictState =
    function useScrapeConflictState(): ScrapeConflictState {
      const [scrapeConflicts, setScrapeConflicts] = useState<
          readonly ScrapeConflict[]
        >([]),
        [scrapeConflictSelections, setScrapeConflictSelections] = useState<
          Readonly<Record<string, ConflictDecision>>
        >({}),
        [scrapeConflictOverlayOpen, setScrapeConflictOverlayOpen] =
          useState(false);
      return {
        scrapeConflictOverlayOpen,
        scrapeConflictSelections,
        scrapeConflicts,
        setScrapeConflictOverlayOpen,
        setScrapeConflictSelections,
        setScrapeConflicts,
      };
    },
  useNoteScrapeStateStoreModule = {
    useScrapeConflictState,
    useScrapeDetailsState,
    useScrapeSummaryState,
    useScrapeToastState,
  };

export default useNoteScrapeStateStoreModule;
