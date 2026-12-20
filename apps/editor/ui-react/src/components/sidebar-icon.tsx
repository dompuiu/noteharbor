import type { IconName, SidebarItem } from "../lib/sidebar-model";
import sidebarModelModule from "../lib/sidebar-model";

let { iconSvg, railIdentity } = sidebarModelModule;

const ItemIcon = function ItemIcon({
    className = "sidebar-ic",
    icon,
  }: {
    className?: string;
    icon: IconName;
  }) {
    return (
      <span aria-hidden="true" className={className}>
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
  RailMark = function RailMark({ item }: { item: SidebarItem }) {
    if (item.collectionId == undefined && item.showcaseId == undefined) {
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
