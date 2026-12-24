import { type RefObject, useInsertionEffect, useRef } from "react";
import type TableRowHandlerTypes from "./use-table-row-handlers-types";
import type TableViewTypes from "../types/table-view";
import rowHandlersImplModule from "./use-table-row-handlers-impl";
import rowHandlersProxyModule from "./use-table-row-handlers-proxy";

type UseTableRowHandlersOptions =
  TableRowHandlerTypes["UseTableRowHandlersOptions"];

interface UseTableRowHandlersResult {
  readonly rowActionsMenuMapRef: RefObject<
    Map<number, TableViewTypes.ActionsMenuHandle>
  >;
  readonly rowHandlers: TableViewTypes.RowHandlers;
}

type RowHandlers = TableViewTypes.RowHandlers;

interface RowHandlerStore {
  readonly getHandlers: () => RowHandlers | undefined;
  readonly menuMapReference: RefObject<
    Map<number, TableViewTypes.ActionsMenuHandle>
  >;
  readonly setHandlers: (handlers: RowHandlers) => void;
}

// The rows' event handlers and the one stable handlers object the memoized
// Rows receive. Its members call through a ref so they always read the
// Current render's state without changing identity.
const { createRowHandlerImpl } = rowHandlersImplModule,
  { createRowHandlerProxy } = rowHandlersProxyModule,
  useRowHandlerStore = function useRowHandlerStore(): RowHandlerStore {
    const rowActionsMenuMapReference = useRef(
        new Map<number, TableViewTypes.ActionsMenuHandle>(),
      ),
      rowHandlerImplReference = useRef<RowHandlers | undefined>(undefined);

    return {
      getHandlers: function getHandlers(): RowHandlers | undefined {
        return rowHandlerImplReference.current;
      },
      menuMapReference: rowActionsMenuMapReference,
      setHandlers: function setHandlers(handlers: RowHandlers): void {
        rowHandlerImplReference.current = handlers;
      },
    };
  },
  useTableRowHandlers = function useTableRowHandlers(
    options: UseTableRowHandlersOptions,
  ): UseTableRowHandlersResult {
    const store = useRowHandlerStore();

    useInsertionEffect(() => {
      store.setHandlers(
        createRowHandlerImpl(
          options,
          store.menuMapReference.current,
          options.thumbPreviewElementMapRef.current,
        ),
      );
    });
    return {
      rowActionsMenuMapRef: store.menuMapReference,
      rowHandlers: createRowHandlerProxy(store.getHandlers),
    };
  };
export default useTableRowHandlers;
