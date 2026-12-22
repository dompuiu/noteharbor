import { type Dispatch, type SetStateAction, useState } from "react";
import type ApiTypes from "../types/api";
import type DomainTypes from "../types/domain";
import apiModule from "./api";
import archiveFilesModule from "./archive-files";
import errorsModule from "./errors";

// What the result card reports: the exported file, where the desktop shell
// Saved it, and what the export left out.
interface ArchiveResult {
  exported?: string;
  path?: string;
  selectedCount?: number;
  selectedShowcaseCount?: number;
  omittedShowcases?: string[];
}

interface UseArchiveExportOptions {
  collections: DomainTypes.Collection[];
  showcases: DomainTypes.Showcase[];
  isBusy: boolean;
  busyMessage: string;
  onClearResult: () => void;
  onExported: (result: ArchiveResult) => void;
  /** The screen owns the transfer flags so its operation poll can follow them. */
  setExportingArchive: (isExporting: boolean) => void;
  setError: (message: string) => void;
  exportingArchive: boolean;
}

interface ExportBlockState {
  blockedExportMessage: string;
  isExportBlocked: boolean;
}

interface ExportSelectionContext {
  collectionNameById: Map<number, string>;
  requiredCollectionIdsByShowcaseId: Map<number, number[]>;
  selectedExportCollectionIds: number[];
  selectedExportShowcaseIds: number[];
  showcases: DomainTypes.Showcase[];
}

interface ShowcaseToggleOptions {
  checked: boolean;
  requiredCollectionIdsByShowcaseId: Map<number, number[]>;
  setSelectedExportCollectionIds: Dispatch<SetStateAction<number[]>>;
  setSelectedExportShowcaseIds: Dispatch<SetStateAction<number[]>>;
  showcaseId: number;
}

interface ArchiveExportRun {
  blockedExportMessage: string;
  busyMessage: string;
  isBusy: boolean;
  isExportBlocked: boolean;
  onClearResult: () => void;
  onExported: (result: ArchiveResult) => void;
  selectedExportCollectionIds: number[];
  selectedExportShowcaseIds: number[];
  setError: (message: string) => void;
  setExportingArchive: (isExporting: boolean) => void;
}

