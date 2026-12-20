import type { ConnectionReason } from "../types/api";

// The two failures the shell can explain: nothing answered at all ('server'),
// or the server answered but its database did not ('database'). Everything else
// stays with the screen that made the request.
const CONNECTION_REASONS = new Set<string>(["server", "database"]),
  // Screens report a failed *load* here rather than through props, so the shell's
  // one connection state hears it without each parent passing the failure up.
  // Mutations do not report: a failed save keeps its form and its inline error
  // instead of being replaced by the shell card mid-edit.
  listeners = new Set<(reason: ConnectionReason) => void>();

function isConnectionReason(reason: unknown): reason is ConnectionReason {
  return typeof reason === "string" && CONNECTION_REASONS.has(reason);
}

// Returns whether the failure was a connection one, so a caller can promote it
// and skip its own local error in one step.
function reportConnectionFailure(reason: unknown): boolean {
  if (!isConnectionReason(reason)) {
    return false;
  }

  listeners.forEach((listener) => listener(reason));
  return true;
}

function subscribeConnectionFailure(
  listener: (reason: ConnectionReason) => void,
): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export {
  isConnectionReason,
  reportConnectionFailure,
  subscribeConnectionFailure,
};
