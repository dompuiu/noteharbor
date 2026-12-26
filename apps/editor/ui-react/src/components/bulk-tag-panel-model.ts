"use no memo";

import { useMemo, useState } from "react";
import type BulkTagTypes from "./bulk-tag-model.types";
import type DomainTypes from "../types/domain";
import bulkTagModelModule from "./bulk-tag-model";
import tagsModule from "../lib/tags";

interface BulkTagModelProperties {
  readonly notes?: readonly DomainTypes.Note[];
  readonly onApply: (change: {
    readonly add: readonly string[];
    readonly remove: readonly string[];
  }) => void;
  readonly saving?: boolean;
  readonly vocabulary?: readonly string[];
}

type TagListSetter = (
  value:
    | readonly string[]
    | ((current: readonly string[]) => readonly string[]),
) => void;

type TagUnionRow = BulkTagTypes["tagUnionRow"];

interface BulkTagUnionState {
  readonly applyLabel: string;
  readonly selectedCount: number;
  readonly selectedNoun: string;
  readonly suggestionCounts: Readonly<Record<string, number>>;
  readonly suggestions: readonly string[];
  readonly union: readonly TagUnionRow[];
}

interface BulkTagDerivedState extends BulkTagUnionState {
  readonly saving: boolean;
}

interface BulkTagStagingState {
  readonly setStagedAdd: TagListSetter;
  readonly setStagedRemove: TagListSetter;
  readonly stagedAdd: readonly string[];
  readonly stagedRemove: readonly string[];
}

interface BulkTagHandlersState {
  readonly announcer: string;
  readonly canApply: boolean;
  readonly handleAddChange: (next: readonly string[]) => void;
  readonly handleApply: () => void;
  readonly stageRemoval: (key: string) => void;
  readonly unstageRemoval: (key: string) => void;
}

interface BulkTagPanelModel
  extends BulkTagDerivedState, BulkTagHandlersState, BulkTagStagingState {}

const {
    bulkTagAnnouncer,
    bulkTagApplyLabel,
    selectedNotesNoun,
    tagUnion,
    useTagSuggestionCounts,
    useTagSuggestions,
  } = bulkTagModelModule,
  { tagKey } = tagsModule,
  removeMatchingTagNames = function removeMatchingTagNames(
    current: readonly string[],
    key: string,
  ): readonly string[] {
    if (current.some((name) => tagKey(name) === key)) {
      return current.filter((name) => tagKey(name) !== key);
    }
    return current;
  },
  useBulkTagUnionState = function useBulkTagUnionState(
    notes: readonly DomainTypes.Note[],
    vocabulary: readonly string[],
  ): BulkTagUnionState {
    const union = useMemo(() => tagUnion(notes), [notes]),
      selectedCount = notes.length,
      selectedNoun = selectedNotesNoun(selectedCount),
      applyLabel = bulkTagApplyLabel(selectedCount),
      suggestions = useTagSuggestions(union, selectedCount, vocabulary),
      suggestionCounts = useTagSuggestionCounts(union);
    return {
      applyLabel,
      selectedCount,
      selectedNoun,
      suggestionCounts,
      suggestions,
      union,
    };
  },
  useBulkTagDerivedState = function useBulkTagDerivedState(
    properties: BulkTagModelProperties,
  ): BulkTagDerivedState {
    const notes = properties.notes ?? [],
      saving = properties.saving ?? false,
      unionState = useBulkTagUnionState(notes, properties.vocabulary ?? []);
    return { ...unionState, saving };
  },
  useBulkTagStagingState =
    function useBulkTagStagingState(): BulkTagStagingState {
      const [stagedAdd, setStagedAdd] = useState<readonly string[]>([]),
        [stagedRemove, setStagedRemove] = useState<readonly string[]>([]);
      return { setStagedAdd, setStagedRemove, stagedAdd, stagedRemove };
    },
  createTagAddHandler = function createTagAddHandler(
    staging: BulkTagStagingState,
  ): (next: readonly string[]) => void {
    return function handleAddChange(next: readonly string[]): void {
      staging.setStagedAdd(next);
      const keys = new Set(next.map((tag) => tagKey(tag)));
      staging.setStagedRemove((current) => {
        if (current.some((key) => keys.has(key))) {
          return current.filter((key) => !keys.has(key));
        }
        return current;
      });
    };
  },
  createTagStageRemovalHandler = function createTagStageRemovalHandler(
    staging: BulkTagStagingState,
  ): (key: string) => void {
    return function stageTagRemoval(key: string): void {
      staging.setStagedRemove((current) => {
        if (current.includes(key)) {
          return current;
        }
        return [...current, key];
      });
      staging.setStagedAdd((current) => removeMatchingTagNames(current, key));
    };
  },
  createTagUnstageHandler = function createTagUnstageHandler(
    staging: BulkTagStagingState,
  ): (key: string) => void {
    return function unstageTagRemoval(key: string): void {
      staging.setStagedRemove((current) =>
        current.filter((entry) => entry !== key),
      );
    };
  },
  createTagApplyHandler = function createTagApplyHandler(
    properties: BulkTagModelProperties,
    derived: BulkTagDerivedState,
    staging: BulkTagStagingState,
  ): () => void {
    return function handleApply(): void {
      const canApply =
        !derived.saving &&
        staging.stagedAdd.length + staging.stagedRemove.length > 0;
      if (!canApply) {
        return;
      }
      properties.onApply({
        add: staging.stagedAdd,
        remove: derived.union
          .filter((row) => staging.stagedRemove.includes(row.key))
          .map((row) => row.name),
      });
    };
  },
  useBulkTagHandlers = function useBulkTagHandlers(
    properties: BulkTagModelProperties,
    derived: BulkTagDerivedState,
    staging: BulkTagStagingState,
  ): BulkTagHandlersState {
    return {
      announcer: bulkTagAnnouncer(staging.stagedAdd, staging.stagedRemove),
      canApply:
        !derived.saving &&
        staging.stagedAdd.length + staging.stagedRemove.length > 0,
      handleAddChange: createTagAddHandler(staging),
      handleApply: createTagApplyHandler(properties, derived, staging),
      stageRemoval: createTagStageRemovalHandler(staging),
      unstageRemoval: createTagUnstageHandler(staging),
    };
  },
  useBulkTagPanelModel = function useBulkTagPanelModel(
    properties: BulkTagModelProperties,
  ): BulkTagPanelModel {
    const derived = useBulkTagDerivedState(properties),
      staging = useBulkTagStagingState(),
      handlers = useBulkTagHandlers(properties, derived, staging);
    return { ...derived, ...handlers, ...staging };
  },
  bulkTagPanelModelModule = {
    useBulkTagPanelModel,
  };

export default bulkTagPanelModelModule;
