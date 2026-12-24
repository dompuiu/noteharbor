import type TableFilterBarTypes from "./table-filter-bar.types";
import type TableFilterBarViewTypes from "./table-filter-bar-view-types";
import { forwardRef } from "react";
import tableFilterBarViewModule from "./table-filter-bar-view";

type TableFilterBarHandle = TableFilterBarTypes["tableFilterBarHandle"];
type TableFilterBarProperties =
  TableFilterBarViewTypes["TableFilterBarProperties"];

const { TableFilterBarRender } = tableFilterBarViewModule,
  TableFilterBar = forwardRef<TableFilterBarHandle, TableFilterBarProperties>(
    TableFilterBarRender,
  );

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { TableFilterBarHandle };

export default TableFilterBar;
