import { type JSX, useMemo } from "react";
import tableRouteModule, { type TableRoute } from "../lib/table-route";
import type NotesTableProperties from "./notes-table.types";
import NotesTableScreen from "./notes-table-screen";
import notesTableFocusGlueOptionsModule from "./notes-table-focus-glue-options";
import notesTableShortcutsOptionsModule from "./notes-table-shortcuts-options";
import { useLocation } from "react-router-dom";
import useNotesTableController from "./notes-table-controller-hook";
import useNotesTableData from "./notes-table-data-hook";
import useNotesTableInteractions from "./notes-table-interactions-hook";
import useNotesTableRowState from "./notes-table-row-hook";
import useNotesTableUiState from "./notes-table-ui-hook";
import useTableFocusGlue from "../lib/use-table-focus-glue";
import useTableShortcuts from "../lib/use-table-shortcuts";

interface TableModels {
  readonly controller: Readonly<ReturnType<typeof useNotesTableController>>;
  readonly data: Readonly<ReturnType<typeof useNotesTableData>>;
  readonly interactions: Readonly<ReturnType<typeof useNotesTableInteractions>>;
  readonly rowState: Readonly<ReturnType<typeof useNotesTableRowState>>;
  readonly ui: Readonly<ReturnType<typeof useNotesTableUiState>>;
}

interface CoreModels {
  readonly controller: Readonly<ReturnType<typeof useNotesTableController>>;
  readonly data: Readonly<ReturnType<typeof useNotesTableData>>;
  readonly ui: Readonly<ReturnType<typeof useNotesTableUiState>>;
}

interface TableRouteLocation {
  readonly hash: string;
  readonly pathname: string;
  readonly search: string;
  readonly state: unknown;
}

interface TableRouteContext {
  readonly currentRoute: TableRoute;
  readonly initialRoute: TableRoute;
  readonly location: TableRouteLocation;
}

type InteractionsHookOptions = Parameters<typeof useNotesTableInteractions>[0];
type RowStateHookOptions = Parameters<typeof useNotesTableRowState>[0];

const { emptyTableRoute, parseTableHash } = tableRouteModule,
  { buildFocusGlueOptions } = notesTableFocusGlueOptionsModule,
  { buildShortcutsOptions } = notesTableShortcutsOptionsModule,
  useInitialTableRoute = function useInitialTableRoute(): TableRoute {
    return useMemo<TableRoute>(() => {
      if (typeof window === "undefined") {
        return emptyTableRoute();
      }
      return parseTableHash(location.hash);
    }, []);
  },
  useNotesTableCore = function useNotesTableCore(
    properties: NotesTableProperties,
    routeContext: Readonly<TableRouteContext>,
  ): CoreModels {
    const data = useNotesTableData(properties, routeContext),
      ui = useNotesTableUiState(properties, data),
      controller = useNotesTableController(properties, data, ui);
    return { controller, data, ui };
  },
  buildInteractionsHookOptions = function buildInteractionsHookOptions(
    properties: NotesTableProperties,
    core: CoreModels,
  ): InteractionsHookOptions {
    return {
      controller: core.controller,
      data: core.data,
      props: properties,
      ui: core.ui,
    };
  },
  buildRowStateHookOptions = function buildRowStateHookOptions(
    core: CoreModels,
    interactions: TableModels["interactions"],
  ): RowStateHookOptions {
    return {
      controller: core.controller,
      data: core.data,
      interactions,
      ui: core.ui,
    };
  },
  useNotesTableModels = function useNotesTableModels(
    properties: NotesTableProperties,
    routeContext: Readonly<TableRouteContext>,
  ): TableModels {
    const core = useNotesTableCore(properties, routeContext),
      interactions = useNotesTableInteractions(
        buildInteractionsHookOptions(properties, core),
      ),
      rowState = useNotesTableRowState(
        buildRowStateHookOptions(core, interactions),
      );
    return { ...core, interactions, rowState };
  },
  NotesTable = function NotesTable(
    properties: NotesTableProperties,
  ): JSX.Element {
    const initialRoute = useInitialTableRoute(),
      location = useLocation(),
      currentRoute = parseTableHash(location.hash),
      models = useNotesTableModels(properties, {
        currentRoute,
        initialRoute,
        location,
      });
    useTableFocusGlue(buildFocusGlueOptions(properties, models));
    useTableShortcuts(buildShortcutsOptions(properties, models));
    return <NotesTableScreen {...properties} {...models} />;
  };

export default NotesTable;
