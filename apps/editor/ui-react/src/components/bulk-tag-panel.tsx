import { type ComponentRef, type JSX, useMemo, useRef, useState } from "react";
import BulkPanel from "./bulk-panel";
import BulkTagListSection from "./bulk-tag-rows";
import type DomainTypes from "../types/domain";
import bulkTagModelModule from "./bulk-tag-model";
import tagsFieldModule from "./tags-field";
import tagsModule from "../lib/tags";

interface BulkTagPanelProperties {
  readonly anchorRef: LockedReferenceObject<LockedElement | null>;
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

const {
    bulkTagAnnouncer,
    bulkTagApplyLabel,
    selectedNotesNoun,
    tagUnion,
    useTagSuggestionCounts,
    useTagSuggestions,
  } = bulkTagModelModule,
  { TagsField } = tagsFieldModule,
  { tagKey } = tagsModule,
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
  }: BulkTagPanelProperties): JSX.Element {
    type TagsFieldHandle = ComponentRef<typeof TagsField>;

    const tagsFieldReference = useRef<TagsFieldHandle | null>(null),
      [stagedAdd, setStagedAdd] = useState<readonly string[]>([]),
      [stagedRemove, setStagedRemove] = useState<readonly string[]>([]),
      union = useMemo(() => tagUnion(notes), [notes]),
      selectedCount = notes.length,
      selectedNoun = selectedNotesNoun(selectedCount),
      suggestions = useTagSuggestions(union, selectedCount, vocabulary),
      suggestionCounts = useTagSuggestionCounts(union),
      stagedCount = stagedAdd.length + stagedRemove.length,
      canApply = !saving && stagedCount > 0,
      announcer = bulkTagAnnouncer(stagedAdd, stagedRemove);
    {
      const handleAddChange = function handleAddChange(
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
          setStagedRemove((current) =>
            current.filter((entry) => entry !== key),
          );
        },
        handleApply = function handleApply(): void {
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
              onClick={() => {
                onClearAll(union.map((row) => row.name));
              }}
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
            {vocabularyLoading && (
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

export default BulkTagPanel;
