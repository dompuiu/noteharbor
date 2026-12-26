"use no memo";

import { type JSX, useEffect, useRef } from "react";
import type ApiTypes from "../types/api";

// The shell-level failure state shown in place of the page whenever the editor
// Server or its database can't be reached. Kept in one component so every
// Route reports the same problem the same way, with the sidebar still around
// To navigate with.
interface ConnectionErrorCopy {
  readonly body: string;
  readonly heading: string;
  readonly label: string;
}

interface ConnectionErrorCardProperties {
  readonly actions: ConnectionErrorActionsProperties;
  readonly copy: ConnectionErrorCopy;
  readonly headingRef: LockedReferenceObject<LockedHTMLHeadingElement | null>;
}

interface ConnectionErrorProperties {
  readonly checking?: boolean;
  readonly onRetry: () => void;
  readonly reason: ApiTypes.ConnectionReason;
}

interface ConnectionErrorActionsProperties {
  readonly checking: boolean;
  readonly content: string;
  readonly onRetry: () => void;
}

interface ConnectionErrorLabelProperties {
  readonly label: string;
}

interface ConnectionErrorMessageProperties {
  readonly body: string;
  readonly heading: string;
  readonly headingRef: LockedReferenceObject<LockedHTMLHeadingElement | null>;
}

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
  resolveConnectionErrorCopy = function resolveConnectionErrorCopy(
    reason: ApiTypes.ConnectionReason,
  ): ConnectionErrorCopy {
    const copy = COPY[reason] as
        | (typeof COPY)[ApiTypes.ConnectionReason]
        | undefined,
      { label, heading, body } = copy ?? COPY.generic;
    return { body, heading, label };
  },
  resolveRetryLabel = function resolveRetryLabel(isChecking: boolean): string {
    if (isChecking) {
      return "Checking…";
    }
    return "Try again";
  },
  useConnectionErrorFocus = function useConnectionErrorFocus(
    reason: ApiTypes.ConnectionReason,
  ): LockedReferenceObject<LockedHTMLHeadingElement | null> {
    const headingReference = useRef<HTMLHeadingElement | null>(null);
    // The message replaces the page, so move focus to it; otherwise a keyboard
    // Or screen-reader user is left on an element that no longer exists.
    useEffect(() => {
      headingReference.current?.focus();
    }, [reason]);
    return headingReference;
  },
  ConnectionErrorLabel = function ConnectionErrorLabel({
    label,
  }: ConnectionErrorLabelProperties): JSX.Element {
    return (
      <p className="connection-error-label">
        <span aria-hidden="true" className="connection-error-dot" />
        {label}
      </p>
    );
  },
  ConnectionErrorMessage = function ConnectionErrorMessage({
    body,
    heading,
    headingRef,
  }: ConnectionErrorMessageProperties): JSX.Element {
    return (
      <div className="connection-error-message" role="alert">
        <h1
          ref={(element: LockedHTMLElement | null): void => {
            Reflect.set(headingRef, "current", element);
          }}
          tabIndex={-1}
        >
          {heading}
        </h1>
        <p className="muted">{body}</p>
      </div>
    );
  },
  ConnectionErrorProgress = function ConnectionErrorProgress({
    checking,
  }: {
    readonly checking: boolean;
  }): JSX.Element {
    return (
      <span className="connection-error-progress" role="status">
        {checking && "Checking the connection…"}
      </span>
    );
  },
  ConnectionErrorActions = function ConnectionErrorActions({
    checking,
    content,
    onRetry,
  }: ConnectionErrorActionsProperties): JSX.Element {
    return (
      <div className="connection-error-actions">
        <button
          className="button button-primary"
          disabled={checking}
          onClick={onRetry}
          type="button"
        >
          {content}
        </button>
        <ConnectionErrorProgress checking={checking} />
      </div>
    );
  },
  buildConnectionErrorCardProperties =
    function buildConnectionErrorCardProperties(
      properties: ConnectionErrorProperties,
      headingReference: LockedReferenceObject<LockedHTMLHeadingElement | null>,
      content: string,
    ): ConnectionErrorCardProperties {
      return {
        actions: {
          checking: properties.checking ?? false,
          content,
          onRetry: properties.onRetry,
        },
        copy: resolveConnectionErrorCopy(properties.reason),
        headingRef: headingReference,
      };
    },
  ConnectionErrorCard = function ConnectionErrorCard(
    properties: ConnectionErrorCardProperties,
  ): JSX.Element {
    return (
      <div className="panel">
        <ConnectionErrorLabel label={properties.copy.label} />
        {/* The live region wraps the message only, so the Retry control is not
            inside an assertive alert. */}
        <ConnectionErrorMessage
          body={properties.copy.body}
          heading={properties.copy.heading}
          headingRef={properties.headingRef}
        />
        <p className="connection-error-reassurance">{REASSURANCE}</p>
        <ConnectionErrorActions {...properties.actions} />
      </div>
    );
  },
  ConnectionError = function ConnectionError(
    properties: ConnectionErrorProperties,
  ): JSX.Element {
    const headingReference = useConnectionErrorFocus(properties.reason),
      content = resolveRetryLabel(properties.checking ?? false),
      cardProperties = buildConnectionErrorCardProperties(
        properties,
        headingReference,
        content,
      );
    return (
      <section className="screen-stack narrow-stack connection-error">
        <ConnectionErrorCard {...cardProperties} />
      </section>
    );
  };

export default ConnectionError;
