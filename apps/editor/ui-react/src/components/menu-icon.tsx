"use no memo";

import type { JSX, ReactElement } from "react";
import menuIconGlyphsAModule from "./menu-icon-glyphs-a";
import menuIconGlyphsBModule from "./menu-icon-glyphs-b";

interface MenuIconProperties {
  readonly elementClass?: string;
  readonly name: string;
}

// The glyphs are split across two data modules so every menu item's icon
// Shares the same 24-unit box, stroke weight and cap style. Items name one
// Through `name`.
const MENU_ICONS: Record<string, ReactElement> = {
    ...menuIconGlyphsAModule,
    ...menuIconGlyphsBModule,
  },
  MenuIconFrame = function MenuIconFrame({
    children,
    elementClass,
  }: {
    readonly children: LockedReactNode;
    readonly elementClass: string;
  }): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        className={elementClass}
        focusable="false"
        height="16"
        viewBox="0 0 24 24"
        width="16"
      >
        {children}
      </svg>
    );
  },
  MenuIcon = function MenuIcon({
    elementClass = "row-actions-menu-icon",
    name,
  }: MenuIconProperties): JSX.Element | undefined {
    const glyph = MENU_ICONS[name] as ReactElement | undefined;
    if (!glyph) {
      return undefined;
    }
    return <MenuIconFrame elementClass={elementClass}>{glyph}</MenuIconFrame>;
  };

export default MenuIcon;
