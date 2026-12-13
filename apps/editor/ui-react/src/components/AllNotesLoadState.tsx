import { TableCard } from "./TableCard";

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
        <div className="table-load-error-body">
          <div className="table-load-error-copy" role="alert">
            <h2 className="table-load-error-title">Couldn’t load notes.</h2>
            <p className="table-load-error-detail">{error}</p>
          </div>
          <p className="table-load-error-note">
            Your notes stay on this device and aren’t affected.
          </p>
          <button className="button button-primary" onClick={onRetry} type="button">
            Try again
          </button>
        </div>
      </TableCard>
    );
  }

  if (!loading) {
    return null;
  }

  return (
    <TableCard cardClassName="table-loading">
      <div className="table-loading-body" role="status">
        <p className="table-loading-title">Loading notes…</p>
        <p className="table-loading-detail">
          Reading every collection on this device.
        </p>
      </div>
    </TableCard>
  );
}
