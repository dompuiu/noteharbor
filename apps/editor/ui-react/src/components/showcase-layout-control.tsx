import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import catalogLayoutModule from "../lib/catalog-layout";
import { useId } from "react";

let { CATALOG_LAYOUT_OPTIONS } = catalogLayoutModule;

interface ShowcaseLayoutControlProps {
  onArrowDown?: () => void;
  onChange: (value: string) => void;
  value: string;
}

interface LayoutIconProps {
  name: string;
}

interface ShowcaseLayoutOptionProps {
  onChange: (value: string) => void;
  option: (typeof CATALOG_LAYOUT_OPTIONS)[number];
  value: string;
}

// The two-way catalog card layout control. It is a labelled radio group so a
// Keyboard or screen reader gets one-of-two semantics; the screen owns the
// Remembered value and this stays presentational. Each option prints a small
// Card diagram: caption-over-photo for the Library label, photo-beside-rail
// For the Auction rail. The full name stays as the accessible name and the
// Hover `title`.
//
// A `div[role=group]` (not fieldset/legend) keeps the legend out of the flow,
// Exactly like the photo-size pill beside it.
const LayoutIcon = function LayoutIcon({ name }: LayoutIconProps) {
    if (name === "rail") {
      return (
        <svg
          aria-hidden="true"
          className="showcase-layout-icon"
          focusable="false"
          height="16"
          viewBox="0 0 20 20"
          width="16"
        >
          <rect
            fill="none"
            height="15"
            rx="2"
            stroke="currentColor"
            strokeWidth="1.4"
            width="15"
            x="2.5"
            y="2.5"
          />
          <rect
            fill="none"
            height="9"
            rx="1"
            stroke="currentColor"
            strokeWidth="1.4"
            width="5.5"
            x="5"
            y="5.5"
          />
          <path
            d="M12.8 6.6h2.2M12.8 9.8h2.2M12.8 13h2.2"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeWidth="1.4"
          />
        </svg>
      );
    }

    return (
      <svg
        aria-hidden="true"
        className="showcase-layout-icon"
        focusable="false"
        height="16"
        viewBox="0 0 20 20"
        width="16"
      >
        <rect
          fill="none"
          height="15"
          rx="2"
          stroke="currentColor"
          strokeWidth="1.4"
          width="15"
          x="2.5"
          y="2.5"
        />
        <rect
          fill="none"
          height="5.5"
          rx="1"
          stroke="currentColor"
          strokeWidth="1.4"
          width="9"
          x="5.5"
          y="5"
        />
        <path
          d="M5.5 13.4h6M5.5 15.6h4"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="1.4"
        />
      </svg>
    );
  },
  ShowcaseLayoutOption = function ShowcaseLayoutOption({
    onChange,
    option,
    value,
  }: ShowcaseLayoutOptionProps) {
    return (
      <label className="showcase-layout-option" title={option.label}>
        <input
          aria-label={option.label}
          checked={value === option.value}
          name="showcase-catalog-layout"
          onChange={() => onChange(option.value)}
          type="radio"
          value={option.value}
        />
        <LayoutIcon name={option.icon} />
        <span className="showcase-layout-label">{option.label}</span>
      </label>
    );
  },
  ShowcaseLayoutControl = function ShowcaseLayoutControl({
    onArrowDown,
    onChange,
    value,
  }: ShowcaseLayoutControlProps) {
    const labelId = useId();

    let handleKeyDown = function handleKeyDown(
      event: ReactKeyboardEvent<HTMLDivElement>,
    ) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        onArrowDown?.();
        return;
      }

      if (event.key === "ArrowUp") {
        event.preventDefault();
      }
    };

    return (
      <div
        aria-labelledby={labelId}
        className="showcase-layout-control"
        onKeyDown={handleKeyDown}
        role="group"
      >
        <span className="showcase-layout-legend" id={labelId}>
          Card layout
        </span>
        <div className="showcase-layout-options">
          {CATALOG_LAYOUT_OPTIONS.map((option) => (
            <ShowcaseLayoutOption
              key={option.value}
              onChange={onChange}
              option={option}
              value={value}
            />
          ))}
        </div>
      </div>
    );
  };

export default ShowcaseLayoutControl;
