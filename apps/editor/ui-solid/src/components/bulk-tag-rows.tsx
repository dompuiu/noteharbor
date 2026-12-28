/* oxlint-disable eslint/max-lines-per-function -- Component markup and controller setup keep the DOM contract and handlers together. */
import { For, Show } from "solid-js";
import type BulkTagTypes from "./bulk-tag-model.types";
import type { JSX } from "@solidjs/web";
import decorativeSvgReference from "../lib/svg-a11y";

type BulkTagRowProperties = BulkTagTypes["bulkTagRowProperties"];
type BulkTagListSectionProperties =
  BulkTagTypes["bulkTagListSectionProperties"];

const bulkTagRowClassName = function bulkTagRowClassName(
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
  BulkTagRemoveIcon = function BulkTagRemoveIcon(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        ref={decorativeSvgReference}
        height="12"
        viewBox="0 0 24 24"
        width="12"
      >
        <path
          d="M6 6l12 12M18 6L6 18"
          fill="none"
          stroke="currentColor"
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-width="2"
        />
      </svg>
    );
  },
  BulkTagRow = function BulkTagRow(
    properties: BulkTagRowProperties,
  ): JSX.Element {
    return (
      <li class={bulkTagRowClassName(properties.staged)}>
        <span class="bulk-tag-name">{properties.row.name}</span>
        <span
          aria-label={`${properties.row.count} of ${properties.selectedCount} notes`}
          class={bulkTagCountClassName(
            properties.row.count === properties.selectedCount,
          )}
        >
          {properties.row.count}/{properties.selectedCount}
        </span>
        <Show
          when={properties.staged}
          fallback={
            <button
              aria-label={`Remove ${properties.row.name} from the selected notes`}
              class="bulk-tag-remove"
              onClick={(): void => {
                properties.onStageRemoval(properties.row.key);
              }}
              type="button"
            >
              <BulkTagRemoveIcon />
            </button>
          }
        >
          <button
            aria-label={`Undo removal of ${properties.row.name}`}
            class="bulk-tag-undo"
            onClick={(): void => {
              properties.onUnstageRemoval(properties.row.key);
            }}
            type="button"
          >
            undo
          </button>
        </Show>
      </li>
    );
  },
  BulkTagListSection = function BulkTagListSection(
    properties: BulkTagListSectionProperties,
  ): JSX.Element {
    return (
      <section class="bulk-tag-section">
        <div class="bulk-tag-section-heading">
          <span class="bulk-panel-label">On these notes</span>
          <span class="bulk-tag-hint">count = how many carry it</span>
        </div>
        <Show when={properties.rows.length > 0}>
          <ul class="bulk-tag-rows">
            <For each={properties.rows} keyed={(row) => row.key}>
              {(row) => {
                const entry = (
                  <BulkTagRow
                    onStageRemoval={properties.onStageRemoval}
                    onUnstageRemoval={properties.onUnstageRemoval}
                    row={row()}
                    selectedCount={properties.selectedCount}
                    staged={properties.stagedRemove.includes(row().key)}
                  />
                );
                return entry;
              }}
            </For>
          </ul>
        </Show>
        <Show when={properties.rows.length === 0}>
          <p class="bulk-tag-empty">The selection carries no tags yet.</p>
        </Show>
      </section>
    );
  };

export default BulkTagListSection;
