/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Component markup and controller setup keep the DOM contract and handlers together. */
import { Show, createMemo, createSignal } from "solid-js";
import BulkPanel from "./bulk-panel";
import BulkTagListSection from "./bulk-tag-rows";
import type BulkTagTypes from "./bulk-tag-model.types";
import type DomainTypes from "../types/domain";
import type { JSX } from "@solidjs/web";
import type { TagsFieldHandle } from "./tags-field-controller";
import tagsFieldModule from "./tags-field";
import tagsModule from "../lib/tags";

type TagUnionRow = BulkTagTypes["tagUnionRow"];

interface BulkTagPanelProperties {
  readonly anchor: LockedElement | undefined;
  readonly error?: string;
  readonly notes?: readonly DomainTypes.Note[];
  readonly onApply: (change: {
    readonly add: readonly string[];
    readonly remove: readonly string[];
  }) => void;
  readonly onClearAll: (names: readonly string[]) => void;
  readonly onClose: () => void;
  readonly saving?: boolean;
  readonly vocabulary?: readonly string[];
  readonly vocabularyError?: string;
  readonly vocabularyLoading?: boolean;
}

const { TagsField } = tagsFieldModule,
  { normalizeTag, tagKey } = tagsModule,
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
    byKey: Map<string, TagUnionRow>,
    name: string,
    key: string,
  ): void {
    const existing = byKey.get(key);
    if (existing) {
      byKey.set(key, {
        count: existing.count + 1,
        key: existing.key,
        name: existing.name,
      });
      return;
    }
    byKey.set(key, { count: 1, key, name });
  },
  recordTag = function recordTag(
    byKey: Map<string, TagUnionRow>,
    seen: Set<string>,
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
  compareTagRows = function compareTagRows(
    left: TagUnionRow,
    right: TagUnionRow,
  ): number {
    return (
      right.count - left.count ||
      left.name.localeCompare(right.name, undefined, {
        sensitivity: "base",
      })
    );
  },
  tagUnion = function tagUnion(
    notes: readonly DomainTypes.Note[],
  ): readonly TagUnionRow[] {
    const byKey = new Map<string, TagUnionRow>();
    let rows: TagUnionRow[] = [];
    for (const note of notes) {
      const seen = new Set<string>();
      for (const tag of note.tags) {
        recordTag(byKey, seen, tag.name);
      }
    }
    rows = byKey.values().toArray();
    rows.sort(compareTagRows);
    return rows;
  },
  everyNoteTagKeys = function everyNoteTagKeys(
    union: readonly TagUnionRow[],
    selectedCount: number,
  ): ReadonlySet<string> {
    return new Set(
      union.filter((row) => row.count === selectedCount).map((row) => row.key),
    );
  },
  collectTagSuggestions = function collectTagSuggestions(
    union: readonly TagUnionRow[],
    selectedCount: number,
    vocabulary: readonly string[],
  ): readonly string[] {
    const everyKeys = everyNoteTagKeys(union, selectedCount),
      byKey = new Map<string, string>(),
      candidates = [...vocabulary, ...union.map((row) => row.name)];
    for (const name of candidates) {
      const normalized = normalizeTag(name),
        key = normalized.toLowerCase();
      if (key && !everyKeys.has(key) && !byKey.has(key)) {
        byKey.set(key, normalized);
      }
    }
    return byKey.values().toArray();
  },
  collectTagSuggestionsForPanel = function collectTagSuggestionsForPanel(
    properties: BulkTagPanelProperties,
  ): readonly string[] {
    const notes = properties.notes ?? [],
      union = tagUnion(notes);
    return collectTagSuggestions(
      union,
      notes.length,
      properties.vocabulary ?? [],
    );
  },
  BulkTagPanel = function BulkTagPanel(
    properties: BulkTagPanelProperties,
  ): JSX.Element {
    const [stagedAdd, setStagedAdd] = createSignal<readonly string[]>([]),
      [stagedRemove, setStagedRemove] = createSignal<readonly string[]>([]),
      tagsFieldState: { handle?: TagsFieldHandle } = {},
      notes = (): readonly DomainTypes.Note[] => properties.notes ?? [],
      union = createMemo(() => tagUnion(notes())),
      selectedCount = createMemo(() => notes().length),
      selectedNoun = createMemo(() => selectedNotesNoun(selectedCount())),
      applyLabel = createMemo(() => bulkTagApplyLabel(selectedCount())),
      suggestions = createMemo(() => collectTagSuggestionsForPanel(properties)),
      suggestionCounts = createMemo(() =>
        Object.fromEntries(union().map((row) => [row.key, row.count])),
      ),
      isSaving = (): boolean => properties.saving ?? false,
      announcer = createMemo(() =>
        bulkTagAnnouncer(stagedAdd(), stagedRemove()),
      ),
      canApply = (): boolean =>
        !isSaving() && stagedAdd().length + stagedRemove().length > 0,
      handleAddChange = function handleAddChange(
        next: readonly string[],
      ): void {
        setStagedAdd(next);
        const keys = new Set(next.map((tag) => tagKey(tag)));
        setStagedRemove((current) => {
          if (current.some((key) => keys.has(key))) {
            return current.filter((key) => !keys.has(key));
          }
          return current;
        });
      },
      stageRemoval = function stageRemoval(key: string): void {
        setStagedRemove((current) => {
          if (current.includes(key)) {
            return current;
          }
          return [...current, key];
        });
        setStagedAdd((current) => {
          if (current.some((name) => tagKey(name) === key)) {
            return current.filter((name) => tagKey(name) !== key);
          }
          return current;
        });
      },
      unstageRemoval = function unstageRemoval(key: string): void {
        setStagedRemove((current) => current.filter((entry) => entry !== key));
      },
      handleApply = function handleApply(): void {
        if (!canApply()) {
          return;
        }
        properties.onApply({
          add: stagedAdd(),
          remove: union()
            .filter((row) => stagedRemove().includes(row.key))
            .map((row) => row.name),
        });
      },
      clearAll = function clearAll(): void {
        properties.onClearAll(union().map((row) => row.name));
      };
    return (
      <BulkPanel
        anchor={properties.anchor}
        announcer={announcer()}
        error={properties.error ?? ""}
        focus={(): void => {
          tagsFieldState.handle?.focus();
        }}
        id="bulk-tag-panel"
        onClose={properties.onClose}
        onPrimary={handleApply}
        primaryDisabled={!canApply()}
        primaryLabel={applyLabel()}
        saving={isSaving()}
        scope={`${selectedNoun()} · staged changes apply together`}
        secondary={
          <button
            class="bulk-tag-clear"
            disabled={isSaving() || union().length === 0}
            onClick={clearAll}
            type="button"
          >
            Clear all tags…
          </button>
        }
        title="Tags"
      >
        <section class="bulk-tag-section">
          <span class="bulk-panel-label">Add a tag</span>
          <TagsField
            ariaLabel="Add a tag"
            maxSuggestions={9}
            onChange={handleAddChange}
            onHandle={(handle?: TagsFieldHandle): void => {
              tagsFieldState.handle = handle;
            }}
            placeholder="Type a tag and press Enter"
            showClearAll={false}
            suggestionCounts={suggestionCounts()}
            suggestionTotal={selectedCount()}
            value={stagedAdd()}
            vocabulary={suggestions()}
          />
          <Show when={properties.vocabularyLoading === true}>
            <p class="bulk-tag-hint">Loading suggestions…</p>
          </Show>
          <Show
            when={
              properties.vocabularyLoading !== true &&
              (properties.vocabularyError?.length ?? 0) > 0
            }
          >
            <p class="bulk-tag-hint">
              Suggestions unavailable · the selection&apos;s own tags are still
              listed.
            </p>
          </Show>
        </section>
        <BulkTagListSection
          onStageRemoval={stageRemoval}
          onUnstageRemoval={unstageRemoval}
          rows={union()}
          selectedCount={selectedCount()}
          stagedRemove={stagedRemove()}
        />
      </BulkPanel>
    );
  };

export default BulkTagPanel;
