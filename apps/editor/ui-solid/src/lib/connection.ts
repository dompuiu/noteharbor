import type ApiTypes from "../types/api";

// The two failures the shell can explain: nothing answered at all ('server'),
// Or the server answered but its database did not ('database'). Everything else
// Stays with the screen that made the request.
const CONNECTION_REASONS = new Set<string>(["server", "database"]),
  // Screens report a failed *load* here rather than through properties, so the shell's
  // One connection state hears it without each parent passing the failure up.
  // Mutations do not report: a failed save keeps its form and its inline error
  // Instead of being replaced by the shell card mid-edit.
  failureListeners = new Set<(reason: ApiTypes.ConnectionReason) => void>(),
  isConnectionReasonValue = function isConnectionReasonValue(
    reason: unknown,
  ): reason is ApiTypes.ConnectionReason {
    return typeof reason === "string" && CONNECTION_REASONS.has(reason);
  },
  // Returns whether the failure was a connection one, so a caller can promote it
  // And skip its own local error in one step.
  doesReportConnectionFailure = function doesReportConnectionFailure(
    reason: unknown,
  ): boolean {
    if (!isConnectionReasonValue(reason)) {
      return false;
    }

    failureListeners.forEach((listener) => {
      listener(reason);
    });
    return true;
  },
  onConnectionFailure = function onConnectionFailure(
    listener: (reason: ApiTypes.ConnectionReason) => void,
  ): () => void {
    failureListeners.add(listener);
    return () => {
      failureListeners.delete(listener);
    };
  },
  connectionModule = {
    isConnectionReason: isConnectionReasonValue,
    reportConnectionFailure: doesReportConnectionFailure,
    subscribeConnectionFailure: onConnectionFailure,
  };

export default connectionModule;
