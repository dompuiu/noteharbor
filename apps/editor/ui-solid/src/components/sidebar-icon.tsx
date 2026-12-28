import { Match, Switch } from "solid-js";
import type { JSX } from "@solidjs/web";

type IconName =
  | "banknote"
  | "catalog"
  | "grid"
  | "list"
  | "pin"
  | "plus"
  | "reorder"
  | "showcases"
  | "swap";

interface ItemIconProperties {
  readonly elementClass?: string;
  readonly icon: IconName;
}

const BanknoteGlyph = function BanknoteGlyph(): JSX.Element {
    return (
      <>
        <rect width="20" height="12" x="2" y="6" rx="2" />
        <circle cx="12" cy="12" r="2" />
        <path d="M6 12h.01M18 12h.01" />
      </>
    );
  },
  CatalogGlyph = function CatalogGlyph(): JSX.Element {
    return (
      <>
        <rect width="8" height="18" x="3" y="3" rx="1" />
        <path d="M7 3v18" />
        <path d="M20.4 18.9c.2.5-.1 1.1-.6 1.3l-1.9.7c-.5.2-1.1-.1-1.3-.6L11.1 5.1c-.2-.5.1-1.1.6-1.3l1.9-.7c.5-.2 1.1.1 1.3.6Z" />
      </>
    );
  },
  GridGlyph = function GridGlyph(): JSX.Element {
    return (
      <>
        <rect x="3.5" y="3.5" width="7" height="7" rx="1.6" />
        <rect x="13.5" y="3.5" width="7" height="7" rx="1.6" />
        <rect x="3.5" y="13.5" width="7" height="7" rx="1.6" />
        <rect x="13.5" y="13.5" width="7" height="7" rx="1.6" />
      </>
    );
  },
  ListGlyph = function ListGlyph(): JSX.Element {
    return (
      <>
        <path d="M8 6h13M8 12h13M8 18h13" />
        <path d="M3 6h.01M3 12h.01M3 18h.01" />
      </>
    );
  },
  PinGlyph = function PinGlyph(): JSX.Element {
    return (
      <path d="M12 17v5M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
    );
  },
  PlusGlyph = function PlusGlyph(): JSX.Element {
    return <path d="M12 5v14M5 12h14" />;
  },
  ReorderGlyph = function ReorderGlyph(): JSX.Element {
    return <path d="M4 6h16M4 12h16M4 18h16" />;
  },
  ShowcasesGlyph = function ShowcasesGlyph(): JSX.Element {
    return (
      <>
        <path d="m22 11-1.296-1.296a2.4 2.4 0 0 0-3.408 0L11 16" />
        <path d="M4 8a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2" />
        <circle cx="13" cy="7" r="1" fill="currentColor" />
        <rect x="8" y="2" width="14" height="14" rx="2" />
      </>
    );
  },
  SwapGlyph = function SwapGlyph(): JSX.Element {
    return (
      <path d="M7.5 4.5v13M7.5 4.5 4.6 7.6M7.5 4.5l2.9 3.1M16.5 19.5v-13M16.5 19.5l2.9-3.1M16.5 19.5l-2.9-3.1" />
    );
  },
  // eslint-disable-next-line max-lines-per-function -- static switch over the icon set.
  glyphFor = function glyphFor(icon: IconName): JSX.Element {
    return (
      <Switch>
        <Match when={icon === "banknote"}>
          <BanknoteGlyph />
        </Match>
        <Match when={icon === "catalog"}>
          <CatalogGlyph />
        </Match>
        <Match when={icon === "grid"}>
          <GridGlyph />
        </Match>
        <Match when={icon === "list"}>
          <ListGlyph />
        </Match>
        <Match when={icon === "pin"}>
          <PinGlyph />
        </Match>
        <Match when={icon === "plus"}>
          <PlusGlyph />
        </Match>
        <Match when={icon === "reorder"}>
          <ReorderGlyph />
        </Match>
        <Match when={icon === "showcases"}>
          <ShowcasesGlyph />
        </Match>
        <Match when={icon === "swap"}>
          <SwapGlyph />
        </Match>
      </Switch>
    );
  },
  // eslint-disable-next-line max-lines-per-function -- Static switch over the icon set.
  ItemIcon = function ItemIcon(properties: ItemIconProperties): JSX.Element {
    return (
      <span aria-hidden="true" class={properties.elementClass ?? "sidebar-ic"}>
        <svg
          fill="none"
          stroke="currentColor"
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-width="1.7"
          viewBox="0 0 24 24"
        >
          {glyphFor(properties.icon)}
        </svg>
      </span>
    );
  },
  sidebarIconModule = {
    ItemIcon,
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { IconName };
export default sidebarIconModule;
