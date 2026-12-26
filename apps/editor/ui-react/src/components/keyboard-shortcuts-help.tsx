"use no memo";

import { type JSX, useEffect } from "react";
import ModalBackdrop from "./modal-backdrop";
import keyboardShortcutsGroupsModule from "./keyboard-shortcuts-groups";

interface ShortcutItemData {
  readonly description: string;
  readonly keys: readonly string[];
}

interface ShortcutGroupProperties {
  readonly items: readonly ShortcutItemData[];
  readonly title: string;
}

interface ShortcutColumnProperties {
  readonly groups: readonly ShortcutGroupProperties[];
}

interface ShortcutGroupData extends ShortcutGroupProperties {
  readonly column: number;
}

const { shortcutColumns } = keyboardShortcutsGroupsModule,
  createShortcutKeyDownHandler = function createShortcutKeyDownHandler(
    onClose: () => void,
  ): (event: LockedDOMKeyboardEvent) => void {
    return function handleShortcutKeyDown(event: LockedDOMKeyboardEvent): void {
      if (!(event.key === "Escape" || event.key === "?")) {
        return;
      }
      event.preventDefault();
      onClose();
    };
  },
  useShortcutCloseKeys = function useShortcutCloseKeys(
    onClose: () => void,
  ): void {
    useEffect(() => {
      const onKeyDown = createShortcutKeyDownHandler(onClose);
      addEventListener("keydown", onKeyDown);
      return (): void => {
        removeEventListener("keydown", onKeyDown);
      };
    }, [onClose]);
  },
  ShortcutItem = function ShortcutItem({
    description,
    keys,
  }: ShortcutItemData): JSX.Element {
    return (
      <li>
        <span className="shortcuts-keys">
          {keys.map((key) => {
            const returnValue = <kbd key={key}>{key}</kbd>;
            return returnValue;
          })}
        </span>
        <span>{description}</span>
      </li>
    );
  },
  shortcutItemKey = function shortcutItemKey(item: ShortcutItemData): string {
    return `${item.description}|${item.keys.join("+")}`;
  },
  ShortcutGroupItem = function ShortcutGroupItem({
    item,
  }: {
    readonly item: ShortcutItemData;
  }): JSX.Element {
    return <ShortcutItem description={item.description} keys={item.keys} />;
  },
  ShortcutGroup = function ShortcutGroup({
    items,
    title,
  }: ShortcutGroupProperties): JSX.Element {
    return (
      <div className="shortcuts-group">
        <h3>{title}</h3>
        <ul>
          {items.map((item) => {
            const returnValue = (
              <ShortcutGroupItem item={item} key={shortcutItemKey(item)} />
            );
            return returnValue;
          })}
        </ul>
      </div>
    );
  },
  ShortcutColumn = function ShortcutColumn({
    groups,
  }: ShortcutColumnProperties): JSX.Element {
    return (
      <div className="shortcuts-column">
        {groups.map((group) => {
          const returnValue = (
            <ShortcutGroup
              items={group.items}
              key={group.title}
              title={group.title}
            />
          );
          return returnValue;
        })}
      </div>
    );
  },
  ShortcutColumns = function ShortcutColumns(): JSX.Element {
    return (
      <div className="shortcuts-groups">
        {shortcutColumns.map((groups: readonly ShortcutGroupData[], index) => {
          const returnValue = <ShortcutColumn groups={groups} key={index} />;
          return returnValue;
        })}
      </div>
    );
  },
  ShortcutsPanelHeader = function ShortcutsPanelHeader({
    onClose,
  }: {
    readonly onClose: () => void;
  }): JSX.Element {
    return (
      <div className="shortcuts-panel-header">
        <p className="eyebrow">Keyboard shortcuts</p>
        <button
          aria-label="Close keyboard shortcuts"
          className="icon-link"
          data-shortcut="Esc"
          onClick={onClose}
          type="button"
        >
          Close
        </button>
      </div>
    );
  },
  KeyboardShortcutsHelp = function KeyboardShortcutsHelp({
    onClose,
  }: KeyboardShortcutsHelpProperties): JSX.Element {
    useShortcutCloseKeys(onClose);
    return (
      <ModalBackdrop
        ariaLabel="Keyboard shortcuts"
        backdropClassName="shortcuts-overlay"
        onClose={onClose}
        panelClassName="shortcuts-panel"
      >
        <ShortcutsPanelHeader onClose={onClose} />
        <ShortcutColumns />
      </ModalBackdrop>
    );
  };

interface KeyboardShortcutsHelpProperties {
  readonly onClose: () => void;
}

export default KeyboardShortcutsHelp;