// Keep a selection in step with the records the screen currently has: drop
// Ids that vanished, keep the caller's array when nothing changed, and select
// Everything when the last selected id went away.
const { errorMessage } = errorsModule,
  { exportArchive } = apiModule,
  { exportedPath } = archiveFilesModule,
  retainIds = function retainIds(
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
      [previousKey, setPreviousKey] = useState<string>();
    if (previousKey !== usableKey) {
      setPreviousKey(usableKey);
      setSelectedIds((current) => retainIds(usableIdsNow, current));
    }

    return [selectedIds, setSelectedIds];
  },
  // The collections a selected showcase still misses.
  missingCollections = function missingCollections(
    context: ExportSelectionContext,
    showcaseId: number,
  ): number[] {
    return (
      context.requiredCollectionIdsByShowcaseId.get(showcaseId) ?? []
    ).filter((id) => !context.selectedExportCollectionIds.includes(id));
  },
  showcaseBlockedMessage = function showcaseBlockedMessage(
    context: ExportSelectionContext,
    showcase: DomainTypes.Showcase,
  ): string | undefined {
    const showcaseId = Number(showcase.id);

    if (!context.selectedExportShowcaseIds.includes(showcaseId)) {
      return undefined;
    }

    {
      const missing = missingCollections(context, showcaseId);

      if (missing.length === 0) {
        return undefined;
      }

      {
        const missingNames = missing
          .map((id) => context.collectionNameById.get(id) ?? `#${id}`)
          .map((name) => `"${name}"`);

        return `Showcase "${showcase.name}" needs ${missingNames.join(", ")}`;
      }
    }
  },
  blockedExportState = function blockedExportState(
    context: ExportSelectionContext,
  ): ExportBlockState {
    const blockedMessages: string[] = [];

    for (const showcase of context.showcases) {
      const message = showcaseBlockedMessage(context, showcase);

      if (message != undefined) {
        blockedMessages.push(message);
      }
    }

    if (blockedMessages.length === 0) {
      return { blockedExportMessage: "", isExportBlocked: false };
    }

    return {
      blockedExportMessage: `${blockedMessages.join("; ")}. Select the missing collections or deselect the showcase.`,
      isExportBlocked: true,
    };
  },
  appendMissingIds = function appendMissingIds(
    setSelected: Dispatch<SetStateAction<number[]>>,
    ids: number[],
  ): void {
    setSelected((current) => {
      const missing = ids.filter((id) => !current.includes(id));

      if (missing.length > 0) {
        return [...current, ...missing];
      }

      return current;
    });
  },
  toggleSelectedId = function toggleSelectedId(
    setSelected: Dispatch<SetStateAction<number[]>>,
    id: number,
    isChecked: boolean,
  ): void {
    if (isChecked) {
      appendMissingIds(setSelected, [id]);
      return;
    }

    setSelected((current) => current.filter((value) => value !== id));
  },
  addRequiredCollections = function addRequiredCollections(
    options: ShowcaseToggleOptions,
  ): void {
    const required =
      options.requiredCollectionIdsByShowcaseId.get(options.showcaseId) ?? [];

    if (required.length === 0) {
      return;
    }

    appendMissingIds(options.setSelectedExportCollectionIds, required);
  },
  applyShowcaseToggle = function applyShowcaseToggle(
    options: ShowcaseToggleOptions,
  ): void {
    toggleSelectedId(
      options.setSelectedExportShowcaseIds,
      options.showcaseId,
      options.checked,
    );

    // A showcase only works with its collections in the archive, so selecting
    // It pulls those collections into the export.
    if (options.checked) {
      addRequiredCollections(options);
    }
  },
  validateExportRun = function validateExportRun(
    run: ArchiveExportRun,
  ): string | undefined {
    if (run.isBusy) {
      return run.busyMessage;
    }

    if (run.isExportBlocked) {
      return run.blockedExportMessage;
    }

    return undefined;
  },
  beginArchiveExport = function beginArchiveExport(
    run: ArchiveExportRun,
  ): void {
    run.setExportingArchive(true);
    run.setError("");
    run.onClearResult();
  },
  exportSelectedArchive = async function exportSelectedArchive(
    run: ArchiveExportRun,
  ): Promise<ApiTypes.ExportArchiveResult | undefined> {
    try {
      return await exportArchive(
        run.selectedExportCollectionIds,
        run.selectedExportShowcaseIds,
      );
    } catch (exportError: unknown) {
      run.setError(errorMessage(exportError));
      return undefined;
    }
  },
  exportResultFromPayload = function exportResultFromPayload(
    payload: ApiTypes.ExportArchiveResult,
    collectionCount: number,
    showcaseCount: number,
  ): ArchiveResult {
    return {
      exported: payload.filename,
      omittedShowcases: payload.omittedShowcases,
      path: exportedPath(payload),
      selectedCount: collectionCount,
      selectedShowcaseCount: showcaseCount,
    };
  },
  finishArchiveExport = async function finishArchiveExport(
    run: ArchiveExportRun,
  ): Promise<void> {
    const payload = await exportSelectedArchive(run);

    // A null payload means the desktop shell's save dialog was dismissed:
    // There is no file to report and nothing to explain.
    if (payload) {
      run.onExported(
        exportResultFromPayload(
          payload,
          run.selectedExportCollectionIds.length,
          run.selectedExportShowcaseIds.length,
        ),
      );
    }

    run.setExportingArchive(false);
  },
  runArchiveExport = async function runArchiveExport(
    run: ArchiveExportRun,
  ): Promise<void> {
    const errorText = validateExportRun(run);

    if (errorText) {
      run.setError(errorText);
      return;
    }

    beginArchiveExport(run);
    await finishArchiveExport(run);
  },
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
  }: UseArchiveExportOptions) {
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
            Number(showcase.id),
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
            Number(collection.id),
            collection.name,
          ];
          return returnValue;
        }),
      ),
      selectionContext: ExportSelectionContext = {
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
      ) {
        toggleSelectedId(
          setSelectedExportCollectionIds,
          collectionId,
          isChecked,
        );
      },
      handleShowcaseToggle = function handleShowcaseToggle(
        showcaseId: number,
        isChecked: boolean,
      ) {
        applyShowcaseToggle({
          checked: isChecked,
          requiredCollectionIdsByShowcaseId,
          setSelectedExportCollectionIds,
          setSelectedExportShowcaseIds,
          showcaseId,
        });
      },
      runExport = async function runExport() {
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
