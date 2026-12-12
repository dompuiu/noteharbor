function parseBooleanEnv(value: unknown): boolean {
  const normalized = String(value ?? "")
    .trim()
    .toLowerCase();

  return ["1", "true", "yes", "on"].includes(normalized);
}

function detectDesktopRuntime(): boolean {
  if (parseBooleanEnv(import.meta.env.VITE_DESKTOP_RUNTIME)) {
    return true;
  }

  if (typeof window !== "undefined" && window.noteHarborDesktop) {
    return true;
  }

  return false;
}

const isDesktopRuntime = detectDesktopRuntime();

export { isDesktopRuntime };
