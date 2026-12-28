const errorMessage = function errorMessage(error: unknown): string {
  if (Error.isError(error)) {
    return error.message;
  }
  return String(error);
};

export default errorMessage;
