import { textValue } from "./text";
// Error objects reach the UI from the API layer, from the desktop bridge, and
// from stores that throw plain objects. The note editor paths unwrap them here;
// older screens still carry their own copy.
export function errorDetail(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === "string") {
    return error;
  }

  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") {
      return message;
    }
  }

  return "";
}

export function errorMessage(error: unknown): string {
  return errorDetail(error) || textValue(error ?? "");
}
