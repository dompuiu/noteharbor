import type { ComponentRef, RefObject } from "react";
import { normalizeTag, tagKey } from "../lib/tags";
import { useMemo, useRef, useState } from "react";
import { BulkPanel } from "./BulkPanel";
import type { Note } from "../types/domain";
import { TagsField } from "./TagsField";

interface TagUnionRow {
  key: string;
  name: string;
  count: number;
}

type TagsFieldHandle = ComponentRef<typeof TagsField>;

let tagUnion = function tagUnion(notes: Note[]): TagUnionRow[] {
  const byKey = new Map<string, TagUnionRow>();

  for (const note of notes) {
    const seen = new Set();

    for (const tag of note.tags) {
      const name = normalizeTag(tag.name),
        key = name.toLowerCase();

      if (!key || seen.has(key)) {
        continue;
      }

      seen.add(key);
      {
        const row = byKey.get(key) ?? { count: 0, key, name };
        row.count += 1;
        byKey.set(key, row);
      }
    }
  }

  return [...byKey.values()].sort(
    (left, right) =>
      right.count - left.count ||
      left.name.localeCompare(right.name, undefined, { sensitivity: "base" }),
  );
};

export const BulkTagPanel = function BulkTagPanel({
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
}: BulkTagPanelProps) {
  const tagsFieldRef = useRef<TagsFieldHandle | null>(null),
    [stagedAdd, setStagedAdd] = useState<string[]>([]),
    [stagedRemove, setStagedRemove] = useState<string[]>([]),
    union = useMemo(() => tagUnion(notes), [notes]),
    selectedCount = notes.length;
  let selectedNoun, text;

  if (selectedCount === 1) {
    text = "";
  } else {
    text = "s";
  }
  selectedNoun = `${selectedCount} selected note${text}`;
  // The add combobox only suggests Tags that are not already on every selected
  // Note: adding one of those would change nothing. It still merges the
  // Selection's own Tags in when the vocabulary fetch failed, so the panel
  // Remains usable offline-ish.
  {
    const suggestions = useMemo(() => {
        const everyNoteKeys = new Set(
            union
              .filter((row) => row.count === selectedCount)
              .map((row) => row.key),
          ),
          byKey = new Map<string, string>();

        for (const name of [...vocabulary, ...union.map((row) => row.name)]) {
          const normalized = normalizeTag(name),
            key = normalized.toLowerCase();

          if (!key || everyNoteKeys.has(key) || byKey.has(key)) {
            continue;
          }

          byKey.set(key, normalized);
        }

        return [...byKey.values()];
      }, [selectedCount, union, vocabulary]),
      suggestionCounts = useMemo<Record<string, number>>(
        () => Object.fromEntries(union.map((row) => [row.key, row.count])),
        [union],
      );

    let handleAddChange = function handleAddChange(next: string[]) {
        setStagedAdd(next);

        const keys = new Set(next.map(tagKey));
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
        setStagedRemove((current) => current.filter((entry) => entry !== key));
      };

    {
      const stagedCount = stagedAdd.length + stagedRemove.length,
        canApply = !saving && stagedCount > 0;

      let handleApply = function handleApply() {
          if (!canApply) {
            return;
          }

          onApply({
            add: stagedAdd,
            remove: union
              .filter((row) => stagedRemove.includes(row.key))
              .map((row) => row.name),
          });
        },
        resolvedAnnouncer,
        resolvedPrimaryLabel,
        content;

      if (stagedCount) {
        let text2;
        if (stagedAdd.length === 1) {
          text2 = "";
        } else {
          text2 = "s";
        }
        resolvedAnnouncer = `${stagedAdd.length} tag${text2} to add, ${stagedRemove.length} to remove.`;
      } else {
        resolvedAnnouncer = "";
      }

      if (selectedCount === 1) {
        resolvedPrimaryLabel = "";
      } else {
        resolvedPrimaryLabel = "s";
      }

      if (union.length > 0) {
        content = (
          <ul className="bulk-tag-rows">
            {union.map((row) => {
              const staged = stagedRemove.includes(row.key);

              let resolvedClassName, resolvedClassName2, content;
              if (staged) {
                resolvedClassName = " is-staged";
              } else {
                resolvedClassName = "";
              }

              if (row.count === selectedCount) {
                resolvedClassName2 = " is-all";
              } else {
                resolvedClassName2 = "";
              }

              if (staged) {
                content = (
                  <button
                    aria-label={`Undo removal of ${row.name}`}
                    className="bulk-tag-undo"
                    onClick={() => unstageRemoval(row.key)}
                    type="button"
                  >
                    undo
                  </button>
                );
              } else {
                content = (
                  <button
                    aria-label={`Remove ${row.name} from the selected notes`}
                    className="bulk-tag-remove"
                    onClick={() => stageRemoval(row.key)}
                    type="button"
                  >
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
                  </button>
                );
              }
              return (
                <li
                  className={`bulk-tag-row${resolvedClassName}`}
                  key={row.key}
                >
                  <span className="bulk-tag-name">{row.name}</span>
                  <span
                    aria-label={`${row.count} of ${selectedCount} notes`}
                    className={`bulk-tag-count${resolvedClassName2}`}
                  >
                    {row.count}/{selectedCount}
                  </span>
                  {content}
                </li>
              );
            })}
          </ul>
        );
      } else {
        content = (
          <p className="bulk-tag-empty">The selection carries no tags yet.</p>
        );
      }
      return (
        <BulkPanel
          anchorRef={anchorRef}
          announcer={resolvedAnnouncer}
          error={error}
          focusRef={tagsFieldRef}
          id="bulk-tag-panel"
          onClose={onClose}
          onPrimary={handleApply}
          primaryDisabled={!canApply}
          primaryLabel={`Apply to ${selectedCount} note${resolvedPrimaryLabel}`}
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
              ref={tagsFieldRef}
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
                Suggestions unavailable · the selection's own tags are still
                listed.
              </p>
            )}
          </section>

          <section className="bulk-tag-section">
            <div className="bulk-tag-section-heading">
              <span className="bulk-panel-label">On these notes</span>
              <span className="bulk-tag-hint">count = how many carry it</span>
            </div>
            {content}
          </section>
        </BulkPanel>
      );
    }
  }
};

interface BulkTagPanelProps {
  anchorRef: RefObject<Element | null>;
  error?: string;
  notes?: Note[];
  onApply: (change: { add: string[]; remove: string[] }) => void;
  onClearAll: (names: string[]) => void;
  onClose: () => void;
  saving?: boolean;
  vocabulary?: string[];
  vocabularyError?: string;
  vocabularyLoading?: boolean;
}
