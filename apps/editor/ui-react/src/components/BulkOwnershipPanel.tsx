import { useId, useRef, useState } from "react";
import { BulkPanel } from "./BulkPanel";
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

export const BulkOwnershipPanel = function BulkOwnershipPanel({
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
    unownedCount = selectedCount - ownedCount;
  let selectedNoun,
    canApply,
    options: {
      count: number;
      key: string;
      label: string;
      value: boolean;
    }[],
    text,
    resolvedAnnouncer,
    resolvedPrimaryLabel;

  if (selectedCount === 1) {
    text = "";
  } else {
    text = "s";
  }
  selectedNoun = `${selectedCount} selected note${text}`;
  canApply = !saving && staged != undefined;
  options = [
    { count: ownedCount, key: "owned", label: "Owned", value: true },
    { count: unownedCount, key: "unowned", label: "Unowned", value: false },
  ];

  if (staged == undefined) {
    resolvedAnnouncer = "";
  } else {
    let text2;
    if (staged) {
      text2 = "owned";
    } else {
      text2 = "unowned";
    }
    resolvedAnnouncer = `Selected notes will be marked ${text2}.`;
  }

  if (selectedCount === 1) {
    resolvedPrimaryLabel = "";
  } else {
    resolvedPrimaryLabel = "s";
  }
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
      primaryLabel={`Apply to ${selectedCount} note${resolvedPrimaryLabel}`}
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
          const hintId = `${groupId}-${option.key}-hint`;

          let resolvedRef, content;
          if (index === 0) {
            resolvedRef = firstOptionRef;
          } else {
            resolvedRef = undefined;
          }

          if (option.value) {
            content = "owned";
          } else {
            content = "unowned";
          }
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
