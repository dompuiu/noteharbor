"use no memo";

import sidebarModelModule, {
  type IconName,
  type SidebarItem,
} from "../lib/sidebar-model";
import type { JSX } from "react";

interface ItemIconProperties {
  readonly elementClass?: string;
  readonly icon: IconName;
}

interface RailMarkProperties {
  readonly item: SidebarItem;
}

const { iconSvg, railIdentity } = sidebarModelModule,
  ItemIcon = function ItemIcon({
    elementClass = "sidebar-ic",
    icon,
  }: ItemIconProperties): JSX.Element {
    return (
      <span aria-hidden="true" className={elementClass}>
        <svg
          dangerouslySetInnerHTML={{ __html: iconSvg(icon) }}
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.7"
          viewBox="0 0 24 24"
        />
      </span>
    );
  },
  // Only collection and showcase rows carry the collapsed identity mark; All
  // Notes, Import / Export and the create actions stay plain icons.
  RailMark = function RailMark({
    item,
  }: RailMarkProperties): JSX.Element | undefined {
    if (item.collectionId === undefined && item.showcaseId === undefined) {
      return undefined;
    }

    return (
      <span aria-hidden="true" className="sidebar-link-mark">
        {railIdentity(item)}
      </span>
    );
  },
  sidebarIconModule = {
    ItemIcon,
    RailMark,
  };

export default sidebarIconModule;
