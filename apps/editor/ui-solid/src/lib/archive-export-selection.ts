import type DomainTypes from "../types/domain";

type IdSetter = (
  update: (current: readonly number[]) => readonly number[],
) => void;

type RequiredCollectionIdsByShowcase = Readonly<Map<number, readonly number[]>>;

interface ExportBlockState {
  readonly blockedExportMessage: string;
  readonly isExportBlocked: boolean;
}

interface ExportSelectionContext {
  readonly collectionNameById: Readonly<Map<number, string>>;
  readonly requiredCollectionIdsByShowcaseId: RequiredCollectionIdsByShowcase;
  readonly selectedExportCollectionIds: readonly number[];
  readonly selectedExportShowcaseIds: readonly number[];
  readonly showcases: readonly DomainTypes.Showcase[];
}

interface ShowcaseToggleOptions {
  readonly checked: boolean;
  readonly requiredCollectionIdsByShowcaseId: RequiredCollectionIdsByShowcase;
  readonly setSelectedExportCollectionIds: IdSetter;
  readonly setSelectedExportShowcaseIds: IdSetter;
  readonly showcaseId: number;
}

// Keep a selection in step with the records the screen currently has: drop
// Ids that vanished, keep the caller's array when nothing changed, and select
// Everything when the last selected id went away.
const retainIdsSolid = function retainIdsSolid(
    validIdsSolid: readonly number[],
    currentSolid: readonly number[],
  ): readonly number[] {
    const currentSetSolid = new Set(currentSolid),
      retainedSolid = validIdsSolid.filter((id) => currentSetSolid.has(id));

    if (retainedSolid.length === 0) {
      return validIdsSolid;
    }

    if (
      retainedSolid.length === currentSolid.length &&
      retainedSolid.every((id, indexSolid) => id === currentSolid[indexSolid])
    ) {
      return currentSolid;
    }

    return retainedSolid;
  },
  usableIdsSolid = function usableIdsSolid(
    recordsSolid: readonly { readonly id: number | string }[],
  ): readonly number[] {
    return recordsSolid
      .map((recordSolid) => Number(recordSolid.id))
      .filter((id) => Number.isInteger(id) && id > 0);
  },
  missingCollectionsSolid = function missingCollectionsSolid(
    contextSolid: ExportSelectionContext,
    showcaseIdSolid: number,
  ): readonly number[] {
    return (
      contextSolid.requiredCollectionIdsByShowcaseId.get(showcaseIdSolid) ?? []
    ).filter((id) => !contextSolid.selectedExportCollectionIds.includes(id));
  },
  formatMissingCollectionNamesSolid =
    function formatMissingCollectionNamesSolid(
      contextSolid: ExportSelectionContext,
      missingIdsSolid: readonly number[],
    ): string {
      const namesSolid = missingIdsSolid
        .map((id) => contextSolid.collectionNameById.get(id) ?? `#${id}`)
        .map((nameSolid) => `"${nameSolid}"`);
      return namesSolid.join(", ");
    },
  showcaseBlockedMessageSolid = function showcaseBlockedMessageSolid(
    contextSolid: ExportSelectionContext,
    showcaseSolid: DomainTypes.Showcase,
  ): string | undefined {
    const showcaseIdSolid = showcaseSolid.id,
      missingSolid = missingCollectionsSolid(contextSolid, showcaseIdSolid),
      missingNamesSolid = formatMissingCollectionNamesSolid(
        contextSolid,
        missingSolid,
      );

    if (
      missingSolid.length === 0 ||
      !contextSolid.selectedExportShowcaseIds.includes(showcaseIdSolid)
    ) {
      return undefined;
    }

    return `Showcase "${showcaseSolid.name}" needs ${missingNamesSolid}`;
  },
  collectBlockedMessagesSolid = function collectBlockedMessagesSolid(
    contextSolid: ExportSelectionContext,
  ): string[] {
    const blockedMessagesSolid: string[] = [];

    for (const showcaseSolid of contextSolid.showcases) {
      const messageSolid = showcaseBlockedMessageSolid(
        contextSolid,
        showcaseSolid,
      );

      if (messageSolid !== undefined) {
        blockedMessagesSolid.push(messageSolid);
      }
    }

    return blockedMessagesSolid;
  },
  blockedExportStateSolid = function blockedExportStateSolid(
    contextSolid: ExportSelectionContext,
  ): ExportBlockState {
    const blockedMessagesSolid = collectBlockedMessagesSolid(contextSolid);

    if (blockedMessagesSolid.length === 0) {
      return { blockedExportMessage: "", isExportBlocked: false };
    }

    return {
      blockedExportMessage: `${blockedMessagesSolid.join("; ")}. Select the missing collections or deselect the showcase.`,
      isExportBlocked: true,
    };
  },
  appendMissingIdsSolid = function appendMissingIdsSolid(
    setSelectedSolid: IdSetter,
    idsSolid: readonly number[],
  ): void {
    setSelectedSolid((currentSolid) => {
      const missingSolid = idsSolid.filter((id) => !currentSolid.includes(id));

      if (missingSolid.length > 0) {
        return [...currentSolid, ...missingSolid];
      }

      return currentSolid;
    });
  },
  toggleSelectedIdSolid = function toggleSelectedIdSolid(
    setSelectedSolid: IdSetter,
    id: number,
    isCheckedSolid: boolean,
  ): void {
    if (isCheckedSolid) {
      appendMissingIdsSolid(setSelectedSolid, [id]);
      return;
    }

    setSelectedSolid((currentSolid) =>
      currentSolid.filter((valueSolid) => valueSolid !== id),
    );
  },
  addRequiredCollectionsSolid = function addRequiredCollectionsSolid(
    optionsSolid: ShowcaseToggleOptions,
  ): void {
    const requiredSolid =
      optionsSolid.requiredCollectionIdsByShowcaseId.get(
        optionsSolid.showcaseId,
      ) ?? [];

    if (requiredSolid.length === 0) {
      return;
    }

    appendMissingIdsSolid(
      optionsSolid.setSelectedExportCollectionIds,
      requiredSolid,
    );
  },
  applyShowcaseToggleSolid = function applyShowcaseToggleSolid(
    optionsSolid: ShowcaseToggleOptions,
  ): void {
    toggleSelectedIdSolid(
      optionsSolid.setSelectedExportShowcaseIds,
      optionsSolid.showcaseId,
      optionsSolid.checked,
    );

    // A showcase only works with its collections in the archive, so selecting
    // It pulls those collections into the export.
    if (optionsSolid.checked) {
      addRequiredCollectionsSolid(optionsSolid);
    }
  },
  archiveExportSelectionModuleSolid = {
    applyShowcaseToggle: applyShowcaseToggleSolid,
    blockedExportState: blockedExportStateSolid,
    retainIds: retainIdsSolid,
    toggleSelectedId: toggleSelectedIdSolid,
    usableIds: usableIdsSolid,
  };

export default archiveExportSelectionModuleSolid;
