// Error objects reach the UI from the API layer, from the desktop bridge, and
// from stores that throw plain objects. Every screen shows the same sentence,
// so the unwrapping lives in one place.
export function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") {
      return message;
    }
  }

  return String(error ?? "");
}
