import type ApiTypes from "../types/api";
import type { JSX } from "@solidjs/web";
import { createEffect } from "solid-js";

interface ConnectionErrorCopy {
  readonly body: string;
  readonly heading: string;
  readonly label: string;
}

interface ConnectionErrorProperties {
  readonly checking?: boolean;
  readonly onRetry: () => void;
  readonly reason: ApiTypes.ConnectionReason;
}

interface ConnectionErrorActionsProperties {
  readonly checking: boolean;
  readonly onRetry: () => void;
}

interface ConnectionErrorMessageProperties {
  readonly body: string;
  readonly heading: string;
  readonly headingRef: (element: LockedHTMLElement | null) => void;
}

const createConnectionErrorCopy = function createConnectionErrorCopy({
    body,
    heading,
    label,
  }: Readonly<ConnectionErrorCopy>): ConnectionErrorCopy {
    return { body, heading, label };
  },
  COPY = {
    database: createConnectionErrorCopy({
      body: "The editor server is running, but its database isn't responding.",
      heading: "Can't reach the database.",
      label: "Database",
    }),
    generic: createConnectionErrorCopy({
      body: "The editor server answered unexpectedly.",
      heading: "Can't check the connection.",
      label: "Connection",
    }),
    server: createConnectionErrorCopy({
      body: "Start the editor server, then try again.",
      heading: "Can't reach the editor server.",
      label: "Connection",
    }),
  },
  REASSURANCE = "Your notes stay on this device and aren't affected.",
  resolveConnectionErrorCopy = function resolveConnectionErrorCopy(
    reason: ApiTypes.ConnectionReason,
  ): ConnectionErrorCopy {
    if (Object.hasOwn(COPY, reason)) {
      return COPY[reason];
    }
    return COPY.generic;
  },
  resolveRetryLabel = function resolveRetryLabel(isChecking: boolean): string {
    if (isChecking) {
      return "Checking…";
    }
    return "Try again";
  },
  ConnectionErrorLabel = function ConnectionErrorLabel(
    properties: Readonly<{ readonly label: string }>,
  ): JSX.Element {
    return (
      <p class="connection-error-label">
        <span aria-hidden="true" class="connection-error-dot" />
        {properties.label}
      </p>
    );
  },
  ConnectionErrorMessage = function ConnectionErrorMessage(
    properties: Readonly<ConnectionErrorMessageProperties>,
  ): JSX.Element {
    return (
      <div class="connection-error-message" role="alert">
        <h1 ref={properties.headingRef} tabindex={-1}>
          {properties.heading}
        </h1>
        <p class="muted">{properties.body}</p>
      </div>
    );
  },
  ConnectionErrorProgress = function ConnectionErrorProgress(
    properties: Readonly<{ readonly checking: boolean }>,
  ): JSX.Element {
    return (
      <span class="connection-error-progress" role="status">
        {properties.checking && "Checking the connection…"}
      </span>
    );
  },
  ConnectionErrorActions = function ConnectionErrorActions(
    properties: Readonly<ConnectionErrorActionsProperties>,
  ): JSX.Element {
    return (
      <div class="connection-error-actions">
        <button
          class="button button-primary"
          disabled={properties.checking}
          onClick={() => {
            properties.onRetry();
          }}
          type="button"
        >
          {resolveRetryLabel(properties.checking)}
        </button>
        <ConnectionErrorProgress checking={properties.checking} />
      </div>
    );
  },
  // eslint-disable-next-line max-lines-per-function -- card lays out the fixed copy blocks.
  ConnectionErrorCard = function ConnectionErrorCard(
    properties: Readonly<{
      readonly checking: boolean;
      readonly copy: ConnectionErrorCopy;
      readonly headingRef: (element: LockedHTMLElement | null) => void;
      readonly onRetry: () => void;
    }>,
  ): JSX.Element {
    return (
      <div class="panel">
        <ConnectionErrorLabel label={properties.copy.label} />
        <ConnectionErrorMessage
          body={properties.copy.body}
          heading={properties.copy.heading}
          headingRef={properties.headingRef}
        />
        <p class="connection-error-reassurance">{REASSURANCE}</p>
        <ConnectionErrorActions
          checking={properties.checking}
          onRetry={properties.onRetry}
        />
      </div>
    );
  },
  // eslint-disable-next-line max-lines-per-function -- focuses the card heading when the reason changes.
  ConnectionError = function ConnectionError(
    properties: Readonly<ConnectionErrorProperties>,
  ): JSX.Element {
    const heading: { value?: LockedHTMLElement } = {},
      setHeading = function setHeading(
        element: LockedHTMLElement | null,
      ): void {
        heading.value = element ?? undefined;
      },
      copy = (): ConnectionErrorCopy =>
        resolveConnectionErrorCopy(properties.reason),
      isChecking = (): boolean => properties.checking ?? false;

    createEffect(
      () => properties.reason,
      () => {
        heading.value?.focus();
      },
    );

    return (
      <section class="screen-stack narrow-stack connection-error">
        <ConnectionErrorCard
          checking={isChecking()}
          copy={copy()}
          headingRef={setHeading}
          onRetry={properties.onRetry}
        />
      </section>
    );
  };

export default ConnectionError;
