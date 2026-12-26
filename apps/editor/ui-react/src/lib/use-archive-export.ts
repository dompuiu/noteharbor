"use no memo";

import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../types/domain";
import archiveExportRunModule from "./archive-export-run";
import archiveExportSelectionModule from "./archive-export-selection";

// What the result card reports: the exported file, where the desktop shell
// Saved it, and what the export left out.
interface ArchiveResult {
  readonly exported?: string;
  readonly path?: string;
  readonly selectedCount?: number;
  readonly selectedShowcaseCount?: number;
  readonly omittedShowcases?: readonly string[];
}

interface UseArchiveExportOptions {
  readonly collections: readonly DomainTypes.Collection[];
  readonly showcases: readonly DomainTypes.Showcase[];
  readonly isBusy: boolean;
  readonly busyMessage: string;
  readonly onClearResult: () => void;
  readonly onExported: (result: ArchiveResult) => void;
  /** The screen owns the transfer flags so its operation poll can follow them. */
  readonly setExportingArchive: (isExporting: boolean) => void;
  readonly setError: (message: string) => void;
  readonly exportingArchive: boolean;
}

interface ArchiveExportSelectionState {
  readonly blockedExportMessage: string;
  readonly exportingArchive: boolean;
  readonly handleCollectionToggle: (
    collectionId: number,
    isChecked: boolean,
  ) => void;
  readonly handleShowcaseToggle: (
    showcaseId: number,
    isChecked: boolean,
  ) => void;
  readonly isExportBlocked: boolean;
  readonly runExport: () => Promise<void>;
  readonly selectedExportCollectionIds: readonly number[];
  readonly selectedExportShowcaseIds: readonly number[];
  readonly summary: string;
}

interface ArchiveExportControls {
  readonly blockedExportMessage: string;
  readonly handleCollectionToggle: (
    collectionId: number,
    isChecked: boolean,
  ) => void;
  readonly handleShowcaseToggle: (
    showcaseId: number,
    isChecked: boolean,
  ) => void;
  readonly isExportBlocked: boolean;
  readonly runExport: () => Promise<void>;
}

interface ArchiveExportBlocker {
  readonly blockedExportMessage: string;
  readonly isExportBlocked: boolean;
}

interface ArchiveSelectionController {
  readonly selectedExportCollectionIds: readonly number[];
  readonly selectedExportShowcaseIds: readonly number[];
  readonly setSelectedExportCollectionIds: Dispatch<
    SetStateAction<readonly number[]>
  >;
  readonly setSelectedExportShowcaseIds: Dispatch<
    SetStateAction<readonly number[]>
  >;
}

interface ArchiveSelectionMaps {
  readonly collectionNameById: Readonly<Map<number, string>>;
  readonly requiredCollectionIdsByShowcaseId: Readonly<
    Map<number, readonly number[]>
  >;
}

interface ArchiveSelectionContext {
  readonly collectionNameById: Readonly<Map<number, string>>;
  readonly requiredCollectionIdsByShowcaseId: Readonly<
    Map<number, readonly number[]>
  >;
  readonly selectedExportCollectionIds: readonly number[];
  readonly selectedExportShowcaseIds: readonly number[];
  readonly showcases: readonly DomainTypes.Showcase[];
}

