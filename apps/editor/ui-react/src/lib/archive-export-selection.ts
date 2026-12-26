"use no memo";

import { type Dispatch, type SetStateAction, useState } from "react";
import type DomainTypes from "../types/domain";

interface ExportBlockState {
  readonly blockedExportMessage: string;
  readonly isExportBlocked: boolean;
}

interface ExportSelectionContext {
  readonly collectionNameById: Readonly<Map<number, string>>;
  readonly requiredCollectionIdsByShowcaseId: Readonly<
    Map<number, readonly number[]>
  >;
  readonly selectedExportCollectionIds: readonly number[];
  readonly selectedExportShowcaseIds: readonly number[];
  readonly showcases: readonly DomainTypes.Showcase[];
}

interface ShowcaseToggleOptions {
  readonly checked: boolean;
  readonly requiredCollectionIdsByShowcaseId: Readonly<
    Map<number, readonly number[]>
  >;
  readonly setSelectedExportCollectionIds: Dispatch<
    SetStateAction<readonly number[]>
  >;
  readonly setSelectedExportShowcaseIds: Dispatch<
    SetStateAction<readonly number[]>
  >;
  readonly showcaseId: number;
}

// Keep a selection in step with the records the screen currently has: drop
// Ids that vanished, keep the caller's array when nothing changed, and select
// Everything when the last selected id went away.
const retainIds = function retainIds(
    validIds: readonly number[],
    current: readonly number[],
  ): readonly number[] {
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
  usableIds = function usableIds(
    records: readonly { readonly id: number | string }[],
  ): readonly number[] {
    return records
      .map((record) => Number(record.id))
      .filter((id) => Number.isInteger(id) && id > 0);
  },
  // Tracks a selection against the records the screen currently has, dropping
  // Ids that vanished during render instead of in an effect.
  useRetainedIds = function useRetainedIds(
    records: readonly { readonly id: number | string }[],
  ): readonly [readonly number[], Dispatch<SetStateAction<readonly number[]>>] {
    const [selectedIds, setSelectedIds] = useState<readonly number[]>([]),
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
  ): readonly number[] {
    return (
      context.requiredCollectionIdsByShowcaseId.get(showcaseId) ?? []
    ).filter((id) => !context.selectedExportCollectionIds.includes(id));
  },
  formatMissingCollectionNames = function formatMissingCollectionNames(
    context: ExportSelectionContext,
    missingIds: readonly number[],
  ): string {
    const names = missingIds
      .map((id) => context.collectionNameById.get(id) ?? `#${id}`)
      .map((name) => `"${name}"`);
    return names.join(", ");
  },
  showcaseBlockedMessage = function showcaseBlockedMessage(
    context: ExportSelectionContext,
    showcase: DomainTypes.Showcase,
  ): string | undefined {
    const showcaseId = showcase.id,
      missing = missingCollections(context, showcaseId),
      missingNames = formatMissingCollectionNames(context, missing);

    if (
      missing.length === 0 ||
      !context.selectedExportShowcaseIds.includes(showcaseId)
    ) {
      return undefined;
    }

    return `Showcase "${showcase.name}" needs ${missingNames}`;
  },
  collectBlockedMessages = function collectBlockedMessages(
    context: ExportSelectionContext,
  ): string[] {
    const blockedMessages: string[] = [];

    for (const showcase of context.showcases) {
      const message = showcaseBlockedMessage(context, showcase);

      if (message !== undefined) {
        blockedMessages.push(message);
      }
    }

    return blockedMessages;
  },
  blockedExportState = function blockedExportState(
    context: ExportSelectionContext,
  ): ExportBlockState {
    const blockedMessages = collectBlockedMessages(context);

    if (blockedMessages.length === 0) {
      return { blockedExportMessage: "", isExportBlocked: false };
    }

    return {
      blockedExportMessage: `${blockedMessages.join("; ")}. Select the missing collections or deselect the showcase.`,
      isExportBlocked: true,
    };
  },
  appendMissingIds = function appendMissingIds(
    setSelected: Dispatch<SetStateAction<readonly number[]>>,
    ids: readonly number[],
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
    setSelected: Dispatch<SetStateAction<readonly number[]>>,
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
  archiveExportSelectionModule = {
    applyShowcaseToggle,
    blockedExportState,
    toggleSelectedId,
    useRetainedIds,
  };

export default archiveExportSelectionModule;
