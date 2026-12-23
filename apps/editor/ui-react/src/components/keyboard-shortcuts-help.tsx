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
              <ShortcutItem
                description={item.description}
                key={`${item.description}|${item.keys.join("+")}`}
                keys={item.keys}
              />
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
  KeyboardShortcutsHelp = function KeyboardShortcutsHelp({
    onClose,
  }: KeyboardShortcutsHelpProperties): JSX.Element {
    useEffect(() => {
      const onKeyDown = function onKeyDown(
        event: LockedDOMKeyboardEvent,
      ): void {
        if (!(event.key === "Escape" || event.key === "?")) {
          return;
        }

        event.preventDefault();
        onClose();
      };

      addEventListener("keydown", onKeyDown);

      return (): void => {
        removeEventListener("keydown", onKeyDown);
      };
    }, [onClose]);

    return (
      <ModalBackdrop
        ariaLabel="Keyboard shortcuts"
        backdropClassName="shortcuts-overlay"
        onClose={onClose}
        panelClassName="shortcuts-panel"
      >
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
        <div className="shortcuts-groups">
          {shortcutColumns.map(
            (groups: readonly ShortcutGroupData[], index) => {
              const returnValue = (
                <ShortcutColumn groups={groups} key={index} />
              );
              return returnValue;
            },
          )}
        </div>
      </ModalBackdrop>
    );
  };

interface KeyboardShortcutsHelpProperties {
  readonly onClose: () => void;
}

export default KeyboardShortcutsHelp;
