import textValue from "./text";

const isTruthyEnvironmentValue = function isTruthyEnvironmentValue(
    value: unknown,
  ): boolean {
    const normalized = textValue(value ?? "")
      .trim()
      .toLowerCase();

    return ["1", "true", "yes", "on"].includes(normalized);
  },
  doesDetectDesktopRuntime = function doesDetectDesktopRuntime(): boolean {
    return (
      isTruthyEnvironmentValue(import.meta.env.VITE_DESKTOP_RUNTIME) ||
      Boolean(globalThis.noteHarborDesktop)
    );
  },
  isDesktopRuntime = doesDetectDesktopRuntime();

export default isDesktopRuntime;
