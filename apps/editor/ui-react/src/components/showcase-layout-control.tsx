import { type JSX, useId } from "react";
import catalogLayoutModule from "../lib/catalog-layout";

interface ShowcaseLayoutControlProperties {
  readonly onArrowDown?: () => void;
  readonly onChange: (value: string) => void;
  readonly value: string;
}

interface LayoutIconProperties {
  readonly name: string;
}

interface ShowcaseLayoutOptionProperties {
  readonly onChange: (value: string) => void;
  readonly option: (typeof CATALOG_LAYOUT_OPTIONS)[number];
  readonly value: string;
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
const { CATALOG_LAYOUT_OPTIONS } = catalogLayoutModule,
  LayoutIcon = function LayoutIcon({
    name,
  }: LayoutIconProperties): JSX.Element {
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
  }: ShowcaseLayoutOptionProperties): JSX.Element {
    return (
      <label className="showcase-layout-option" title={option.label}>
        <input
          aria-label={option.label}
          checked={value === option.value}
          name="showcase-catalog-layout"
          onChange={() => {
            onChange(option.value);
          }}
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
  }: ShowcaseLayoutControlProperties): JSX.Element {
    const labelId = useId(),
      handleKeyDown = function handleKeyDown(
        event: LockedReactKeyboardEvent<LockedHTMLDivElement>,
      ): void {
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
          {CATALOG_LAYOUT_OPTIONS.map((option) => {
            const returnValue = (
              <ShowcaseLayoutOption
                key={option.value}
                onChange={onChange}
                option={option}
                value={value}
              />
            );
            return returnValue;
          })}
        </div>
      </div>
    );
  };

export default ShowcaseLayoutControl;
