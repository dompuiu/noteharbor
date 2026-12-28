// Load the lazy All notes route before the first render, outside Testing
// Library's async wait, so the transform cost never counts against find* time.
const preloadAllNotesScreen =
  async function preloadAllNotesScreen(): Promise<void> {
    await import("../../src/components/all-notes-screen");
  };

export default preloadAllNotesScreen;
