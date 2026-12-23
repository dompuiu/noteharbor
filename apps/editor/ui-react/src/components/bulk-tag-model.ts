import type BulkTagTypes from "./bulk-tag-model.types";
import type DomainTypes from "../types/domain";
import tagsModule from "../lib/tags";
import { useMemo } from "react";

type TagUnionRow = BulkTagTypes["tagUnionRow"];

const { normalizeTag } = tagsModule,
  selectedNotesNoun = function selectedNotesNoun(
    selectedCount: number,
  ): string {
    if (selectedCount === 1) {
      return "1 selected note";
    }
    return `${selectedCount} selected notes`;
  },
  bulkTagApplyLabel = function bulkTagApplyLabel(
    selectedCount: number,
  ): string {
    if (selectedCount === 1) {
      return "Apply to 1 note";
    }
    return `Apply to ${selectedCount} notes`;
  },
  bulkTagAnnouncer = function bulkTagAnnouncer(
    stagedAdd: readonly string[],
    stagedRemove: readonly string[],
  ): string {
    const stagedCount = stagedAdd.length + stagedRemove.length;

    if (stagedCount === 0) {
      return "";
    }

    if (stagedAdd.length === 1) {
      return `${stagedAdd.length} tag to add, ${stagedRemove.length} to remove.`;
    }
    return `${stagedAdd.length} tags to add, ${stagedRemove.length} to remove.`;
  },
  addTagRow = function addTagRow(
    byKey: Readonly<Map<string, TagUnionRow>>,
    name: string,
    key: string,
  ): void {
    const row = byKey.get(key) ?? { count: 0, key, name };
    Reflect.set(row, "count", row.count + 1);
    byKey.set(key, row);
  },
  recordTag = function recordTag(
    byKey: Readonly<Map<string, TagUnionRow>>,
    seen: Readonly<Set<string>>,
    rawName: string,
  ): void {
    const name = normalizeTag(rawName),
      key = name.toLowerCase();

    if (!key || seen.has(key)) {
      return;
    }

    seen.add(key);
    addTagRow(byKey, name, key);
  },
  addNoteTags = function addNoteTags(
    byKey: Readonly<Map<string, TagUnionRow>>,
    note: DomainTypes.Note,
  ): void {
    const seen = new Set<string>();

    for (const tag of note.tags) {
      recordTag(byKey, seen, tag.name);
    }
  },
  tagUnion = function tagUnion(
    notes: readonly DomainTypes.Note[],
  ): readonly TagUnionRow[] {
    const byKey = new Map<string, TagUnionRow>();

    for (const note of notes) {
      addNoteTags(byKey, note);
    }

    {
      const rows: TagUnionRow[] = [];

      for (const row of byKey.values()) {
        rows.push(row);
      }

      rows.sort((left, right) => {
        const returnValue =
          right.count - left.count ||
          left.name.localeCompare(right.name, undefined, {
            sensitivity: "base",
          });
        return returnValue;
      });
      return rows;
    }
  },
  useTagSuggestions = function useTagSuggestions(
    union: readonly TagUnionRow[],
    selectedCount: number,
    vocabulary: readonly string[],
  ): readonly string[] {
    return useMemo(() => {
      const everyNoteKeys = new Set(
          union
            .filter((row) => row.count === selectedCount)
            .map((row) => row.key),
        ),
        byKey = new Map<string, string>(),
        candidateNames = [...vocabulary, ...union.map((row) => row.name)],
        uniqueTags: string[] = [];

      for (const name of candidateNames) {
        const normalized = normalizeTag(name),
          key = normalized.toLowerCase();

        if (key && !everyNoteKeys.has(key) && !byKey.has(key)) {
          byKey.set(key, normalized);
        }
      }

      for (const tag of byKey.values()) {
        uniqueTags.push(tag);
      }

      return uniqueTags;
    }, [selectedCount, union, vocabulary]);
  },
  useTagSuggestionCounts = function useTagSuggestionCounts(
    union: readonly TagUnionRow[],
  ): Record<string, number> {
    return useMemo(
      () => Object.fromEntries(union.map((row) => [row.key, row.count])),
      [union],
    );
  },
  bulkTagModelModule = {
    bulkTagAnnouncer,
    bulkTagApplyLabel,
    selectedNotesNoun,
    tagUnion,
    useTagSuggestionCounts,
    useTagSuggestions,
  };

export default bulkTagModelModule;
