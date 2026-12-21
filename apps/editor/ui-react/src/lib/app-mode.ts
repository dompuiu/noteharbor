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
    if (isTruthyEnvironmentValue(import.meta.env.VITE_DESKTOP_RUNTIME)) {
      return true;
    }

    if (globalThis.noteHarborDesktop) {
      return true;
    }

    return false;
  },
  isDesktopRuntime = doesDetectDesktopRuntime();

export default isDesktopRuntime;
