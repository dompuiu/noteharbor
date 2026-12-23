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

const { runArchiveExport } = archiveExportRunModule,
  {
    applyShowcaseToggle,
    blockedExportState,
    toggleSelectedId,
    useRetainedIds,
  } = archiveExportSelectionModule,
  // The export half of the Import screen. It owns which collections and
  // Showcases travel in the archive, the rule that a selected showcase pulls in
  // The collections it needs, and the confirmed export itself. The screen owns
  // The error line and the result card.
  useArchiveExport = function useArchiveExport({
    collections,
    showcases,
    isBusy,
    busyMessage,
    exportingArchive,
    onClearResult,
    onExported,
    setError,
    setExportingArchive,
  }: UseArchiveExportOptions): {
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
  } {
    const [selectedExportCollectionIds, setSelectedExportCollectionIds] =
        useRetainedIds(collections),
      [selectedExportShowcaseIds, setSelectedExportShowcaseIds] =
        useRetainedIds(showcases),
      // The collections each selected showcase needs to work. Selecting a
      // Showcase auto-selects its collections; deselecting a needed collection
      // While the showcase stays selected blocks the export below.
      requiredCollectionIdsByShowcaseId = new Map(
        showcases.map((showcase) => {
          const returnValue: [number, number[]] = [
            showcase.id,
            showcase.required_collection_ids
              .map(Number)
              .filter((id) => Number.isInteger(id) && id > 0),
          ];
          return returnValue;
        }),
      ),
      collectionNameById = new Map(
        collections.map((collection) => {
          const returnValue: [number, string] = [
            collection.id,
            collection.name,
          ];
          return returnValue;
        }),
      ),
      selectionContext = {
        collectionNameById,
        requiredCollectionIdsByShowcaseId,
        selectedExportCollectionIds,
        selectedExportShowcaseIds,
        showcases,
      },
      { blockedExportMessage, isExportBlocked } =
        blockedExportState(selectionContext),
      handleCollectionToggle = function handleCollectionToggle(
        collectionId: number,
        isChecked: boolean,
      ): void {
        toggleSelectedId(
          setSelectedExportCollectionIds,
          collectionId,
          isChecked,
        );
      },
      handleShowcaseToggle = function handleShowcaseToggle(
        showcaseId: number,
        isChecked: boolean,
      ): void {
        applyShowcaseToggle({
          checked: isChecked,
          requiredCollectionIdsByShowcaseId,
          setSelectedExportCollectionIds,
          setSelectedExportShowcaseIds,
          showcaseId,
        });
      },
      runExport = async function runExport(): Promise<void> {
        await runArchiveExport({
          blockedExportMessage,
          busyMessage,
          isBusy,
          isExportBlocked,
          onClearResult,
          onExported,
          selectedExportCollectionIds,
          selectedExportShowcaseIds,
          setError,
          setExportingArchive,
        });
      };

    return {
      blockedExportMessage,
      exportingArchive,
      handleCollectionToggle,
      handleShowcaseToggle,
      isExportBlocked,
      runExport,
      selectedExportCollectionIds,
      selectedExportShowcaseIds,
      summary: `${selectedExportCollectionIds.length} of ${collections.length} collections · ${selectedExportShowcaseIds.length} of ${showcases.length} showcases`,
    };
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { ArchiveResult };

export default useArchiveExport;
