import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useInsertionEffect,
  useRef,
} from "react";
import type DomainTypes from "../types/domain";
import type TableViewTypes from "../types/table-view";
import rowHandlersImplModule from "./use-table-row-handlers-impl";
import rowHandlersProxyModule from "./use-table-row-handlers-proxy";

interface UseTableRowHandlersOptions {
  readonly applyTagFilter: (
    tagName: string,
    options?: { readonly replace?: boolean },
  ) => void;
  readonly focusedRowIdRef: LockedReferenceObject<number | undefined>;
  readonly handleCopyNoteDetails: (note: DomainTypes.Note) => void;
  readonly handleDeleteNote: (noteId: number) => Promise<boolean>;
  readonly handleRowReorder: (noteId: number, direction: number) => void;
  readonly hideThumbPreview: (noteId: number) => void;
  readonly lastRowFocusNoteIdRef: LockedReferenceObject<number | undefined>;
  readonly mouseFocusSuppressRef: LockedReferenceObject<boolean>;
  readonly openCreateNoteAfter: (referenceNoteId: number) => void;
  readonly openEditor: (noteId: number) => void;
  readonly openMoveForNote: (noteId: number) => void;
  readonly openSlideshow: (noteId?: number) => void;
  readonly registerRowElement: (
    noteId: number,
    element: LockedHTMLElement | null,
  ) => void;
  readonly setActiveNoteId: Dispatch<SetStateAction<number | undefined>>;
  readonly showThumbPreview: (noteId: number) => void;
  readonly thumbPreviewElementMapRef: LockedReferenceObject<
    Readonly<Map<number, LockedHTMLElement>>
  >;
  readonly toggleNote: (noteId: number) => void;
}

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
