import { useEffect, useState } from "react";
import { exportArchive } from "./api";
import { exportedPath } from "./archiveFiles";
import type { Collection, Showcase } from "../types/domain";

// What the result card reports: the exported file, where the desktop shell
// saved it, and what the export left out.
export interface ArchiveResult {
  success?: boolean;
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
// ids that vanished, keep the caller's array when nothing changed, and select
// everything when the last selected id went away.
function retainIds(validIds: number[], current: number[]): number[] {
  const currentSet = new Set(current);
  const retained = validIds.filter((id) => currentSet.has(id));

  if (!retained.length) {
    return validIds;
  }

  if (
    retained.length === current.length &&
    retained.every((id, index) => id === current[index])
  ) {
    return current;
  }

  return retained;
}

function usableIds(
  records: { id: number | string }[],
): number[] {
  return records
    .map((record) => Number(record.id))
    .filter((id) => Number.isInteger(id) && id > 0);
}

// The export half of the Import screen. It owns which collections and
// showcases travel in the archive, the rule that a selected showcase pulls in
// the collections it needs, and the confirmed export itself. The screen owns
// the error line and the result card.
export function useArchiveExport({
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
    useState<number[]>([]);
  const [selectedExportShowcaseIds, setSelectedExportShowcaseIds] = useState<
    number[]
  >([]);

  useEffect(() => {
    setSelectedExportCollectionIds((current) =>
      retainIds(usableIds(collections), current),
    );
  }, [collections]);

  useEffect(() => {
    setSelectedExportShowcaseIds((current) =>
      retainIds(usableIds(showcases), current),
    );
  }, [showcases]);

  // The collections each selected showcase needs to work. Selecting a
  // showcase auto-selects its collections; deselecting a needed collection
  // while the showcase stays selected blocks the export below.
  const requiredCollectionIdsByShowcaseId = new Map(
    showcases.map((showcase) => [
      Number(showcase.id),
      (showcase.required_collection_ids ?? [])
        .map((id) => Number(id))
        .filter((id) => Number.isInteger(id) && id > 0),
    ]),
  );
  const collectionNameById = new Map(
    collections.map((collection) => [Number(collection.id), collection.name]),
  );
  const blockedShowcases = showcases.filter((showcase) => {
    if (!selectedExportShowcaseIds.includes(Number(showcase.id))) {
      return false;
    }

    const required =
      requiredCollectionIdsByShowcaseId.get(Number(showcase.id)) ?? [];

    return required.some(
      (collectionId) => !selectedExportCollectionIds.includes(collectionId),
    );
  });
  const blockedExportMessage = blockedShowcases.length
    ? blockedShowcases
        .map((showcase) => {
          const missing = (
            requiredCollectionIdsByShowcaseId.get(Number(showcase.id)) ?? []
          )
            .filter((id) => !selectedExportCollectionIds.includes(id))
            .map((id) => collectionNameById.get(id) ?? `#${id}`);

          return `Showcase "${showcase.name}" needs ${missing.map((name) => `"${name}"`).join(", ")}`;
        })
        .join("; ") + ". Select the missing collections or deselect the showcase."
    : "";
  const isExportBlocked = blockedShowcases.length > 0;

  function handleCollectionToggle(collectionId: number, checked: boolean) {
    setSelectedExportCollectionIds((current) => {
      if (checked) {
        return current.includes(collectionId)
          ? current
          : [...current, collectionId];
      }

      return current.filter((id) => id !== collectionId);
    });
  }

  function handleShowcaseToggle(showcaseId: number, checked: boolean) {
    if (!checked) {
      setSelectedExportShowcaseIds((current) =>
        current.filter((id) => id !== showcaseId),
      );
      return;
    }

    setSelectedExportShowcaseIds((current) =>
      current.includes(showcaseId) ? current : [...current, showcaseId],
    );

    // A showcase only works with its collections in the archive, so selecting
    // it pulls those collections into the export.
    const required =
      requiredCollectionIdsByShowcaseId.get(showcaseId) ?? [];

    if (required.length) {
      setSelectedExportCollectionIds((current) => {
        const missing = required.filter((id) => !current.includes(id));

        return missing.length ? [...current, ...missing] : current;
      });
    }
  }

  async function runExport() {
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
      // there is no file to report and nothing to explain.
      if (!payload) {
        return;
      }

      onExported({
        exported: payload.filename,
        path: exportedPath(payload),
        selectedCount: selectedExportCollectionIds.length,
        selectedShowcaseCount: selectedExportShowcaseIds.length,
        omittedShowcases: payload.omittedShowcases ?? [],
      });
    } catch (exportError: unknown) {
      setError(errorMessage(exportError));
    } finally {
      setExportingArchive(false);
    }
  }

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

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
