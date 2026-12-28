/* oxlint-disable typescript/prefer-readonly-parameter-types -- Mutable element boxes and DOM events pass through these helpers by design. */
import { For, onSettled } from "solid-js";
import type { JSX } from "@solidjs/web";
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

interface KeyboardShortcutsHelpProperties {
  readonly onClose: () => void;
}

interface ShortcutKeyCloseProperties {
  readonly onClose: () => void;
}

const handleShortcutKeyDown = function handleShortcutKeyDown(
    event: LockedDOMKeyboardEvent,
    onClose: () => void,
  ): void {
    if (!(event.key === "Escape" || event.key === "?")) {
      return;
    }
    event.preventDefault();
    onClose();
  },
  createShortcutKeyDownHandler = function createShortcutKeyDownHandler(
    properties: ShortcutKeyCloseProperties,
  ): (event: KeyboardEvent) => void {
    return function onShortcutKeyDown(event: KeyboardEvent): void {
      handleShortcutKeyDown(event, () => {
        properties.onClose();
      });
    };
  },
  { shortcutColumns } = keyboardShortcutsGroupsModule,
  ShortcutItem = function ShortcutItem(
    properties: ShortcutItemData,
  ): JSX.Element {
    return (
      <li>
        <span class="shortcuts-keys">
          <For each={properties.keys}>{(key) => <kbd>{key}</kbd>}</For>
        </span>
        <span>{properties.description}</span>
      </li>
    );
  },
  ShortcutGroup = function ShortcutGroup(
    properties: ShortcutGroupProperties,
  ): JSX.Element {
    return (
      <div class="shortcuts-group">
        <h3>{properties.title}</h3>
        <ul>
          <For
            each={properties.items}
            keyed={(item) => `${item.description}|${item.keys.join("+")}`}
          >
            {(item) => <ShortcutItem {...item()} />}
          </For>
        </ul>
      </div>
    );
  },
  ShortcutColumn = function ShortcutColumn(
    properties: ShortcutColumnProperties,
  ): JSX.Element {
    return (
      <div class="shortcuts-column">
        <For each={properties.groups} keyed={(group) => group.title}>
          {(group) => <ShortcutGroup {...group()} />}
        </For>
      </div>
    );
  },
  ShortcutColumns = function ShortcutColumns(): JSX.Element {
    return (
      <div class="shortcuts-groups">
        <For each={shortcutColumns}>
          {(groups) => <ShortcutColumn groups={groups} />}
        </For>
      </div>
    );
  },
  ShortcutsPanelHeader = function ShortcutsPanelHeader(properties: {
    readonly onClose: () => void;
  }): JSX.Element {
    return (
      <div class="shortcuts-panel-header">
        <p class="eyebrow">Keyboard shortcuts</p>
        <button
          aria-label="Close keyboard shortcuts"
          class="icon-link"
          data-shortcut="Esc"
          onClick={(): void => {
            properties.onClose();
          }}
          type="button"
        >
          Close
        </button>
      </div>
    );
  },
  registerShortcutCloser = function registerShortcutCloser(
    properties: ShortcutKeyCloseProperties,
  ): void {
    onSettled(() => {
      const onShortcutKeyDown = createShortcutKeyDownHandler(properties);
      addEventListener("keydown", onShortcutKeyDown);
      return (): void => {
        removeEventListener("keydown", onShortcutKeyDown);
      };
    });
  },
  KeyboardShortcutsHelp = function KeyboardShortcutsHelp(
    properties: KeyboardShortcutsHelpProperties,
  ): JSX.Element {
    registerShortcutCloser(properties);
    return (
      <ModalBackdrop
        ariaLabel="Keyboard shortcuts"
        backdropClassName="shortcuts-overlay"
        onClose={(): void => {
          properties.onClose();
        }}
        panelClassName="shortcuts-panel"
      >
        <ShortcutsPanelHeader onClose={properties.onClose} />
        <ShortcutColumns />
      </ModalBackdrop>
    );
  };

export default KeyboardShortcutsHelp;
