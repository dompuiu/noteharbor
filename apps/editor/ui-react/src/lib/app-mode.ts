import textValue from "./text";

const parseBooleanEnv = function parseBooleanEnv(value: unknown): boolean {
    const normalized = textValue(value ?? "")
      .trim()
      .toLowerCase();

    return ["1", "true", "yes", "on"].includes(normalized);
  },
  detectDesktopRuntime = function detectDesktopRuntime(): boolean {
    if (parseBooleanEnv(import.meta.env.VITE_DESKTOP_RUNTIME)) {
      return true;
    }

    if (globalThis.noteHarborDesktop) {
      return true;
    }

    return false;
  },
  isDesktopRuntime = detectDesktopRuntime();

export default isDesktopRuntime;
