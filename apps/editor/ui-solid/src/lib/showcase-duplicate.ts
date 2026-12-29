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
const hasCategoryPlacementSolid = function hasCategoryPlacementSolid(
    showcaseSolid: DomainTypes.Showcase,
    categoryIdSolid: number | undefined,
  ): boolean {
    return (
      categoryIdSolid !== undefined &&
      showcaseSolid.category_ids.includes(categoryIdSolid)
    );
  },
  entryCountLabelSolid = function entryCountLabelSolid(
    showcaseSolid: DomainTypes.Showcase,
  ): string {
    let countSolid = 0,
      textSolid = "entries";
    if (Number.isInteger(showcaseSolid.entry_count)) {
      countSolid = showcaseSolid.entry_count;
    }

    if (countSolid === 1) {
      textSolid = "entry";
    }
    return `${countSolid} ${textSolid}`;
  },
  showcaseDuplicateModuleSolid = {
    entryCountLabel: entryCountLabelSolid,
    placesCategory: hasCategoryPlacementSolid,
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { DuplicateTreeState };

export default showcaseDuplicateModuleSolid;
