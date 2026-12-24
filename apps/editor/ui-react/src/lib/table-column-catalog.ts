// The Table screen's column catalogue: every column the table renders,
// Including the non-data ones, described once in render order.

import type DomainTypes from "../types/domain";
import tableColumnValuesModule from "./table-column-values";

const {
    normalizeDenominationFilterValue,
    parseDenominationValue,
    parseGradeValue,
    parseNoteDate,
  } = tableColumnValuesModule,
  SCALAR_COLUMN_BASE: Readonly<Omit<DomainTypes.TableColumn, "key" | "label">> =
    {
      align: "left",
      filterable: true,
      hideable: true,
      isTags: false,
      kind: "data",
      matchMode: "includes",
      multiple: false,
      normalize: undefined,
      slideshowFilter: true,
      // Optional `(note) => number | undefined`: the ordering value, when the printed
      // Text is not the sort the collector means (see parseNoteDate).
      sortValue: undefined,
      sortable: true,
      sticky: false,
      // For data columns `width` is a preferred share of the viewport rather than a
      // Pixel width: the shares are close to the space each field needs, so the
      // Table stretches evenly instead of one short-code column swallowing the
      // Slack. The whole row still fills the viewport at every width.
      width: undefined,
    },
  scalarColumn = <K extends string>(
    key: K,
    label: string,
    overrides: Readonly<
      Omit<Readonly<Partial<DomainTypes.TableColumn>>, "key">
    > = {},
  ): Readonly<DomainTypes.TableColumn> & { readonly key: K } => {
    const column: Readonly<DomainTypes.TableColumn> & { readonly key: K } = {
      ...SCALAR_COLUMN_BASE,
      key,
      label,
      ...overrides,
    };
    return column;
  },
  tableColumns = [
    {
      align: "center",
      filterable: false,
      hideable: false,
      isTags: false,
      key: "reorder",
      kind: "reorder",
      label: "",
      matchMode: undefined,
      multiple: false,
      normalize: undefined,
      slideshowFilter: false,
      sortable: false,
      // The drag cell is the row's outer left edge, so it pins with the
      // Identity block: the selection border then stays at that edge instead
      // Of sliding under the pinned columns when the table is panned.
      sticky: true,
      // The drag handle is 12px of dots; 6px of breathing room on each side
      // Keeps the target at the 24px accessibility minimum.
      width: 24,
    },
    {
      align: "center",
      filterable: false,
      hideable: false,
      isTags: false,
      key: "selection",
      kind: "selection",
      label: "",
      matchMode: undefined,
      multiple: false,
      normalize: undefined,
      slideshowFilter: false,
      sortable: false,
      sticky: true,
      width: 44,
    },
    {
      align: "right",
      filterable: false,
      hideable: true,
      isTags: false,
      key: "id",
      kind: "order",
      // Display order, not the note id: the `#` label keeps collectors from
      // Reading this column as a database identifier.
      label: "#",
      matchMode: undefined,
      multiple: false,
      normalize: undefined,
      slideshowFilter: false,
      sortable: true,
      // Display order is part of the row's identity: pin it with the selection
      // And thumbnail cells so panning the data columns can never slide it
      // Under the pinned block.
      sticky: true,
      // Sized for four tabular digits in the body and the active sort chevron
      // In the header, with 4px of horizontal cell padding.
      width: 48,
    },
    {
      align: "center",
      filterable: false,
      hideable: false,
      isTags: false,
      key: "thumbnail",
      kind: "thumbnail",
      label: "Front",
      matchMode: undefined,
      multiple: false,
      normalize: undefined,
      slideshowFilter: false,
      sortable: false,
      sticky: true,
      // The 56px front image and the FRONT header both fit, with 6px of
      // Padding on each side. A note is identified by its picture, so the
      // Image gets the size of a field, not of an icon.
      width: 68,
    },
    scalarColumn("catalog_number", "Catalog #", {
      hideable: false,
      matchMode: "catalogPrefix",
      multiple: true,
      sticky: true,
      width: 116,
    }),
    scalarColumn("denomination", "Denomination", {
      multiple: true,
      normalize: normalizeDenominationFilterValue,
      sortValue: (note) => parseDenominationValue(note.denomination),
      // The row's primary label: it holds a collector's eye, so it carries the
      // Largest share of the leftover viewport.
      width: 200,
    }),
    scalarColumn("issue_date", "Date", {
      multiple: true,
      sortValue: (note) => parseNoteDate(note.issue_date),
      width: 110,
    }),
    scalarColumn("grading_company", "Company", {
      width: 96,
    }),
    scalarColumn("grade", "Grade", {
      multiple: true,
      sortValue: (note) => parseGradeValue(note.grade),
      width: 110,
    }),
    scalarColumn("serial", "Serial", {
      width: 132,
    }),
    scalarColumn("tags", "Tags", {
      isTags: true,
      // A flex weight rather than a fixed width: every data column scales with
      // The viewport, while the control columns keep their exact width. The
      // Chip strip is the second-widest share, so a couple of tags fit before
      // The overflow marker has to stand in for them.
      width: 180,
    }),
    {
      align: "center",
      filterable: false,
      hideable: false,
      isTags: false,
      key: "actions",
      kind: "actions",
      // The header renders no visible label (the three-dot button explains
      // Itself); the string is only the column's accessible name.
      label: "ACTIONS",
      matchMode: undefined,
      multiple: false,
      normalize: undefined,
      pin: "end",
      slideshowFilter: false,
      sortable: false,
      // The row menu is the row's only way to Open, Edit, Copy, Insert or
      // Delete, so it pins to the card's right edge: panning the data columns
      // Must never take it off screen. `pin` is the end-pinned twin of
      // `sticky`; a column never has both.
      sticky: false,
      // The 30px row menu button plus 4px of compact padding each side, with a
      // Little breathing room so it does not touch the tags column.
      width: 54,
    },
  ] as const satisfies readonly DomainTypes.TableColumn[],
  tableColumnCatalogModule = {
    tableColumns,
  };

export default tableColumnCatalogModule;
