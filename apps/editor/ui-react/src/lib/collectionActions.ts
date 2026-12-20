// Deleting a collection is offered in two places — the table header's inline
// Actions on the view screen and the edit mode's buttons — so the destructive
// Confirmation lives here and cannot drift between them.
const collectionDeleteConfirmation = function collectionDeleteConfirmation(
  name: string,
): {
  body: string;
  confirmLabel: string;
  title: string;
} {
  return {
    body: "This removes the collection and all of its notes. This cannot be undone.",
    confirmLabel: "Delete",
    title: `Delete "${name}"?`,
  };
};

export default collectionDeleteConfirmation;
