import type DomainTypes from "../types/domain";

// The distinct tag names a note list carries, original spelling, sorted for a
// Suggestion list. Screens that filter or edit tags share this one walk so a
// Change to the note shape lands in one place.
const sortedTagNames = function sortedTagNames(
    seen: Readonly<Map<string, string>>,
  ): readonly string[] {
    const names: string[] = [];

    for (const name of seen.values()) {
      names.push(name);
    }

    names.sort((left, right) => left.localeCompare(right));
    return names;
  },
  collectTagNames = function collectTagNames(
    notes?: readonly DomainTypes.Note[],
  ): readonly string[] {
    const seen = new Map<string, string>(),
      allNotes = notes ?? [];

    for (const note of allNotes) {
      for (const tag of note.tags) {
        const name = tag.name.trim(),
          key = name.toLowerCase(),
          isNew = name.length > 0 && !seen.has(key);

        if (isNew) {
          seen.set(key, name);
        }
      }
    }

    return sortedTagNames(seen);
  };

export default collectTagNames;
