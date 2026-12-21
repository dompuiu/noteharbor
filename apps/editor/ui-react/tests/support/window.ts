// Testing Library types an event target as Window, while TypeScript types
// `globalThis` as the global object. The test environment aliases the two.
const testWindow = globalThis as unknown as Window;

export default testWindow;
