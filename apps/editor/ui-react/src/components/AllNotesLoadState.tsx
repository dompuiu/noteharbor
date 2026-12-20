import { TableLoadErrorBody, TableLoadingBody } from "./TableLoadBodies";
import { TableCard } from "./TableCard";

interface AllNotesLoadStateProps {
  error: string;
  loading: boolean;
  onRetry: () => void;
}

// The All notes card while the library loads or when it fails. A failure
// Names the device's data as unaffected and offers the one retry.
export const AllNotesLoadState = function AllNotesLoadState({
  error,
  loading,
  onRetry,
}: AllNotesLoadStateProps) {
  if (error) {
    return (
      <TableCard cardClassName="table-load-error">
        <TableLoadErrorBody
          error={error}
          errorTitle="Couldn’t load notes."
          onRetry={onRetry}
        />
      </TableCard>
    );
  }

  if (!loading) {
    return undefined;
  }

  return (
    <TableCard cardClassName="table-loading">
      <TableLoadingBody detail="Reading every collection on this device." />
    </TableCard>
  );
};
