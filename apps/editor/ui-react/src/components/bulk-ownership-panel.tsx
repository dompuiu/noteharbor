"use no memo";

import { type ComponentProps, type JSX, useId, useRef, useState } from "react";
import BulkOwnershipOption from "./bulk-ownership-option";
import BulkPanel from "./bulk-panel";
import type DomainTypes from "../types/domain";

// The bulk Ownership panel. It stages one state for the whole selection, so the
// Bar carries a single action instead of a pair of buttons that both write the
// Moment they are clicked. The Table screen owns the write and its refetch;
// This panel only holds the staged choice.
interface BulkOwnershipPanelProperties {
  readonly anchorRef: LockedReferenceObject<LockedElement | null>;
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

interface OwnershipStaging {
  readonly firstOptionReference: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly groupId: string;
  readonly setStaged: (isStaged: boolean) => void;
  readonly staged: boolean | undefined;
}

interface OwnershipSummary {
  readonly options: readonly OwnershipOption[];
  readonly selectedCount: number;
  readonly selectedNoun: string;
  readonly suffix: string;
}

interface OwnershipPanelState extends OwnershipStaging, OwnershipSummary {
  readonly announcer: string;
  readonly canApply: boolean;
  readonly saving: boolean;
}

type BulkPanelComponentProperties = ComponentProps<typeof BulkPanel>;
type OwnershipPanelProperties = Pick<
  BulkPanelComponentProperties,
  | "anchorRef"
  | "announcer"
  | "error"
  | "focusRef"
  | "id"
  | "onClose"
  | "onPrimary"
  | "primaryDisabled"
  | "primaryLabel"
  | "saving"
  | "scope"
  | "title"
  | "width"
>;

const OWNERSHIP_PANEL_WIDTH = 360,
  pluralSuffix = function pluralSuffix(count: number): string {
    if (count === 1) {
      return "";
    }
    return "s";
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
    if (staged === undefined) {
      return "";
    }
    return `Selected notes will be marked ${ownershipWord(staged)}.`;
  },
  buildOwnershipOptions = function buildOwnershipOptions(
    ownedCount: number,
    unownedCount: number,
  ): readonly OwnershipOption[] {
    return [
      { count: ownedCount, key: "owned", label: "Owned", value: true },
      { count: unownedCount, key: "unowned", label: "Unowned", value: false },
    ];
  },
  useOwnershipStaging = function useOwnershipStaging(): OwnershipStaging {
    const firstOptionReference = useRef<HTMLInputElement | null>(null),
      groupId = useId(),
      [staged, setStaged] = useState<boolean | undefined>();
    return { firstOptionReference, groupId, setStaged, staged };
  },
  useOwnershipSummary = function useOwnershipSummary(
    notes: readonly DomainTypes.Note[],
  ): OwnershipSummary {
    const selectedCount = notes.length,
      ownedCount = notes.filter((note) => note.owned).length,
      unownedCount = selectedCount - ownedCount,
      suffix = pluralSuffix(selectedCount),
      selectedNoun = `${selectedCount} selected note${suffix}`;
    return {
      options: buildOwnershipOptions(ownedCount, unownedCount),
      selectedCount,
      selectedNoun,
      suffix,
    };
  },
  useOwnershipPanelState = function useOwnershipPanelState(
    properties: BulkOwnershipPanelProperties,
  ): OwnershipPanelState {
    const notes = properties.notes ?? [],
      saving = properties.saving ?? false,
      staging = useOwnershipStaging(),
      summary = useOwnershipSummary(notes);
    return {
      ...staging,
      ...summary,
      announcer: resolveAnnouncer(staging.staged),
      canApply: !saving && staging.staged !== undefined,
      saving,
    };
  },
  buildOwnershipOptionProperties = function buildOwnershipOptionProperties(
    option: OwnershipOption,
    index: number,
    state: OwnershipPanelState,
  ): ComponentProps<typeof BulkOwnershipOption> {
    return {
      count: option.count,
      firstOptionRef: state.firstOptionReference,
      groupId: state.groupId,
      index,
      label: option.label,
      onChange: state.setStaged,
      optionKey: option.key,
      saving: state.saving,
      selectedCount: state.selectedCount,
      staged: state.staged,
      value: option.value,
    };
  },
  collectOwnershipOptions = function collectOwnershipOptions(
    state: OwnershipPanelState,
  ): readonly JSX.Element[] {
    return state.options.map((option, index) => {
      const returnValue = (
        <BulkOwnershipOption
          {...buildOwnershipOptionProperties(option, index, state)}
          key={option.key}
        />
      );
      return returnValue;
    });
  },
  BulkOwnershipOptions = function BulkOwnershipOptions({
    state,
  }: {
    readonly state: OwnershipPanelState;
  }): JSX.Element {
    return (
      <>
        <span className="bulk-panel-label" id={`${state.groupId}-label`}>
          Mark the selection as
        </span>
        <div
          aria-labelledby={`${state.groupId}-label`}
          className="bulk-ownership-options"
          role="radiogroup"
        >
          {collectOwnershipOptions(state)}
        </div>
      </>
    );
  },
  createOwnershipApplyHandler = function createOwnershipApplyHandler(
    state: OwnershipPanelState,
    onApply: (isOwned: boolean) => void,
  ): () => void {
    return function handleApplyOwnership(): void {
      if (state.staged !== undefined) {
        onApply(state.staged);
      }
    };
  },
  buildOwnershipPanelProperties = function buildOwnershipPanelProperties(
    properties: BulkOwnershipPanelProperties,
    state: OwnershipPanelState,
  ): OwnershipPanelProperties {
    return {
      anchorRef: properties.anchorRef,
      announcer: state.announcer,
      error: properties.error ?? "",
      focusRef: state.firstOptionReference,
      id: "bulk-ownership-panel",
      onClose: properties.onClose,
      onPrimary: createOwnershipApplyHandler(state, properties.onApply),
      primaryDisabled: !state.canApply,
      primaryLabel: `Apply to ${state.selectedCount} note${state.suffix}`,
      saving: state.saving,
      scope: `${state.selectedNoun} · set one state for all`,
      title: "Ownership",
      width: OWNERSHIP_PANEL_WIDTH,
    };
  },
  BulkOwnershipPanel = function BulkOwnershipPanel(
    properties: BulkOwnershipPanelProperties,
  ): JSX.Element {
    const state = useOwnershipPanelState(properties);
    return (
      <BulkPanel {...buildOwnershipPanelProperties(properties, state)}>
        <BulkOwnershipOptions state={state} />
      </BulkPanel>
    );
  };

export default BulkOwnershipPanel;
