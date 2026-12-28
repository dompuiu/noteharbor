/* oxlint-disable eslint/max-lines -- The module holds one related icon or controller table together. */
import { Match, Show, Switch } from "solid-js";
import type { JSX } from "@solidjs/web";
import decorativeSvgReference from "../lib/svg-a11y";

interface MenuIconProperties {
  readonly elementClass?: string;
  readonly name: string;
}

/* oxlint-disable eslint/max-lines-per-function -- static switch over the icon set. */
const MENU_ICON_NAMES = new Set([
    "arrow-down",
    "arrow-up",
    "check-circle",
    "circle",
    "clear-cover",
    "copy",
    "cover",
    "delete",
    "details",
    "edit",
    "group-add",
    "insert",
    "move",
    "note-add",
    "open",
    "replace",
    "shell-add",
    "siblings",
    "source",
  ]),
  glyphFor = function glyphFor(name: string): JSX.Element {
    return (
      <Switch>
        <Match when={name === "arrow-down"}>
          <path
            d="M12 5v14m0 0-6-6m6 6 6-6"
            fill="none"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
          />
        </Match>
        <Match when={name === "arrow-up"}>
          <path
            d="M12 19V5m0 0-6 6m6-6 6 6"
            fill="none"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
          />
        </Match>
        <Match when={name === "check-circle"}>
          <circle
            cx="12"
            cy="12"
            fill="none"
            r="9"
            stroke="currentColor"
            stroke-width="2"
          />
          <path
            d="m8 12 2.5 2.5L16 9"
            fill="none"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
          />
        </Match>
        <Match when={name === "circle"}>
          <circle
            cx="12"
            cy="12"
            fill="none"
            r="9"
            stroke="currentColor"
            stroke-width="2"
          />
        </Match>
        <Match when={name === "clear-cover"}>
          <path
            d="m4 16 4-4 2.5 2.5M14 13l2-2 4 4"
            fill="none"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
          />
          <path
            d="M4 6h16M6 6l1 13a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-13M10 3h4"
            fill="none"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
          />
        </Match>
        <Match when={name === "copy"}>
          <rect
            fill="none"
            height="11"
            rx="2"
            stroke="currentColor"
            stroke-width="2"
            width="11"
            x="9"
            y="9"
          />
          <path
            d="M6 15H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v1"
            fill="none"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
          />
        </Match>
        <Match when={name === "cover"}>
          <rect
            fill="none"
            height="16"
            rx="2"
            stroke="currentColor"
            stroke-width="2"
            width="18"
            x="3"
            y="4"
          />
          <path
            d="m4 17 5-5 3 3 3-3 5 5"
            fill="none"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
          />
          <circle cx="9" cy="9" fill="currentColor" r="1.6" />
        </Match>
        <Match when={name === "delete"}>
          <path
            d="M5 7h14"
            fill="none"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-width="2"
          />
          <path
            d="M9 7V5h6v2"
            fill="none"
            stroke="currentColor"
            stroke-linejoin="round"
            stroke-width="2"
          />
          <path
            d="M8 7l1 12h6l1-12"
            fill="none"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
          />
        </Match>
        <Match when={name === "details"}>
          <path
            d="M4 7h9M17 7h3M4 17h3M11 17h9"
            fill="none"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-width="2"
          />
          <circle
            cx="15"
            cy="7"
            fill="none"
            r="2.5"
            stroke="currentColor"
            stroke-width="2"
          />
          <circle
            cx="9"
            cy="17"
            fill="none"
            r="2.5"
            stroke="currentColor"
            stroke-width="2"
          />
        </Match>
        <Match when={name === "edit"}>
          <path
            d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17v3Z"
            fill="none"
            stroke="currentColor"
            stroke-linejoin="round"
            stroke-width="2"
          />
          <path
            d="M13.5 6.5l3 3"
            fill="none"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-width="2"
          />
        </Match>
        <Match when={name === "group-add"}>
          <path
            d="M3 7a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v1"
            fill="none"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
          />
          <path
            d="M3 7v10a2 2 0 0 0 2 2h7"
            fill="none"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-width="2"
          />
          <path
            d="M18 14v6m-3-3h6"
            fill="none"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-width="2"
          />
        </Match>
        <Match when={name === "insert"}>
          <path
            d="M12 4v10M7 9h10"
            fill="none"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-width="2"
          />
          <path
            d="M5 19h14"
            fill="none"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-width="2"
          />
        </Match>
        <Match when={name === "move"}>
          <path
            d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"
            fill="none"
            stroke="currentColor"
            stroke-linejoin="round"
            stroke-width="2"
          />
          <path
            d="M12 16v-5m0 0-2.5 2.5M12 11l2.5 2.5"
            fill="none"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
          />
        </Match>
        <Match when={name === "note-add"}>
          <path
            d="M6 3h8l4 4v6"
            fill="none"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
          />
          <path
            d="M14 3v4h4"
            fill="none"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
          />
          <path
            d="M6 3a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h7"
            fill="none"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-width="2"
          />
          <path
            d="M18 14v6m-3-3h6"
            fill="none"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-width="2"
          />
        </Match>
        <Match when={name === "open"}>
          <path
            d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z"
            fill="none"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
          />
          <circle
            cx="12"
            cy="12"
            fill="none"
            r="3"
            stroke="currentColor"
            stroke-width="2"
          />
        </Match>
        <Match when={name === "replace"}>
          <path
            d="M4 8h13m0 0-3-3m3 3-3 3"
            fill="none"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
          />
          <path
            d="M20 16H7m0 0 3-3m-3 3 3 3"
            fill="none"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
          />
        </Match>
        <Match when={name === "shell-add"}>
          <rect
            fill="none"
            height="8"
            rx="1.5"
            stroke="currentColor"
            stroke-width="2"
            width="8"
            x="3"
            y="3"
          />
          <rect
            fill="none"
            height="8"
            rx="1.5"
            stroke="currentColor"
            stroke-width="2"
            width="8"
            x="3"
            y="13"
          />
          <path
            d="M17 14v6m-3-3h6"
            fill="none"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-width="2"
          />
        </Match>
        <Match when={name === "siblings"}>
          <path
            d="M7 4h10a2 2 0 0 1 2 2v9M4 8h10a2 2 0 0 1 2 2v10H6a2 2 0 0 1-2-2V8Z"
            fill="none"
            stroke="currentColor"
            stroke-linejoin="round"
            stroke-width="2"
          />
        </Match>
        <Match when={name === "source"}>
          <path
            d="M14 4h6v6M20 4l-9 9"
            fill="none"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
          />
          <path
            d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"
            fill="none"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
          />
        </Match>
      </Switch>
    );
  },
  MenuIcon = function MenuIcon(properties: MenuIconProperties): JSX.Element {
    const elementClass = (): string =>
      properties.elementClass ?? "row-actions-menu-icon";
    return (
      <Show when={MENU_ICON_NAMES.has(properties.name)}>
        <svg
          aria-hidden="true"
          ref={decorativeSvgReference}
          class={elementClass()}
          height="16"
          viewBox="0 0 24 24"
          width="16"
        >
          {glyphFor(properties.name)}
        </svg>
      </Show>
    );
  };

export default MenuIcon;
