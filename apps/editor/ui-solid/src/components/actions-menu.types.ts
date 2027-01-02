import type AnchoredPopoverTypes from "./anchored-popover.types";

interface ActionsMenuItem {
  readonly danger?: boolean;
  readonly disabled?: boolean;
  readonly href?: string;
  readonly icon: string;
  readonly key: string;
  readonly label: string;
  readonly onSelect?: () => void;
  readonly separated?: boolean;
  readonly shortcut?: string;
}

interface ActionsMenuHandle {
  readonly open: () => void;
}

interface ActionsMenuProperties {
  readonly items: readonly ActionsMenuItem[];
  readonly label: string;
  readonly onHandle?: (handle?: ActionsMenuHandle) => void;
  readonly shortcut?: string;
}

interface ActionsMenuItemProperties {
  readonly close: () => void;
  readonly item: ActionsMenuItem;
}

interface ActionsMenuTriggerProperties {
  readonly label: string;
  readonly renderArguments: AnchoredPopoverTypes["AnchoredPopoverRenderArguments"];
  readonly shortcut: string | undefined;
}

export default interface ActionsMenuTypes {
  readonly ActionsMenuHandle: ActionsMenuHandle;
  readonly ActionsMenuItem: ActionsMenuItem;
  readonly ActionsMenuItemProperties: ActionsMenuItemProperties;
  readonly ActionsMenuProperties: ActionsMenuProperties;
  readonly ActionsMenuTriggerProperties: ActionsMenuTriggerProperties;
}
