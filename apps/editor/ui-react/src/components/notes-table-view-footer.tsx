import type { JSX } from "react";
import type NotesTableViewTypes from "./notes-table-view-types";

type NotesTableViewProperties = NotesTableViewTypes["notesTableViewProperties"];

interface TableFooterKeysProperties {
  readonly hint: LockedReactNode;
  readonly showPanKeys: boolean;
  readonly showRowKeys: boolean;
  readonly showToolbarShortcuts: boolean;
}

const FooterRowKeys = function FooterRowKeys(): JSX.Element {
    return (
      <span className="table-footer-segment">
        <kbd>&uarr;</kbd> <kbd>&darr;</kbd> to browse
      </span>
    );
  },
  FooterPanKeys = function FooterPanKeys(): JSX.Element {
    return (
      <span className="table-footer-segment">
        <kbd>&larr;</kbd> <kbd>&rarr;</kbd> to pan
      </span>
    );
  },
  FooterShortcutHint = function FooterShortcutHint(): JSX.Element {
    return (
      <span className="table-footer-segment">
        <kbd>?</kbd> shortcuts
      </span>
    );
  },
  TableFooterKeys = function TableFooterKeys(
    properties: TableFooterKeysProperties,
  ): JSX.Element {
    return (
      <span className="table-footer-keys">
        {properties.hint}
        {properties.showRowKeys && <FooterRowKeys />}
        {properties.showPanKeys && <FooterPanKeys />}
        {properties.showToolbarShortcuts && <FooterShortcutHint />}
      </span>
    );
  },
  TableFooterRight = function TableFooterRight(
    properties: LockNode<NotesTableViewProperties>,
  ): JSX.Element {
    return (
      <span className="table-footer-right">
        {properties.footerStatus}
        <TableFooterKeys
          hint={properties.footerHint}
          showPanKeys={properties.table.columnPan.columnPanAvailable}
          showRowKeys={properties.rows.length > 0}
          showToolbarShortcuts={properties.showToolbarShortcuts ?? true}
        />
      </span>
    );
  },
  footerContentFor = function footerContentFor(
    properties: LockNode<NotesTableViewProperties>,
  ): JSX.Element | undefined {
    if (properties.body !== null && properties.body !== undefined) {
      return undefined;
    }
    return (
      <div className="table-footer-hint">
        {properties.footerAnnouncer}
        <span
          aria-atomic="true"
          aria-live="polite"
          className="table-footer-summary"
        >
          {properties.footerSummary}
        </span>
        <TableFooterRight {...properties} />
      </div>
    );
  },
  notesTableViewFooterModule = {
    footerContentFor,
  };

export default notesTableViewFooterModule;
