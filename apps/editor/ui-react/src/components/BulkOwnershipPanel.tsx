import { useId, useRef, useState } from "react";
import BulkPanel from "./BulkPanel";
import type { Note } from "../types/domain";
import type { RefObject } from "react";

// The bulk Ownership panel. It stages one state for the whole selection, so the
// Bar carries a single action instead of a pair of buttons that both write the
// Moment they are clicked. The Table screen owns the write and its refetch;
// This panel only holds the staged choice.
interface BulkOwnershipPanelProps {
  anchorRef: RefObject<Element | null>;
  error?: string;
  notes?: Note[];
  onApply: (owned: boolean) => void;
  onClose: () => void;
  saving?: boolean;
}

let pluralSuffix = function pluralSuffix(count: number): string {
    if (count === 1) {
      return "";
    }
    return "s";
  },
  ownershipWord = function ownershipWord(owned: boolean): string {
    if (owned) {
      return "owned";
    }
    return "unowned";
  },
  resolveAnnouncer = function resolveAnnouncer(
    staged: boolean | undefined,
  ): string {
    if (staged == undefined) {
      return "";
    }
    return `Selected notes will be marked ${ownershipWord(staged)}.`;
  },
  optionRef = function optionRef(
    index: number,
    firstOptionRef: RefObject<HTMLInputElement | null>,
  ): RefObject<HTMLInputElement | null> | undefined {
    if (index === 0) {
      return firstOptionRef;
    }
    return undefined;
  };

const BulkOwnershipPanel = function BulkOwnershipPanel({
  anchorRef,
  error = "",
  notes = [],
  onApply,
  onClose,
  saving = false,
}: BulkOwnershipPanelProps) {
  const firstOptionRef = useRef<HTMLInputElement | null>(null),
    groupId = useId(),
    [staged, setStaged] = useState<boolean | undefined>(undefined),
    selectedCount = notes.length,
    ownedCount = notes.filter((note) => note.owned).length,
    unownedCount = selectedCount - ownedCount,
    suffix = pluralSuffix(selectedCount),
    selectedNoun = `${selectedCount} selected note${suffix}`,
    canApply = !saving && staged != undefined,
    options = [
      { count: ownedCount, key: "owned", label: "Owned", value: true },
      { count: unownedCount, key: "unowned", label: "Unowned", value: false },
    ],
    resolvedAnnouncer = resolveAnnouncer(staged);
  return (
    <BulkPanel
      anchorRef={anchorRef}
      announcer={resolvedAnnouncer}
      error={error}
      focusRef={firstOptionRef}
      id="bulk-ownership-panel"
      onClose={onClose}
      onPrimary={() => {
        if (staged != undefined) {
          onApply(staged);
        }
      }}
      primaryDisabled={!canApply}
      primaryLabel={`Apply to ${selectedCount} note${suffix}`}
      saving={saving}
      scope={`${selectedNoun} · set one state for all`}
      title="Ownership"
      width={360}
    >
      <span className="bulk-panel-label" id={`${groupId}-label`}>
        Mark the selection as
      </span>
      <div
        aria-labelledby={`${groupId}-label`}
        className="bulk-ownership-options"
        role="radiogroup"
      >
        {options.map((option, index) => {
          const hintId = `${groupId}-${option.key}-hint`,
            resolvedRef = optionRef(index, firstOptionRef),
            content = ownershipWord(option.value);
          return (
            <label className="bulk-ownership-option" key={option.key}>
              <input
                aria-describedby={hintId}
                aria-label={option.label}
                checked={staged === option.value}
                disabled={saving}
                name={groupId}
                onChange={() => setStaged(option.value)}
                ref={resolvedRef}
                type="radio"
              />
              <span className="bulk-ownership-option-copy">
                <span className="bulk-ownership-option-label">
                  {option.label}
                </span>
                <span className="bulk-ownership-option-hint" id={hintId}>
                  {option.count} of {selectedCount} currently {content}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </BulkPanel>
  );
};

export default BulkOwnershipPanel;
