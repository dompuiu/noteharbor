import {
  type ComponentProps,
  type Dispatch,
  type JSX,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import type NotesTableViewTypes from "./notes-table-view-types";
import TableCard from "./table-card";
import domTypeGuards from "../lib/dom-guards";
import notesTableViewHelpersModule from "./notes-table-view-helpers";
import notesTableViewRailModule from "./notes-table-view-rail";
import notesTableViewSurfaceModule from "./notes-table-view-surface";
import type useNotesTable from "../lib/use-notes-table";

type NotesTableViewProperties = NotesTableViewTypes["notesTableViewProperties"];
type NotesTableController = ReturnType<typeof useNotesTable>;
type TableViewExtras = NotesTableViewTypes["tableViewExtras"];
type TableCardProperties = ComponentProps<typeof TableCard>;

interface RailState {
  readonly hasRailChrome: boolean;
  readonly isCompactRail: boolean;
  readonly railWidth: number | undefined;
}

interface RailWidthObserverResult {
  readonly railActionsReference: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly railActionsWidth: number | undefined;
}

interface NotesTableViewFrameProperties {
  readonly extras: TableViewExtras;
  readonly properties: LockNode<NotesTableViewProperties>;
  readonly railActionsReference: LockedReferenceObject<LockedHTMLDivElement | null>;
}

const { compactRailWidth, resolveChipLayout } = notesTableViewHelpersModule,
  { railActionsFor, railControlsFor, shortcutsFor } = notesTableViewRailModule,
  { NotesTableSurface, footerContentFor } = notesTableViewSurfaceModule,
  resolveRailState = function resolveRailState(
    properties: LockNode<NotesTableViewProperties>,
  ): RailState {
    const { body, showToolbar, table } = properties,
      railWidth = table.tableWidth ?? undefined,
      hasRailChrome =
        (showToolbar ?? true) && (body === null || body === undefined);
    return {
      hasRailChrome,
      isCompactRail: railWidth !== undefined && railWidth <= compactRailWidth,
      railWidth,
    };
  },
  measureRailWidth = function measureRailWidth(
    node: LockedHTMLDivElement,
    setWidth: Dispatch<SetStateAction<number | undefined>>,
  ): void {
    const nextWidth = node.getBoundingClientRect().width;
    setWidth((current) => {
      if (current === nextWidth) {
        return current;
      }
      return nextWidth;
    });
  },
  observeRailWidth = function observeRailWidth(
    node: LockedHTMLDivElement,
    setWidth: Dispatch<SetStateAction<number | undefined>>,
  ): () => void {
    const measure = (): void => {
        measureRailWidth(node, setWidth);
      },
      observer = new ResizeObserver(measure);
    measure();
    observer.observe(domTypeGuards.requireElement(node));
    return (): void => {
      observer.disconnect();
    };
  },
  useRailWidthObserver = function useRailWidthObserver(
    hasRailChrome: boolean,
  ): RailWidthObserverResult {
    const railActionsReference = useRef<HTMLDivElement | null>(null),
      [railActionsWidth, setRailActionsWidth] = useState<number | undefined>();
    useEffect(() => {
      const node = railActionsReference.current;
      if (!node || typeof ResizeObserver === "undefined") {
        return (): void => undefined;
      }
      return observeRailWidth(node, setRailActionsWidth);
    }, [hasRailChrome]);
    return { railActionsReference, railActionsWidth };
  },
  buildTableViewExtras = function buildTableViewExtras(
    properties: LockNode<NotesTableViewProperties>,
    railState: RailState,
    railActionsWidth: number | undefined,
  ): TableViewExtras {
    const { chipLayout, chipUnits } = resolveChipLayout(
      properties.filterBar.conditions,
      railState.railWidth,
      railActionsWidth,
    );
    return {
      chipLayout,
      chipUnits,
      compactRail: railState.isCompactRail,
      railChrome: railState.hasRailChrome,
    };
  },
  buildTableCardChildren = function buildTableCardChildren(
    properties: LockNode<NotesTableViewProperties>,
  ): TableCardProperties["children"] {
    if (properties.body !== null && properties.body !== undefined) {
      return properties.body;
    }
    return <NotesTableSurface props={properties} table={properties.table} />;
  },
  buildTableCardProperties = function buildTableCardProperties(
    properties: NotesTableViewFrameProperties,
  ): TableCardProperties {
    const { extras, properties: viewProperties } = properties;
    return {
      cardClassName: viewProperties.cardClassName ?? "",
      children: buildTableCardChildren(viewProperties),
      chipsOwnLine: extras.chipLayout.ownLine,
      focusAnchorRef: viewProperties.focusAnchorRef,
      onDragOver: viewProperties.onDragOver,
      railActions: railActionsFor(viewProperties, extras),
      railActionsRef: properties.railActionsReference,
      railControls: railControlsFor(viewProperties, extras),
      shellRef: viewProperties.shellRef,
      shortcuts: shortcutsFor(viewProperties),
    };
  },
  // The one notes table view: the card, its rail, the find bar, the virtualized
  // Surface and the footer. Both the Table screen and the All notes screen
  // Render this; they differ only in the controller data, the chrome above the
  // Card, and the status they report.
  NotesTableViewFrame = function NotesTableViewFrame(
    properties: NotesTableViewFrameProperties,
  ): JSX.Element {
    return (
      <>
        <TableCard {...buildTableCardProperties(properties)} />
        {footerContentFor(properties.properties)}
      </>
    );
  },
  NotesTableView = function NotesTableView(
    properties: LockNode<NotesTableViewProperties>,
  ): JSX.Element {
    const railState = resolveRailState(properties),
      { railActionsReference, railActionsWidth } = useRailWidthObserver(
        railState.hasRailChrome,
      ),
      extras = buildTableViewExtras(properties, railState, railActionsWidth);
    return (
      <NotesTableViewFrame
        extras={extras}
        properties={properties}
        railActionsReference={railActionsReference}
      />
    );
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { NotesTableController };

export default NotesTableView;
