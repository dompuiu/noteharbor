// The filter field commits in one of two modes. Replace, the default, clears
// Every existing chip and commits only the new values; Add widens the
// Same-field OR and keeps the other fields. The mode is one app-wide
// Preference, so it lives under its own key: the table's structural payload is
// Deliberately filter-free and must stay that way.
// Anything that is not the Add value is Replace, so a missing or corrupt
// Preference can never leave the field without a working mode.
let normalizeFilterCommitMode = function normalizeFilterCommitMode(
  value: unknown,
): FilterCommitMode {
  if (value === "add") {
    return "add";
  }
  return defaultFilterCommitMode;
};

const filterCommitModeStorageKey = "noteharbor.filterCommitMode",
  defaultFilterCommitMode: FilterCommitMode = "replace",
  commitModeLabel = function commitModeLabel(mode: FilterCommitMode): string {
    if (mode === "add") {
      return "Add";
    }
    return "Replace";
  },
  otherCommitMode = function otherCommitMode(
    mode: FilterCommitMode,
  ): FilterCommitMode {
    if (mode === "add") {
      return "replace";
    }
    return "add";
  },
  // A missing, invalid or unreadable value resolves to the default: a broken
  // Preference must never keep the field from committing.
  loadFilterCommitMode = function loadFilterCommitMode(): FilterCommitMode {
    if (typeof window === "undefined") {
      return defaultFilterCommitMode;
    }

    try {
      return normalizeFilterCommitMode(
        window.localStorage.getItem(filterCommitModeStorageKey),
      );
    } catch {
      return defaultFilterCommitMode;
    }
  },
  // A storage failure leaves the in-memory mode in charge; it never blocks the
  // Toggle or the commit that follows it.
  saveFilterCommitMode = function saveFilterCommitMode(
    mode: FilterCommitMode,
  ): void {
    if (typeof window === "undefined") {
      return;
    }

    try {
      window.localStorage.setItem(
        filterCommitModeStorageKey,
        normalizeFilterCommitMode(mode),
      );
    } catch {
      // The mode is already set in memory; there is nothing else to do.
    }
  },
  filterCommitModeModule = {
    commitModeLabel,
    defaultFilterCommitMode,
    filterCommitModeStorageKey,
    loadFilterCommitMode,
    otherCommitMode,
    saveFilterCommitMode,
  };

type FilterCommitMode = "replace" | "add";

export default filterCommitModeModule;
