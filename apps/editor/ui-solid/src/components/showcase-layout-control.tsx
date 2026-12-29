/* oxlint-disable eslint/arrow-body-style, eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Layout control keeps the radio group, card diagrams, and keyboard rules together. */
import { For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import catalogLayoutModule from "../lib/catalog-layout";
import reactiveModule from "../lib/reactive";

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

interface ShowcaseLayoutOptionsProperties {
  readonly onChange: (value: string) => void;
  readonly value: string;
}

interface LayoutIconFrameProperties {
  readonly children: JSX.Element;
}

const { CATALOG_LAYOUT_OPTIONS } = catalogLayoutModule,
  { createDomId } = reactiveModule,
  LayoutIconFrameSolid = function LayoutIconFrameSolid(
    properties: LayoutIconFrameProperties,
  ): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        class="showcase-layout-icon"
        {...{ focusable: "false" }}
        height="16"
        viewBox="0 0 20 20"
        width="16"
      >
        {properties.children}
      </svg>
    );
  },
  LayoutIconOuterRectSolid = function LayoutIconOuterRectSolid(): JSX.Element {
    return (
      <rect
        fill="none"
        height="15"
        rx="2"
        stroke="currentColor"
        stroke-width="1.4"
        width="15"
        x="2.5"
        y="2.5"
      />
    );
  },
  RailLayoutInnerRectSolid = function RailLayoutInnerRectSolid(): JSX.Element {
    return (
      <rect
        fill="none"
        height="9"
        rx="1"
        stroke="currentColor"
        stroke-width="1.4"
        width="5.5"
        x="5"
        y="5.5"
      />
    );
  },
  RailLayoutLinesSolid = function RailLayoutLinesSolid(): JSX.Element {
    return (
      <path
        d="M12.8 6.6h2.2M12.8 9.8h2.2M12.8 13h2.2"
        fill="none"
        stroke="currentColor"
        stroke-linecap="round"
        stroke-width="1.4"
      />
    );
  },
  CaptionLayoutPhotoSolid = function CaptionLayoutPhotoSolid(): JSX.Element {
    return (
      <rect
        fill="none"
        height="5.5"
        rx="1"
        stroke="currentColor"
        stroke-width="1.4"
        width="9"
        x="5.5"
        y="5"
      />
    );
  },
  CaptionLayoutLinesSolid = function CaptionLayoutLinesSolid(): JSX.Element {
    return (
      <path
        d="M5.5 13.4h6M5.5 15.6h4"
        fill="none"
        stroke="currentColor"
        stroke-linecap="round"
        stroke-width="1.4"
      />
    );
  },
  RailLayoutIconSolid = function RailLayoutIconSolid(): JSX.Element {
    return (
      <LayoutIconFrameSolid>
        <LayoutIconOuterRectSolid />
        <RailLayoutInnerRectSolid />
        <RailLayoutLinesSolid />
      </LayoutIconFrameSolid>
    );
  },
  CaptionLayoutIconSolid = function CaptionLayoutIconSolid(): JSX.Element {
    return (
      <LayoutIconFrameSolid>
        <LayoutIconOuterRectSolid />
        <CaptionLayoutPhotoSolid />
        <CaptionLayoutLinesSolid />
      </LayoutIconFrameSolid>
    );
  },
  LayoutIconSolid = function LayoutIconSolid(
    properties: LayoutIconProperties,
  ): JSX.Element {
    return (
      <Show
        fallback={<CaptionLayoutIconSolid />}
        when={properties.name === "rail"}
      >
        <RailLayoutIconSolid />
      </Show>
    );
  },
  LayoutRadioSolid = function LayoutRadioSolid(
    properties: ShowcaseLayoutOptionProperties,
  ): JSX.Element {
    return (
      <input
        aria-label={properties.option.label}
        checked={properties.value === properties.option.value}
        name="showcase-catalog-layout"
        onChange={(): void => {
          properties.onChange(properties.option.value);
        }}
        type="radio"
        value={properties.option.value}
      />
    );
  },
  ShowcaseLayoutOptionSolid = function ShowcaseLayoutOptionSolid(
    properties: ShowcaseLayoutOptionProperties,
  ): JSX.Element {
    return (
      <label class="showcase-layout-option" title={properties.option.label}>
        <LayoutRadioSolid
          onChange={properties.onChange}
          option={properties.option}
          value={properties.value}
        />
        <LayoutIconSolid name={properties.option.icon} />
        <span class="showcase-layout-label">{properties.option.label}</span>
      </label>
    );
  },
  ShowcaseLayoutOptionsSolid = function ShowcaseLayoutOptionsSolid(
    properties: ShowcaseLayoutOptionsProperties,
  ): JSX.Element {
    return (
      <div class="showcase-layout-options">
        <For each={CATALOG_LAYOUT_OPTIONS} keyed={(option) => option.value}>
          {(option) => {
            return (
              <ShowcaseLayoutOptionSolid
                onChange={properties.onChange}
                option={option()}
                value={properties.value}
              />
            );
          }}
        </For>
      </div>
    );
  },
  createLayoutKeyDownSolid = function createLayoutKeyDownSolid(
    properties: ShowcaseLayoutControlProperties,
  ): (event: LockedDOMKeyboardEvent) => void {
    return (event): void => {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        properties.onArrowDown?.();
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
      }
    };
  },
  ShowcaseLayoutControl = function ShowcaseLayoutControl(
    properties: ShowcaseLayoutControlProperties,
  ): JSX.Element {
    const labelIdSolid = createDomId("showcase-layout");
    return (
      <div
        aria-labelledby={labelIdSolid}
        class="showcase-layout-control"
        onKeyDown={createLayoutKeyDownSolid(properties)}
        role="group"
      >
        <span class="showcase-layout-legend" id={labelIdSolid}>
          Card layout
        </span>
        <ShowcaseLayoutOptionsSolid
          onChange={properties.onChange}
          value={properties.value}
        />
      </div>
    );
  };

export default ShowcaseLayoutControl;
