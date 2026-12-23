import type DomainTypes from "../types/domain";

interface DuplicateTreeChoice {
  readonly id: number;
  readonly path: readonly string[];
}

interface DuplicateTreeState {
  readonly status: "loading" | "ready" | "failed";
  readonly choices: readonly DuplicateTreeChoice[];
  readonly error: string;
}

// The list already carries each Showcase's placed pool labels, so a target
// That cannot take this category is disabled without reading every other
// Tree. A stale list still meets the server's own one-placement-per-label
// Rule.
const hasCategoryPlacement = function hasCategoryPlacement(
    showcase: DomainTypes.Showcase,
    categoryId: number | undefined,
  ): boolean {
    return (
      categoryId !== undefined && showcase.category_ids.includes(categoryId)
    );
  },
  entryCountLabel = function entryCountLabel(
    showcase: DomainTypes.Showcase,
  ): string {
    let count = 0,
      text = "entries";
    if (Number.isInteger(showcase.entry_count)) {
      count = showcase.entry_count;
    }

    if (count === 1) {
      text = "entry";
    }
    return `${count} ${text}`;
  },
  showcaseDuplicateModule = {
    entryCountLabel,
    placesCategory: hasCategoryPlacement,
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { DuplicateTreeState };

export default showcaseDuplicateModule;
