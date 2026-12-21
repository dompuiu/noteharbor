import type DomainTypes from "../types/domain";

interface DuplicateTreeChoice {
  id: number;
  path: string[];
}

interface DuplicateTreeState {
  status: "loading" | "ready" | "failed";
  choices: DuplicateTreeChoice[];
  error: string;
}

// The list already carries each Showcase's placed pool labels, so a target
// That cannot take this category is disabled without reading every other
// Tree. A stale list still meets the server's own one-placement-per-label
// Rule.
const placesCategory = function placesCategory(
    showcase: DomainTypes.Showcase,
    categoryId: number | undefined,
  ) {
    return (
      categoryId != undefined && showcase.category_ids.includes(categoryId)
    );
  },
  entryCountLabel = function entryCountLabel(showcase: DomainTypes.Showcase) {
    let count, text;
    if (Number.isInteger(showcase.entry_count)) {
      count = showcase.entry_count;
    } else {
      count = 0;
    }

    if (count === 1) {
      text = "entry";
    } else {
      text = "entries";
    }
    return `${count} ${text}`;
  },
  showcaseDuplicateModule = {
    entryCountLabel,
    placesCategory,
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { DuplicateTreeState };

export default showcaseDuplicateModule;
