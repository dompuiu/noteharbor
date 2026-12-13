// Error objects reach the UI from the API layer, from the desktop bridge, and
// from stores that throw plain objects. The note editor paths unwrap them here;
// older screens still carry their own copy.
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
