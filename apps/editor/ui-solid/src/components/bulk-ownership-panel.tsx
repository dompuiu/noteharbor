/* oxlint-disable eslint/max-lines-per-function -- Component markup and controller setup keep the DOM contract and handlers together. */
import { For, createMemo, createSignal } from "solid-js";
import BulkOwnershipOption from "./bulk-ownership-option";
import BulkPanel from "./bulk-panel";
import type DomainTypes from "../types/domain";
import type { JSX } from "@solidjs/web";
import reactiveModule from "../lib/reactive";

interface BulkOwnershipPanelProperties {
  readonly anchor: LockedElement | undefined;
  readonly error?: string;
  readonly notes?: readonly DomainTypes.Note[];
  readonly onApply: (isOwned: boolean) => void;
  readonly onClose: () => void;
  readonly saving?: boolean;
}

interface OwnershipOption {
  readonly count: number;
  readonly key: string;
  readonly label: string;
  readonly value: boolean;
}

const OWNERSHIP_PANEL_WIDTH = 360,
  { createDomId } = reactiveModule,
  pluralSuffix = function pluralSuffix(count: number): string {
    if (count !== 1) {
      return "s";
    }
    return "";
  },
  ownershipWord = function ownershipWord(isOwned: boolean): string {
    if (isOwned) {
      return "owned";
    }
    return "unowned";
  },
  resolveAnnouncer = function resolveAnnouncer(
    staged: boolean | undefined,
  ): string {
    if (staged !== undefined) {
      return `Selected notes will be marked ${ownershipWord(staged)}.`;
    }
    return "";
  },
  buildOwnershipOptions = function buildOwnershipOptions(
    ownedCount: number,
    unownedCount: number,
  ): readonly OwnershipOption[] {
    const ownedOption: OwnershipOption = {
        count: ownedCount,
        key: "owned",
        label: "Owned",
        value: true,
      },
      unownedOption: OwnershipOption = {
        count: unownedCount,
        key: "unowned",
        label: "Unowned",
        value: false,
      };
    return [ownedOption, unownedOption];
  },
  // The bulk Ownership panel. It stages one state for the whole selection, so
  // The bar carries a single action instead of a pair of buttons that both
  // Write the moment they are clicked. The caller owns the write and refetch.
  BulkOwnershipPanel = function BulkOwnershipPanel(
    properties: BulkOwnershipPanelProperties,
  ): JSX.Element {
    const groupId = createDomId("ownership"),
      [staged, setStaged] = createSignal<boolean | undefined>(),
      firstOptionState: { element?: LockedHTMLInputElement } = {},
      notes = (): readonly DomainTypes.Note[] => properties.notes ?? [],
      selectedCount = createMemo(() => notes().length),
      ownedCount = createMemo(
        () => notes().filter((note) => note.owned).length,
      ),
      unownedCount = createMemo(() => selectedCount() - ownedCount()),
      options = createMemo(() =>
        buildOwnershipOptions(ownedCount(), unownedCount()),
      ),
      selectedNoun = createMemo(() => {
        const count = selectedCount(),
          suffix = pluralSuffix(count);
        return `${count} selected note${suffix}`;
      }),
      isSaving = (): boolean => properties.saving ?? false,
      announcer = createMemo(() => resolveAnnouncer(staged())),
      canApply = (): boolean => !isSaving() && staged() !== undefined,
      handleApply = function handleApply(): void {
        const current = staged();
        if (current !== undefined) {
          properties.onApply(current);
        }
      },
      focusFirstOption = function focusFirstOption(): void {
        firstOptionState.element?.focus();
      };
    return (
      <BulkPanel
        anchor={properties.anchor}
        announcer={announcer()}
        error={properties.error ?? ""}
        focus={focusFirstOption}
        id="bulk-ownership-panel"
        onClose={properties.onClose}
        onPrimary={handleApply}
        primaryDisabled={!canApply()}
        primaryLabel={`Apply to ${selectedCount()} note${pluralSuffix(selectedCount())}`}
        saving={isSaving()}
        scope={`${selectedNoun()} · set one state for all`}
        title="Ownership"
        width={OWNERSHIP_PANEL_WIDTH}
      >
        <span class="bulk-panel-label" id={`${groupId}-label`}>
          Mark the selection as
        </span>
        <div
          aria-labelledby={`${groupId}-label`}
          class="bulk-ownership-options"
          role="radiogroup"
        >
          <For each={options()} keyed={(option) => option.key}>
            {(option, index) => {
              const row = (
                <BulkOwnershipOption
                  count={option().count}
                  groupId={groupId}
                  index={index()}
                  inputReference={(
                    element: LockedHTMLInputElement | null,
                  ): void => {
                    if (index() === 0) {
                      firstOptionState.element = element ?? undefined;
                    }
                  }}
                  label={option().label}
                  onChange={(isValue: boolean): void => {
                    setStaged(isValue);
                  }}
                  optionKey={option().key}
                  saving={isSaving()}
                  selectedCount={selectedCount()}
                  staged={staged()}
                  value={option().value}
                />
              );
              return row;
            }}
          </For>
        </div>
      </BulkPanel>
    );
  };

export default BulkOwnershipPanel;
