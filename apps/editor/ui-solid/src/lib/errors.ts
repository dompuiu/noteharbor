import textValue from "./text";

// Error objects reach the UI from the API layer, the desktop bridge, and the
// Server. The note editor paths unwrap them here.
const errorDetail = function errorDetail(error: unknown): string {
    if (Error.isError(error)) {
      return error.message;
    }

    if (typeof error === "string") {
      return error;
    }

    if (typeof error === "object" && error !== null && "message" in error) {
      const { message } = error as { readonly message?: unknown };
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
