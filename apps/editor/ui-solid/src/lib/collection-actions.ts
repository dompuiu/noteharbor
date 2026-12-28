const collectionDeleteConfirmation = function collectionDeleteConfirmation(
  name: string,
): {
  readonly body: string;
  readonly confirmLabel: string;
  readonly title: string;
} {
  return {
    body: "This removes the collection and all of its notes. This cannot be undone.",
    confirmLabel: "Delete",
    title: `Delete "${name}"?`,
  };
};

export default collectionDeleteConfirmation;
