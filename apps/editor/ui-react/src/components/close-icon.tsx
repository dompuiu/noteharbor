"use no memo";

import type { JSX } from "react";

const DEFAULT_CLOSE_ICON_SIZE = 16,
  CloseIconPath = function CloseIconPath({
    strokeLinejoin,
  }: {
    readonly strokeLinejoin: "round" | undefined;
  }): JSX.Element {
    return (
      <path
        d="M6 6l12 12M18 6L6 18"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin={strokeLinejoin}
        strokeWidth="2"
      />
    );
  },
  CloseIcon = function CloseIcon({
    size = DEFAULT_CLOSE_ICON_SIZE,
    strokeLinejoin,
  }: CloseIconProperties): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        focusable="false"
        height={size}
        viewBox="0 0 24 24"
        width={size}
      >
        <CloseIconPath strokeLinejoin={strokeLinejoin} />
      </svg>
    );
  };

interface CloseIconProperties {
  readonly size?: number;
  readonly strokeLinejoin?: "round";
}

export default CloseIcon;
