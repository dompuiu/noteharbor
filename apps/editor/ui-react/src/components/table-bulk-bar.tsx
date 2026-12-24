import type { JSX } from "react";
import type TableBulkBarModelTypes from "./table-bulk-bar-model-types";
import tableBulkBarHooksModule from "./table-bulk-bar-hooks";
import tableBulkBarPartsModule from "./table-bulk-bar-parts";

type TableBulkBarProperties = TableBulkBarModelTypes["TableBulkBarProperties"];

const { useTableBulkBarModel } = tableBulkBarHooksModule,
  { BulkBarContents, TableBulkBarFrame } = tableBulkBarPartsModule,
  TableBulkBar = function TableBulkBar(
    properties: TableBulkBarProperties,
  ): JSX.Element {
    const model = useTableBulkBarModel(properties);
    return (
      <TableBulkBarFrame model={model}>
        <BulkBarContents model={model} />
      </TableBulkBarFrame>
    );
  };

export default TableBulkBar;
