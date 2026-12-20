import textValue from "./text";
// Error objects reach the UI from the API layer, from the desktop bridge, and
// From stores that throw plain objects. The note editor paths unwrap them here;
// Older screens still carry their own copy.
const errorDetail = function errorDetail(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }

    if (typeof error === "string") {
      return error;
    }

    if (typeof error === "object" && error != undefined && "message" in error) {
      const { message } = error as { message?: unknown };
      if (typeof message === "string") {
        return message;
      }
    }

    return "";
  },
  errorMessage = function errorMessage(error: unknown): string {
    return errorDetail(error) || textValue(error ?? "");
  },
  errorsModule = {
    errorDetail,
    errorMessage,
  };

export default errorsModule;
