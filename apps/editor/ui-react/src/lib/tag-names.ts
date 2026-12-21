import type DomainTypes from "../types/domain";

// The distinct tag names a note list carries, original spelling, sorted for a
// Suggestion list. Screens that filter or edit tags share this one walk so a
// Change to the note shape lands in one place.
const collectTagNames = function collectTagNames(
  notes: readonly DomainTypes.Note[] | undefined,
): string[] {
  const seen = new Map<string, string>();

  (notes ?? []).forEach((note) => {
    note.tags.forEach((tag) => {
      const name = String(tag.name).trim(),
        key = name.toLowerCase();

      if (name && !seen.has(key)) {
        seen.set(key, name);
      }
    });
  });

  {
    const names = [...seen.values()];
    names.sort((left, right) => left.localeCompare(right));
    return names;
  }
};

export default collectTagNames;
