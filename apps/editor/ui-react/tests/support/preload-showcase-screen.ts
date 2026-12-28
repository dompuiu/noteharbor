// Load the lazy Showcase route before the first render, outside Testing
// Library's async wait, so the transform cost never counts against find* time.
const preloadShowcaseScreen =
  async function preloadShowcaseScreen(): Promise<void> {
    await import("../../src/components/showcase-screen");
  };

export default preloadShowcaseScreen;
