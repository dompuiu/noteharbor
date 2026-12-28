import type { JSX } from "@solidjs/web";
import decorativeSvgReference from "../lib/svg-a11y";

interface CloseIconProperties {
  readonly size?: number;
  readonly strokeLinejoin?: "round";
}

const DEFAULT_CLOSE_ICON_SIZE = 16,
  CloseIconPath = function CloseIconPath(properties: {
    readonly strokeLinejoin: "round" | undefined;
  }): JSX.Element {
    return (
      <path
        d="M6 6l12 12M18 6L6 18"
        fill="none"
        stroke="currentColor"
        stroke-linecap="round"
        stroke-linejoin={properties.strokeLinejoin}
        stroke-width="2"
      />
    );
  },
  CloseIcon = function CloseIcon(properties: CloseIconProperties): JSX.Element {
    const size = (): number => properties.size ?? DEFAULT_CLOSE_ICON_SIZE;
    return (
      <svg
        aria-hidden="true"
        ref={decorativeSvgReference}
        height={size()}
        viewBox="0 0 24 24"
        width={size()}
      >
        <CloseIconPath strokeLinejoin={properties.strokeLinejoin} />
      </svg>
    );
  };

export default CloseIcon;
