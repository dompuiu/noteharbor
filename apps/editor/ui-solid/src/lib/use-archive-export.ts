/* oxlint-disable eslint/arrow-body-style, eslint/max-lines-per-function, eslint/sort-imports, typescript/strict-void-return -- Export selection hook wires signals, retained ids, and the blocked state. */
import {
  type Accessor,
  createEffect,
  createMemo,
  createSignal,
} from "solid-js";
import type DomainTypes from "../types/domain";
import archiveExportRunModule, {
  type ArchiveResult,
} from "./archive-export-run";
import archiveExportSelectionModule from "./archive-export-selection";

interface UseArchiveExportOptions {
  readonly busyMessage: Accessor<string>;
  readonly collections: Accessor<readonly DomainTypes.Collection[]>;
  readonly exportingArchive: Accessor<boolean>;
  readonly isBusy: Accessor<boolean>;
  readonly onClearResult: () => void;
  readonly onExported: (result: ArchiveResult) => void;
  readonly setError: (message: string) => void;
  readonly setExportingArchive: (isExporting: boolean) => void;
  readonly showcases: Accessor<readonly DomainTypes.Showcase[]>;
}

interface ArchiveExportModel {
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

const { runArchiveExport } = archiveExportRunModule,
  {
    applyShowcaseToggle,
    blockedExportState,
    retainIds,
    toggleSelectedId,
    usableIds,
  } = archiveExportSelectionModule,
  collectionNameEntrySolid = function collectionNameEntrySolid(
    collectionSolid: DomainTypes.Collection,
  ): readonly [number, string] {
    return [collectionSolid.id, collectionSolid.name];
  },
  collectionNamesByIdSolid = function collectionNamesByIdSolid(
    collectionsSolid: readonly DomainTypes.Collection[],
  ): Readonly<Map<number, string>> {
    return new Map(
      collectionsSolid.map((collectionSolid) =>
        collectionNameEntrySolid(collectionSolid),
      ),
    );
  },
  showcaseRequiredIdsEntrySolid = function showcaseRequiredIdsEntrySolid(
    showcaseSolid: DomainTypes.Showcase,
  ): readonly [number, readonly number[]] {
    return [
      showcaseSolid.id,
      showcaseSolid.required_collection_ids
        .map(Number)
        .filter((id) => Number.isInteger(id) && id > 0),
    ];
  },
  requiredCollectionIdsByShowcaseSolid =
    function requiredCollectionIdsByShowcaseSolid(
      showcasesSolid: readonly DomainTypes.Showcase[],
    ): Readonly<Map<number, readonly number[]>> {
      return new Map(
        showcasesSolid.map((showcaseSolid) =>
          showcaseRequiredIdsEntrySolid(showcaseSolid),
        ),
      );
    },
  useArchiveExportSolid = function useArchiveExportSolid(
    optionsSolid: Readonly<UseArchiveExportOptions>,
  ): ArchiveExportModel {
    const [selectedExportCollectionIds, setSelectedExportCollectionIds] =
        createSignal<readonly number[]>([]),
      [selectedExportShowcaseIds, setSelectedExportShowcaseIds] = createSignal<
        readonly number[]
      >([]),
      collectionNameByIdSolid = createMemo(() =>
        collectionNamesByIdSolid(optionsSolid.collections()),
      ),
      requiredCollectionIdsByShowcaseIdSolid = createMemo(() =>
        requiredCollectionIdsByShowcaseSolid(optionsSolid.showcases()),
      ),
      blockedSolid = createMemo(() => {
        return blockedExportState({
          collectionNameById: collectionNameByIdSolid(),
          requiredCollectionIdsByShowcaseId:
            requiredCollectionIdsByShowcaseIdSolid(),
          selectedExportCollectionIds: selectedExportCollectionIds(),
          selectedExportShowcaseIds: selectedExportShowcaseIds(),
          showcases: optionsSolid.showcases(),
        });
      }),
      summarySolid = createMemo(
        () =>
          `${selectedExportCollectionIds().length} of ${optionsSolid.collections().length} collections · ${selectedExportShowcaseIds().length} of ${optionsSolid.showcases().length} showcases`,
      ),
      handleCollectionToggleSolid = function handleCollectionToggleSolid(
        collectionIdSolid: number,
        isCheckedSolid: boolean,
      ): void {
        toggleSelectedId(
          setSelectedExportCollectionIds,
          collectionIdSolid,
          isCheckedSolid,
        );
      },
      handleShowcaseToggleSolid = function handleShowcaseToggleSolid(
        showcaseIdSolid: number,
        isCheckedSolid: boolean,
      ): void {
        applyShowcaseToggle({
          checked: isCheckedSolid,
          requiredCollectionIdsByShowcaseId:
            requiredCollectionIdsByShowcaseIdSolid(),
          setSelectedExportCollectionIds,
          setSelectedExportShowcaseIds,
          showcaseId: showcaseIdSolid,
        });
      },
      runExportSolid = async function runExportSolid(): Promise<void> {
        await runArchiveExport({
          blockedExportMessage: blockedSolid().blockedExportMessage,
          busyMessage: optionsSolid.busyMessage(),
          isBusy: optionsSolid.isBusy(),
          isExportBlocked: blockedSolid().isExportBlocked,
          onClearResult: optionsSolid.onClearResult,
          onExported: optionsSolid.onExported,
          selectedExportCollectionIds: selectedExportCollectionIds(),
          selectedExportShowcaseIds: selectedExportShowcaseIds(),
          setError: optionsSolid.setError,
          setExportingArchive: optionsSolid.setExportingArchive,
        });
      };

    createEffect(
      () => usableIds(optionsSolid.collections()),
      (validIdsSolid: readonly number[]): void => {
        setSelectedExportCollectionIds((currentSolid) =>
          retainIds(validIdsSolid, currentSolid),
        );
      },
    );
    createEffect(
      () => usableIds(optionsSolid.showcases()),
      (validIdsSolid: readonly number[]): void => {
        setSelectedExportShowcaseIds((currentSolid) =>
          retainIds(validIdsSolid, currentSolid),
        );
      },
    );

    return {
      get blockedExportMessage(): string {
        return blockedSolid().blockedExportMessage;
      },
      get exportingArchive(): boolean {
        return optionsSolid.exportingArchive();
      },
      handleCollectionToggle: handleCollectionToggleSolid,
      handleShowcaseToggle: handleShowcaseToggleSolid,
      get isExportBlocked(): boolean {
        return blockedSolid().isExportBlocked;
      },
      runExport: runExportSolid,
      get selectedExportCollectionIds(): readonly number[] {
        return selectedExportCollectionIds();
      },
      get selectedExportShowcaseIds(): readonly number[] {
        return selectedExportShowcaseIds();
      },
      get summary(): string {
        return summarySolid();
      },
    };
  };

export default useArchiveExportSolid;
