import type { JSX } from "react";

const DEFAULT_CLOSE_ICON_SIZE = 16,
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
        <path
          d="M6 6l12 12M18 6L6 18"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin={strokeLinejoin}
          strokeWidth="2"
        />
      </svg>
    );
  };

interface CloseIconProperties {
  readonly size?: number;
  readonly strokeLinejoin?: "round";
}

export default CloseIcon;
