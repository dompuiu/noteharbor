import { useEffect, useRef } from "react";
import type { ConnectionReason } from "../types/api";

// The shell-level failure state shown in place of the page whenever the editor
// Server or its database can't be reached. Kept in one component so every
// Route reports the same problem the same way, with the sidebar still around
// To navigate with.
const COPY = {
    database: {
      body: "The editor server is running, but its database isn't responding.",
      heading: "Can't reach the database.",
      label: "Database",
    },
    generic: {
      body: "The editor server answered unexpectedly.",
      heading: "Can't check the connection.",
      label: "Connection",
    },
    server: {
      body: "Start the editor server, then try again.",
      heading: "Can't reach the editor server.",
      label: "Connection",
    },
  },
  // The reassurance sits under a rule so the screen answers the question a
  // Local-first catalog has to answer at a failure: are my notes still here?
  REASSURANCE = "Your notes stay on this device and aren't affected.",
  ConnectionError = function ConnectionError({
    checking = false,
    onRetry,
    reason,
  }: ConnectionErrorProps) {
    const headingRef = useRef<HTMLHeadingElement>(null),
      copy = COPY[reason] as (typeof COPY)[ConnectionReason] | undefined,
      { label, heading, body } = copy ?? COPY.generic;

    // The message replaces the page, so move focus to it; otherwise a keyboard
    // Or screen-reader user is left on an element that no longer exists.
    useEffect(() => {
      headingRef.current?.focus();
    }, [reason]);

    let content;
    if (checking) {
      content = "Checking…";
    } else {
      content = "Try again";
    }
    return (
      <section className="screen-stack narrow-stack connection-error">
        <div className="panel">
          <p className="connection-error-label">
            <span aria-hidden="true" className="connection-error-dot" />
            {label}
          </p>
          {/* The live region wraps the message only, so the Retry control is not
            inside an assertive alert. */}
          <div className="connection-error-message" role="alert">
            <h1 ref={headingRef} tabIndex={-1}>
              {heading}
            </h1>
            <p className="muted">{body}</p>
          </div>
          <p className="connection-error-reassurance">{REASSURANCE}</p>
          <div className="connection-error-actions">
            <button
              className="button button-primary"
              disabled={checking}
              onClick={onRetry}
              type="button"
            >
              {content}
            </button>
            <span className="connection-error-progress" role="status">
              {Boolean(checking) && "Checking the connection…"}
            </span>
          </div>
        </div>
      </section>
    );
  };

interface ConnectionErrorProps {
  checking?: boolean;
  onRetry: () => void;
  reason: ConnectionReason;
}

export default ConnectionError;
