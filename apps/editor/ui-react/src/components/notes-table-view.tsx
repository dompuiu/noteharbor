import { type JSX, useEffect, useRef, useState } from "react";
import type NotesTableViewTypes from "./notes-table-view-types";
import TableCard from "./table-card";
import notesTableViewHelpersModule from "./notes-table-view-helpers";
import notesTableViewRailModule from "./notes-table-view-rail";
import notesTableViewSurfaceModule from "./notes-table-view-surface";
import type useNotesTable from "../lib/use-notes-table";

type NotesTableViewProperties = NotesTableViewTypes["notesTableViewProperties"];
type NotesTableController = ReturnType<typeof useNotesTable>;

const { compactRailWidth, resolveChipLayout } = notesTableViewHelpersModule,
  { railActionsFor, railControlsFor, shortcutsFor } = notesTableViewRailModule,
  { NotesTableSurface, footerContentFor } = notesTableViewSurfaceModule,
  // The one notes table view: the card, its rail, the find bar, the virtualized
  // Surface and the footer. Both the Table screen and the All notes screen
  // Render this; they differ only in the controller data, the chrome above the
  // Card, and the status they report.
  NotesTableView = function NotesTableView(
    properties: LockNode<NotesTableViewProperties>,
  ): JSX.Element {
    const { body, showToolbar, table } = properties,
      railWidth = table.tableWidth ?? undefined,
      isCompactRail = railWidth !== undefined && railWidth <= compactRailWidth,
      // The rail's chrome (field, find, controls) belongs to a loaded table; the
      // Loading and failed states put their own body in the card instead.
      railChrome =
        (showToolbar ?? true) && (body === null || body === undefined),
      // The trailing cluster's own width decides whether the chips can share the
      // Field's line or have to take one of their own. It changes with the
      // Container query (words, icons, the one menu), so it is measured.
      railActionsReference = useRef<HTMLDivElement | null>(null),
      [railActionsWidth, setRailActionsWidth] = useState<number | undefined>();

    useEffect(() => {
      const node = railActionsReference.current;

      if (!node || typeof ResizeObserver === "undefined") {
        return (): void => {};
      }

      {
        const measure = (): void => {
          const nextWidth = node.getBoundingClientRect().width;
          setRailActionsWidth((current) => {
            if (current === nextWidth) {
              return current;
            }
            return nextWidth;
          });
        };

        measure();
        {
          const observer = new ResizeObserver(measure);
          observer.observe(node);
          return (): void => {
            observer.disconnect();
          };
        }
      }
    }, [railChrome]);

    // One unit per committed condition: the chips stay beside the field only
    // While every one of them fits there. The first `+N` the inline line would
    // Need sends them to their own row.
    {
      type TableViewExtras = NotesTableViewTypes["tableViewExtras"];
      const { chipLayout, chipUnits } = resolveChipLayout(
          properties.filterBar.conditions,
          railWidth,
          railActionsWidth,
        ),
        extras: TableViewExtras = {
          chipLayout,
          chipUnits,
          compactRail: isCompactRail,
          railChrome,
        };
      return (
        <>
          <TableCard
            cardClassName={properties.cardClassName ?? ""}
            chipsOwnLine={extras.chipLayout.ownLine}
            focusAnchorRef={properties.focusAnchorRef}
            onDragOver={properties.onDragOver}
            railActions={railActionsFor(properties, extras)}
            railActionsRef={railActionsReference}
            railControls={railControlsFor(properties, extras)}
            shellRef={properties.shellRef}
            shortcuts={shortcutsFor(properties)}
          >
            {properties.body ?? (
              <NotesTableSurface props={properties} table={table} />
            )}
          </TableCard>
          {footerContentFor(properties)}
        </>
      );
    }
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { NotesTableController };

export default NotesTableView;
