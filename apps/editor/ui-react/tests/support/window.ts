// Testing Library types an event target as Window, while TypeScript types
// `globalThis` as the global object. The test environment aliases the two.
const isWindow = function isWindow(value: unknown): value is Window {
    return (
      typeof value === "object" &&
      value != undefined &&
      "document" in value &&
      "addEventListener" in value
    );
  },
  testWindow = (function resolveTestWindow(): Window {
    const candidate: unknown = globalThis;
    if (!isWindow(candidate)) {
      throw new Error("Expected the test window");
    }
    return candidate;
  })();

export default testWindow;
