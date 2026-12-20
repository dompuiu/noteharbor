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
    return `${count} ${count === 1 ? singular : plural}`;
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

    return [
      notes > 0 ? countLabel(notes, "note", "notes") : "",
      entries > 0 ? countLabel(entries, "placeholder", "placeholders") : "",
      groupings > 0 ? countLabel(groupings, "grouping", "groupings") : "",
    ]
      .filter(Boolean)
      .join(" · ");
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
      rail = layout === "rail",
      className = `showcase-grouping${rail ? " showcase-grouping--rail" : ""}${
        grip ? " showcase-grouping--grip" : ""
      }${menu ? " showcase-grouping--menu" : ""}`,
      summary = (
        <span className="showcase-grouping-summary" id={contentsId}>
          {contents}
        </span>
      ),
      action = <span className="showcase-grouping-action">Open →</span>,
      cover = coverImage ? (
        <img alt="" className="showcase-grouping-photo" src={coverImage.path} />
      ) : (
        <span aria-hidden="true" className="showcase-grouping-empty">
          <FolderIcon className="showcase-grouping-empty-icon" />
          <span>No cover</span>
        </span>
      );

    return (
      <div className={className}>
        <button
          aria-describedby={contentsId}
          aria-label={`Open grouping ${node.name}`}
          className={`showcase-card showcase-card--grouping${
            rail ? " showcase-card--grouping-rail" : ""
          }`}
          data-showcase-node-id={node.id}
          onClick={onOpen}
          type="button"
        >
          {rail ? (
            <>
              <span className="showcase-grouping-rail-main">
                <span className="showcase-grouping-well">
                  {cover}
                  {springing ? <SpringMeter /> : null}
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
                  <span className="showcase-grouping-name-text">
                    {node.name}
                  </span>
                  {summary}
                  {total > 0 ? (
                    <span className="showcase-grouping-rail-stats">
                      <span className="showcase-grouping-rail-count">
                        {total}
                      </span>
                      <span className="showcase-grouping-rail-unit">
                        {total === 1 ? "item" : "items"}
                      </span>
                    </span>
                  ) : null}
                </span>
              </span>
              {action}
            </>
          ) : (
            <>
              <span className="showcase-grouping-head">
                <FolderIcon className="showcase-grouping-head-icon" />
                <span className="showcase-grouping-name-text">{node.name}</span>
              </span>
              <span className="showcase-grouping-well">
                {cover}
                {springing ? <SpringMeter /> : null}
              </span>
              <span className="showcase-grouping-meta">{summary}</span>
              {action}
            </>
          )}
        </button>
        {grip}
        {menu}
      </div>
    );
  };

export { ShowcaseGroupingCard };
