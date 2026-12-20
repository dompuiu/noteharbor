import { useId } from "react";
import type { ReactNode } from "react";
import { firstAvailableNoteImage } from "../lib/showcaseImages";
import { resolveGroupingCover } from "../lib/showcaseCovers";
import { isCatalogEntry } from "../lib/showcaseTree";
import type { ShowcaseNode } from "../types/domain";

interface GroupingContents {
  notes: number;
  entries: number;
  groupings: number;
}

interface ShowcaseGroupingCardProps {
  grip?: ReactNode;
  layout?: string;
  menu?: ReactNode;
  node: ShowcaseNode;
  onOpen: () => void;
  springing?: boolean;
}

// The spring's progress bar is drawn inside the photo well, not on the cell:
// The hold fills under the picture, the same place the prototype puts it.
const SpringMeter = function SpringMeter() {
    return <span aria-hidden="true" className="showcase-spring-meter" />;
  },
  countLabel = function countLabel(
    count: number,
    singular: string,
    plural: string,
  ) {
    let text;
    if (count === 1) {
      text = singular;
    } else {
      text = plural;
    }
    return `${count} ${text}`;
  },
  countContents = function countContents(
    children: ShowcaseNode[],
  ): GroupingContents {
    return {
      entries: children.filter(isCatalogEntry).length,
      groupings: children.filter((node) => node.node_type === "grouping")
        .length,
      notes: children.filter((node) => node.node_type === "note").length,
    };
  },
  // The footer states what sits directly inside the Grouping. Notes, catalog
  // Placeholders and nested Groupings each get their own count; an empty
  // Grouping says so instead of printing three zeroes.
  groupingContents = function groupingContents({
    notes,
    entries,
    groupings,
  }: GroupingContents) {
    if (notes + entries + groupings === 0) {
      return "No items yet";
    }

    let value, value2, value3;
    if (notes > 0) {
      value = countLabel(notes, "note", "notes");
    } else {
      value = "";
    }

    if (entries > 0) {
      value2 = countLabel(entries, "placeholder", "placeholders");
    } else {
      value2 = "";
    }

    if (groupings > 0) {
      value3 = countLabel(groupings, "grouping", "groupings");
    } else {
      value3 = "";
    }
    return [value, value2, value3].filter(Boolean).join(" · ");
  },
  FolderIcon = function FolderIcon({ className }: { className: string }) {
    return (
      <svg
        aria-hidden="true"
        className={className}
        focusable="false"
        height="14"
        viewBox="0 0 24 24"
        width="14"
      >
        <path
          d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6Z"
          fill="none"
          stroke="currentColor"
          strokeLinejoin="round"
          strokeWidth="2"
        />
      </svg>
    );
  },
  // The Grouping card. The reveal chrome is folded into the card rather than
  // Sitting in a second bar above it: the grip lives in the header's left
  // Gutter, the actions menu in its right gutter, and both are siblings of the
  // Card button because the menu trigger is its own button.
  //
  // - `folio` (labels layout): one header, a hairline photo well, a contents row
  //   And an action row. The four rows match a catalog card's header, photo,
  //   Metadata and ownership rows, so the cards line up in one grid row.
  // - `rail` (Auction rail): the rail-label composition — photo left, the
  //   Identity rail right with the folder-led GROUPING kicker, name, contents and
  //   The large count, and the same action row under both columns.
  ShowcaseGroupingCard = function ShowcaseGroupingCard({
    grip = null,
    layout = "labels",
    menu = null,
    node,
    onOpen,
    springing = false,
  }: ShowcaseGroupingCardProps) {
    const coverImage = firstAvailableNoteImage(resolveGroupingCover(node)),
      counts = countContents(node.children),
      contents = groupingContents(counts),
      total = counts.notes + counts.entries,
      contentsId = useId(),
      rail = layout === "rail";
    let className,
      summary,
      action,
      cover,
      text,
      text2,
      text3,
      resolvedClassName,
      content;

    if (rail) {
      text = " showcase-grouping--rail";
    } else {
      text = "";
    }

    if (grip) {
      text2 = " showcase-grouping--grip";
    } else {
      text2 = "";
    }

    if (menu) {
      text3 = " showcase-grouping--menu";
    } else {
      text3 = "";
    }
    className = `showcase-grouping${text}${text2}${text3}`;
    summary = (
      <span className="showcase-grouping-summary" id={contentsId}>
        {contents}
      </span>
    );
    action = <span className="showcase-grouping-action">Open →</span>;
    if (coverImage) {
      cover = (
        <img alt="" className="showcase-grouping-photo" src={coverImage.path} />
      );
    } else {
      cover = (
        <span aria-hidden="true" className="showcase-grouping-empty">
          <FolderIcon className="showcase-grouping-empty-icon" />
          <span>No cover</span>
        </span>
      );
    }

    if (rail) {
      resolvedClassName = " showcase-card--grouping-rail";
    } else {
      resolvedClassName = "";
    }

    if (rail) {
      let content2;
      if (total > 0) {
        let content3;
        if (total === 1) {
          content3 = "item";
        } else {
          content3 = "items";
        }
        content2 = (
          <span className="showcase-grouping-rail-stats">
            <span className="showcase-grouping-rail-count">{total}</span>
            <span className="showcase-grouping-rail-unit">{content3}</span>
          </span>
        );
      } else {
        content2 = null;
      }
      content = (
        <>
          <span className="showcase-grouping-rail-main">
            <span className="showcase-grouping-well">
              {cover}
              {Boolean(springing) && <SpringMeter />}
            </span>
            <span className="showcase-grouping-rail-body">
              <span
                aria-hidden="true"
                className="showcase-grouping-rail-gutter"
              />
              <span className="showcase-grouping-kicker">
                <FolderIcon className="showcase-grouping-kicker-icon" />
                <span>Grouping</span>
              </span>
              <span className="showcase-grouping-name-text">{node.name}</span>
              {summary}
              {content2}
            </span>
          </span>
          {action}
        </>
      );
    } else {
      content = (
        <>
          <span className="showcase-grouping-head">
            <FolderIcon className="showcase-grouping-head-icon" />
            <span className="showcase-grouping-name-text">{node.name}</span>
          </span>
          <span className="showcase-grouping-well">
            {cover}
            {Boolean(springing) && <SpringMeter />}
          </span>
          <span className="showcase-grouping-meta">{summary}</span>
          {action}
        </>
      );
    }
    return (
      <div className={className}>
        <button
          aria-describedby={contentsId}
          aria-label={`Open grouping ${node.name}`}
          className={`showcase-card showcase-card--grouping${
            resolvedClassName
          }`}
          data-showcase-node-id={node.id}
          onClick={onOpen}
          type="button"
        >
          {content}
        </button>
        {grip}
        {menu}
      </div>
    );
  };

export { ShowcaseGroupingCard };
