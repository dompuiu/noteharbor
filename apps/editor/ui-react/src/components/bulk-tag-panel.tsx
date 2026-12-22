import {
  type ComponentRef,
  type RefObject,
  useMemo,
  useRef,
  useState,
} from "react";
import BulkPanel from "./bulk-panel";
import type DomainTypes from "../types/domain";
import tagsFieldModule from "./tags-field";
import tagsModule from "../lib/tags";

interface TagUnionRow {
  key: string;
  name: string;
  count: number;
}

interface BulkTagRowProperties {
  onStageRemoval: (key: string) => void;
  onUnstageRemoval: (key: string) => void;
  row: TagUnionRow;
  selectedCount: number;
  staged: boolean;
}

interface BulkTagListSectionProperties {
  onStageRemoval: (key: string) => void;
  onUnstageRemoval: (key: string) => void;
  rows: TagUnionRow[];
  selectedCount: number;
  stagedRemove: string[];
}

const { normalizeTag, tagKey } = tagsModule,
  { TagsField } = tagsFieldModule,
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
    stagedAdd: string[],
    stagedRemove: string[],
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
  bulkTagRowClassName = function bulkTagRowClassName(
    isStaged: boolean,
  ): string {
    if (isStaged) {
      return "bulk-tag-row is-staged";
    }
    return "bulk-tag-row";
  },
  bulkTagCountClassName = function bulkTagCountClassName(
    isAll: boolean,
  ): string {
    if (isAll) {
      return "bulk-tag-count is-all";
    }
    return "bulk-tag-count";
  },
  addTagRow = function addTagRow(
    byKey: Map<string, TagUnionRow>,
    name: string,
    key: string,
  ): void {
    const row = byKey.get(key) ?? { count: 0, key, name };
    row.count += 1;
    byKey.set(key, row);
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
  addNoteTags = function addNoteTags(
    byKey: Map<string, TagUnionRow>,
    note: DomainTypes.Note,
  ): void {
    const seen = new Set<string>();

    for (const tag of note.tags) {
      recordTag(byKey, seen, tag.name);
    }
  },
  tagUnion = function tagUnion(notes: DomainTypes.Note[]): TagUnionRow[] {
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
  BulkTagRemoveIcon = function BulkTagRemoveIcon() {
    return (
      <svg
        aria-hidden="true"
        focusable="false"
        height="12"
        viewBox="0 0 24 24"
        width="12"
      >
        <path
          d="M6 6l12 12M18 6L6 18"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
        />
      </svg>
    );
  },
  BulkTagRow = function BulkTagRow({
    onStageRemoval,
    onUnstageRemoval,
    row,
    selectedCount,
    staged,
  }: BulkTagRowProperties) {
    const rowClassName = bulkTagRowClassName(staged),
      countClassName = bulkTagCountClassName(row.count === selectedCount);

    return (
      <li className={rowClassName}>
        <span className="bulk-tag-name">{row.name}</span>
        <span
          aria-label={`${row.count} of ${selectedCount} notes`}
          className={countClassName}
        >
          {row.count}/{selectedCount}
        </span>
        {Boolean(staged) && (
          <button
            aria-label={`Undo removal of ${row.name}`}
            className="bulk-tag-undo"
            onClick={() => onUnstageRemoval(row.key)}
            type="button"
          >
            undo
          </button>
        )}
        {Boolean(!staged) && (
          <button
            aria-label={`Remove ${row.name} from the selected notes`}
            className="bulk-tag-remove"
            onClick={() => onStageRemoval(row.key)}
            type="button"
          >
            <BulkTagRemoveIcon />
          </button>
        )}
      </li>
    );
  },
  BulkTagListSection = function BulkTagListSection({
    onStageRemoval,
    onUnstageRemoval,
    rows,
    selectedCount,
    stagedRemove,
  }: BulkTagListSectionProperties) {
    return (
      <section className="bulk-tag-section">
        <div className="bulk-tag-section-heading">
          <span className="bulk-panel-label">On these notes</span>
          <span className="bulk-tag-hint">count = how many carry it</span>
        </div>
        {rows.length > 0 && (
          <ul className="bulk-tag-rows">
            {rows.map((row) => {
              const returnValue = (
                <BulkTagRow
                  key={row.key}
                  onStageRemoval={onStageRemoval}
                  onUnstageRemoval={onUnstageRemoval}
                  row={row}
                  selectedCount={selectedCount}
                  staged={stagedRemove.includes(row.key)}
                />
              );
              return returnValue;
            })}
          </ul>
        )}
        {rows.length === 0 && (
          <p className="bulk-tag-empty">The selection carries no tags yet.</p>
        )}
      </section>
    );
  },
  useTagSuggestions = function useTagSuggestions(
    union: TagUnionRow[],
    selectedCount: number,
    vocabulary: string[],
  ): string[] {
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

        if (!key || everyNoteKeys.has(key) || byKey.has(key)) {
          continue;
        }

        byKey.set(key, normalized);
      }

      for (const tag of byKey.values()) {
        uniqueTags.push(tag);
      }

      return uniqueTags;
    }, [selectedCount, union, vocabulary]);
  },
  useTagSuggestionCounts = function useTagSuggestionCounts(
    union: TagUnionRow[],
  ): Record<string, number> {
    return useMemo(
      () => Object.fromEntries(union.map((row) => [row.key, row.count])),
      [union],
    );
  },
  BulkTagPanel = function BulkTagPanel({
    anchorRef,
    error = "",
    notes = [],
    onApply,
    onClearAll,
    onClose,
    saving = false,
    vocabulary = [],
    vocabularyError = "",
    vocabularyLoading = false,
  }: BulkTagPanelProperties) {
    type TagsFieldHandle = ComponentRef<typeof TagsField>;

    const tagsFieldReference = useRef<TagsFieldHandle | null>(null),
      [stagedAdd, setStagedAdd] = useState<string[]>([]),
      [stagedRemove, setStagedRemove] = useState<string[]>([]),
      union = useMemo(() => tagUnion(notes), [notes]),
      selectedCount = notes.length,
      selectedNoun = selectedNotesNoun(selectedCount),
      suggestions = useTagSuggestions(union, selectedCount, vocabulary),
      suggestionCounts = useTagSuggestionCounts(union),
      stagedCount = stagedAdd.length + stagedRemove.length,
      canApply = !saving && stagedCount > 0,
      announcer = bulkTagAnnouncer(stagedAdd, stagedRemove);
    {
      const handleAddChange = function handleAddChange(next: string[]) {
          setStagedAdd(next);

          const keys = new Set(next.map((tag) => tagKey(tag)));
          setStagedRemove((current) => {
            if (current.some((key) => keys.has(key))) {
              return current.filter((key) => !keys.has(key));
            }
            return current;
          });
        },
        stageRemoval = function stageRemoval(key: string) {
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
        unstageRemoval = function unstageRemoval(key: string) {
          setStagedRemove((current) =>
            current.filter((entry) => entry !== key),
          );
        },
        handleApply = function handleApply() {
          if (!canApply) {
            return;
          }

          onApply({
            add: stagedAdd,
            remove: union
              .filter((row) => stagedRemove.includes(row.key))
              .map((row) => row.name),
          });
        };

      return (
        <BulkPanel
          anchorRef={anchorRef}
          announcer={announcer}
          error={error}
          focusRef={tagsFieldReference}
          id="bulk-tag-panel"
          onClose={onClose}
          onPrimary={handleApply}
          primaryDisabled={!canApply}
          primaryLabel={bulkTagApplyLabel(selectedCount)}
          saving={saving}
          scope={`${selectedNoun} · staged changes apply together`}
          secondary={
            <button
              className="bulk-tag-clear"
              disabled={saving || union.length === 0}
              onClick={() => onClearAll(union.map((row) => row.name))}
              type="button"
            >
              Clear all tags…
            </button>
          }
          title="Tags"
        >
          <section className="bulk-tag-section">
            <span className="bulk-panel-label">Add a tag</span>
            <TagsField
              ariaLabel="Add a tag"
              maxSuggestions={9}
              onChange={handleAddChange}
              placeholder="Type a tag and press Enter"
              ref={tagsFieldReference}
              showClearAll={false}
              suggestionCounts={suggestionCounts}
              suggestionTotal={selectedCount}
              value={stagedAdd}
              vocabulary={suggestions}
            />
            {Boolean(vocabularyLoading) && (
              <p className="bulk-tag-hint">Loading suggestions…</p>
            )}
            {Boolean(!vocabularyLoading && vocabularyError) && (
              <p className="bulk-tag-hint">
                Suggestions unavailable · the selection&apos;s own tags are
                still listed.
              </p>
            )}
          </section>

          <BulkTagListSection
            onStageRemoval={stageRemoval}
            onUnstageRemoval={unstageRemoval}
            rows={union}
            selectedCount={selectedCount}
            stagedRemove={stagedRemove}
          />
        </BulkPanel>
      );
    }
  };
interface BulkTagPanelProperties {
  anchorRef: RefObject<Element | null>;
  error?: string;
  notes?: DomainTypes.Note[];
  onApply: (change: { add: string[]; remove: string[] }) => void;
  onClearAll: (names: string[]) => void;
  onClose: () => void;
  saving?: boolean;
  vocabulary?: string[];
  vocabularyError?: string;
  vocabularyLoading?: boolean;
}

export default BulkTagPanel;
