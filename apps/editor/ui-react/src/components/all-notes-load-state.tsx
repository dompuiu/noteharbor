"use no memo";

import type { JSX } from "react";
import TableCard from "./table-card";
import tableLoadBodiesModule from "./table-load-bodies";

interface AllNotesLoadStateProperties {
  readonly error: string;
  readonly loading: boolean;
  readonly onRetry: () => void;
}

// The All notes card while the library loads or when it fails. A failure
// Names the device's data as unaffected and offers the one retry.
const { TableLoadErrorBody, TableLoadingBody } = tableLoadBodiesModule,
  AllNotesErrorState = function AllNotesErrorState({
    error,
    onRetry,
  }: {
    readonly error: string;
    readonly onRetry: () => void;
  }): JSX.Element {
    return (
      <TableCard cardClassName="table-load-error">
        <TableLoadErrorBody
          error={error}
          errorTitle="Couldn’t load notes."
          onRetry={onRetry}
        />
      </TableCard>
    );
  },
  AllNotesLoadingState = function AllNotesLoadingState(): JSX.Element {
    return (
      <TableCard cardClassName="table-loading">
        <TableLoadingBody detail="Reading every collection on this device." />
      </TableCard>
    );
  },
  AllNotesLoadState = function AllNotesLoadState({
    error,
    loading,
    onRetry,
  }: AllNotesLoadStateProperties): JSX.Element | undefined {
    if (error) {
      return <AllNotesErrorState error={error} onRetry={onRetry} />;
    }

    if (!loading) {
      return undefined;
    }

    return <AllNotesLoadingState />;
  };

export default AllNotesLoadState;
