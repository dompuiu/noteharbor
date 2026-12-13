import type { Showcase } from "../types/domain";

export interface DuplicateTreeChoice {
  id: number;
  path: string[];
}

export interface DuplicateTreeState {
  status: "loading" | "ready" | "failed";
  choices: DuplicateTreeChoice[];
  error: string;
}

// The list already carries each Showcase's placed pool labels, so a target
// that cannot take this category is disabled without reading every other
// tree. A stale list still meets the server's own one-placement-per-label
// rule.
export function placesCategory(
  showcase: Showcase,
  categoryId: number | null | undefined,
) {
  return (
    categoryId != null && (showcase.category_ids ?? []).includes(categoryId)
  );
}

export function entryCountLabel(showcase: Showcase) {
  const count = Number.isInteger(showcase.entry_count)
    ? showcase.entry_count
    : 0;
  return `${count} ${count === 1 ? "entry" : "entries"}`;
}
