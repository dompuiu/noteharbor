import { useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import { exportArchive } from "./api";
import { exportedPath } from "./archiveFiles";
import { errorMessage } from "./errors";
import type { Collection, Showcase } from "../types/domain";

// What the result card reports: the exported file, where the desktop shell
// Saved it, and what the export left out.
export interface ArchiveResult {
  exported?: string;
  path?: string;
  selectedCount?: number;
  selectedShowcaseCount?: number;
  omittedShowcases?: string[];
}

interface UseArchiveExportOptions {
  collections: Collection[];
  showcases: Showcase[];
  isBusy: boolean;
  busyMessage: string;
  onClearResult: () => void;
  onExported: (result: ArchiveResult) => void;
  /** The screen owns the transfer flags so its operation poll can follow them. */
  setExportingArchive: (exporting: boolean) => void;
  setError: (message: string) => void;
  exportingArchive: boolean;
}

// Keep a selection in step with the records the screen currently has: drop
// Ids that vanished, keep the caller's array when nothing changed, and select
// Everything when the last selected id went away.
let retainIds = function retainIds(
    validIds: number[],
    current: number[],
  ): number[] {
    const currentSet = new Set(current),
      retained = validIds.filter((id) => currentSet.has(id));

    if (retained.length === 0) {
      return validIds;
    }

    if (
      retained.length === current.length &&
      retained.every((id, index) => id === current[index])
    ) {
      return current;
    }

    return retained;
  },
  usableIds = function usableIds(records: { id: number | string }[]): number[] {
    return records
      .map((record) => Number(record.id))
      .filter((id) => Number.isInteger(id) && id > 0);
  },
  // Tracks a selection against the records the screen currently has, dropping
  // Ids that vanished during render instead of in an effect.
  useRetainedIds = function useRetainedIds(
    records: {
      id: number | string;
    }[],
  ): [number[], Dispatch<SetStateAction<number[]>>] {
    const [selectedIds, setSelectedIds] = useState<number[]>([]),
      usableIdsNow = usableIds(records),
      usableKey = usableIdsNow.join(","),
      [previousKey, setPreviousKey] = useState<string | null>(null);
    if (previousKey !== usableKey) {
      setPreviousKey(usableKey);
      setSelectedIds((current) => retainIds(usableIdsNow, current));
    }

    return [selectedIds, setSelectedIds];
  };

// The export half of the Import screen. It owns which collections and
// Showcases travel in the archive, the rule that a selected showcase pulls in
// The collections it needs, and the confirmed export itself. The screen owns
// The error line and the result card.
export const useArchiveExport = function useArchiveExport({
  collections,
  showcases,
  isBusy,
  busyMessage,
  exportingArchive,
  onClearResult,
  onExported,
  setError,
  setExportingArchive,
}: UseArchiveExportOptions) {
  const [selectedExportCollectionIds, setSelectedExportCollectionIds] =
      useRetainedIds(collections),
    [selectedExportShowcaseIds, setSelectedExportShowcaseIds] =
      useRetainedIds(showcases),
    // The collections each selected showcase needs to work. Selecting a
    // Showcase auto-selects its collections; deselecting a needed collection
    // While the showcase stays selected blocks the export below.
    requiredCollectionIdsByShowcaseId = new Map(
      showcases.map((showcase) => [
        Number(showcase.id),
        showcase.required_collection_ids
          .map(Number)
          .filter((id) => Number.isInteger(id) && id > 0),
      ]),
    ),
    collectionNameById = new Map(
      collections.map((collection) => [Number(collection.id), collection.name]),
    );

  // The collections a selected showcase still misses, with their names.
  let missingCollections = function missingCollections(
    showcaseId: number,
  ): number[] {
    return (requiredCollectionIdsByShowcaseId.get(showcaseId) ?? []).filter(
      (id) => !selectedExportCollectionIds.includes(id),
    );
  };

  {
    const blockedShowcases = showcases.filter(
        (showcase) =>
          selectedExportShowcaseIds.includes(Number(showcase.id)) &&
          missingCollections(Number(showcase.id)).length > 0,
      ),
      blockedMessages = blockedShowcases.map((showcase) => {
        const missing = missingCollections(Number(showcase.id))
          .map((id) => collectionNameById.get(id) ?? `#${id}`)
          .map((name) => `"${name}"`);

        return `Showcase "${showcase.name}" needs ${missing.join(", ")}`;
      }),
      isExportBlocked = blockedMessages.length > 0;
    let blockedExportMessage,
      handleCollectionToggle,
      handleShowcaseToggle,
      runExport;
    if (isExportBlocked) {
      blockedExportMessage = `${blockedMessages.join("; ")}. Select the missing collections or deselect the showcase.`;
    } else {
      blockedExportMessage = "";
    }

    handleCollectionToggle = function handleCollectionToggle(
      collectionId: number,
      checked: boolean,
    ) {
      setSelectedExportCollectionIds((current) => {
        if (checked) {
          if (current.includes(collectionId)) {
            return current;
          }
          return [...current, collectionId];
        }

        return current.filter((id) => id !== collectionId);
      });
    };
    handleShowcaseToggle = function handleShowcaseToggle(
      showcaseId: number,
      checked: boolean,
    ) {
      if (!checked) {
        setSelectedExportShowcaseIds((current) =>
          current.filter((id) => id !== showcaseId),
        );
        return;
      }

      setSelectedExportShowcaseIds((current) => {
        if (current.includes(showcaseId)) {
          return current;
        }
        return [...current, showcaseId];
      });

      // A showcase only works with its collections in the archive, so selecting
      // It pulls those collections into the export.
      const required = requiredCollectionIdsByShowcaseId.get(showcaseId) ?? [];

      if (required.length > 0) {
        setSelectedExportCollectionIds((current) => {
          const missing = required.filter((id) => !current.includes(id));

          if (missing.length > 0) {
            return [...current, ...missing];
          }
          return current;
        });
      }
    };
    runExport = async function runExport() {
      if (isBusy) {
        setError(busyMessage);
        return;
      }

      if (isExportBlocked) {
        setError(blockedExportMessage);
        return;
      }

      setExportingArchive(true);
      setError("");
      onClearResult();

      try {
        const payload = await exportArchive(
          selectedExportCollectionIds,
          selectedExportShowcaseIds,
        );

        // A null payload means the desktop shell's save dialog was dismissed:
        // There is no file to report and nothing to explain.
        if (payload) {
          onExported({
            exported: payload.filename,
            omittedShowcases: payload.omittedShowcases,
            path: exportedPath(payload),
            selectedCount: selectedExportCollectionIds.length,
            selectedShowcaseCount: selectedExportShowcaseIds.length,
          });
        }
      } catch (exportError: unknown) {
        setError(errorMessage(exportError));
      }
      setExportingArchive(false);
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
  }
};
