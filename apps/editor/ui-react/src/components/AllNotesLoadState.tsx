import { TableCard } from "./TableCard";
import { TableLoadErrorBody, TableLoadingBody } from "./TableLoadBodies";

interface AllNotesLoadStateProps {
  error: string;
  loading: boolean;
  onRetry: () => void;
}

// The All notes card while the library loads or when it fails. A failure
// names the device's data as unaffected and offers the one retry.
export function AllNotesLoadState({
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
    return null;
  }

  return (
    <TableCard cardClassName="table-loading">
      <TableLoadingBody detail="Reading every collection on this device." />
    </TableCard>
  );
}