const { runArchiveExport } = archiveExportRunModule,
  {
    applyShowcaseToggle,
    blockedExportState,
    toggleSelectedId,
    useRetainedIds,
  } = archiveExportSelectionModule,
  collectionNameEntry = function collectionNameEntry(
    collection: DomainTypes.Collection,
  ): readonly [number, string] {
    return [collection.id, collection.name];
  },
  collectionNamesById = function collectionNamesById(
    collections: readonly DomainTypes.Collection[],
  ): Map<number, string> {
    return new Map(
      collections.map((collection) => collectionNameEntry(collection)),
    );
  },
  showcaseRequiredIdsEntry = function showcaseRequiredIdsEntry(
    showcase: DomainTypes.Showcase,
  ): readonly [number, readonly number[]] {
    return [
      showcase.id,
      showcase.required_collection_ids
        .map(Number)
        .filter((id) => Number.isInteger(id) && id > 0),
    ];
  },
  requiredCollectionIdsByShowcase = function requiredCollectionIdsByShowcase(
    showcases: readonly DomainTypes.Showcase[],
  ): Map<number, readonly number[]> {
    return new Map(
      showcases.map((showcase) => showcaseRequiredIdsEntry(showcase)),
    );
  },
  archiveSelectionMaps = function archiveSelectionMaps(
    options: UseArchiveExportOptions,
  ): ArchiveSelectionMaps {
    return {
      collectionNameById: collectionNamesById(options.collections),
      requiredCollectionIdsByShowcaseId: requiredCollectionIdsByShowcase(
        options.showcases,
      ),
    };
  },
  archiveSelectionContext = function archiveSelectionContext(
    options: UseArchiveExportOptions,
    maps: ArchiveSelectionMaps,
    selection: ArchiveSelectionController,
  ): ArchiveSelectionContext {
    return {
      collectionNameById: maps.collectionNameById,
      requiredCollectionIdsByShowcaseId: maps.requiredCollectionIdsByShowcaseId,
      selectedExportCollectionIds: selection.selectedExportCollectionIds,
      selectedExportShowcaseIds: selection.selectedExportShowcaseIds,
      showcases: options.showcases,
    };
  },
  createCollectionToggle = function createCollectionToggle(
    selection: ArchiveSelectionController,
  ): (collectionId: number, isChecked: boolean) => void {
    return (collectionId: number, isChecked: boolean): void => {
      toggleSelectedId(
        selection.setSelectedExportCollectionIds,
        collectionId,
        isChecked,
      );
    };
  },
  createShowcaseToggle = function createShowcaseToggle(
    maps: ArchiveSelectionMaps,
    selection: ArchiveSelectionController,
  ): (showcaseId: number, isChecked: boolean) => void {
    return (showcaseId: number, isChecked: boolean): void => {
      const { requiredCollectionIdsByShowcaseId } = maps,
        { setSelectedExportCollectionIds, setSelectedExportShowcaseIds } =
          selection;

      applyShowcaseToggle({
        checked: isChecked,
        requiredCollectionIdsByShowcaseId,
        setSelectedExportCollectionIds,
        setSelectedExportShowcaseIds,
        showcaseId,
      });
    };
  },
  createExportRunner = function createExportRunner(
    options: UseArchiveExportOptions,
    selection: ArchiveSelectionController,
    blocker: ArchiveExportBlocker,
  ): () => Promise<void> {
    return async function runExport(): Promise<void> {
      await runArchiveExport({
        blockedExportMessage: blocker.blockedExportMessage,
        busyMessage: options.busyMessage,
        isBusy: options.isBusy,
        isExportBlocked: blocker.isExportBlocked,
        onClearResult: options.onClearResult,
        onExported: options.onExported,
        selectedExportCollectionIds: selection.selectedExportCollectionIds,
        selectedExportShowcaseIds: selection.selectedExportShowcaseIds,
        setError: options.setError,
        setExportingArchive: options.setExportingArchive,
      });
    };
  },
  archiveExportSummary = function archiveExportSummary(
    options: UseArchiveExportOptions,
    selection: ArchiveSelectionController,
  ): string {
    return `${selection.selectedExportCollectionIds.length} of ${options.collections.length} collections · ${selection.selectedExportShowcaseIds.length} of ${options.showcases.length} showcases`;
  },
  useArchiveExportSelection = function useArchiveExportSelection(
    options: UseArchiveExportOptions,
  ): ArchiveSelectionController {
    const [selectedExportCollectionIds, setSelectedExportCollectionIds] =
        useRetainedIds(options.collections),
      [selectedExportShowcaseIds, setSelectedExportShowcaseIds] =
        useRetainedIds(options.showcases);

    return {
      selectedExportCollectionIds,
      selectedExportShowcaseIds,
      setSelectedExportCollectionIds,
      setSelectedExportShowcaseIds,
    };
  },
  useArchiveExportControls = function useArchiveExportControls(
    options: UseArchiveExportOptions,
    selection: ArchiveSelectionController,
  ): ArchiveExportControls {
    const maps = archiveSelectionMaps(options),
      context = archiveSelectionContext(options, maps, selection),
      { blockedExportMessage, isExportBlocked } = blockedExportState(context),
      blocker = { blockedExportMessage, isExportBlocked };

    return {
      blockedExportMessage,
      handleCollectionToggle: createCollectionToggle(selection),
      handleShowcaseToggle: createShowcaseToggle(maps, selection),
      isExportBlocked,
      runExport: createExportRunner(options, selection, blocker),
    };
  },
  // The export half of the Import screen. It owns which collections and
  // Showcases travel in the archive, the rule that a selected showcase pulls in
  // The collections it needs, and the confirmed export itself. The screen owns
  // The error line and the result card.
  useArchiveExport = function useArchiveExport(
    options: UseArchiveExportOptions,
  ): ArchiveExportSelectionState {
    const selection = useArchiveExportSelection(options),
      controls = useArchiveExportControls(options, selection);

    return {
      ...controls,
      exportingArchive: options.exportingArchive,
      selectedExportCollectionIds: selection.selectedExportCollectionIds,
      selectedExportShowcaseIds: selection.selectedExportShowcaseIds,
      summary: archiveExportSummary(options, selection),
    };
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { ArchiveResult };

export default useArchiveExport;
