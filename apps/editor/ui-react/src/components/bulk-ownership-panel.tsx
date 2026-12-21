import { type RefObject, useId, useRef, useState } from "react";
import BulkPanel from "./bulk-panel";
import type DomainTypes from "../types/domain";

// The bulk Ownership panel. It stages one state for the whole selection, so the
// Bar carries a single action instead of a pair of buttons that both write the
// Moment they are clicked. The Table screen owns the write and its refetch;
// This panel only holds the staged choice.
interface BulkOwnershipPanelProps {
  anchorRef: RefObject<Element | null>;
  error?: string;
  notes?: DomainTypes.Note[];
  onApply: (owned: boolean) => void;
  onClose: () => void;
  saving?: boolean;
}

interface BulkOwnershipOptionCopyProps {
  content: string;
  count: number;
  hintId: string;
  label: string;
  selectedCount: number;
}

interface BulkOwnershipOptionProps {
  count: number;
  firstOptionRef: RefObject<HTMLInputElement | null>;
  groupId: string;
  index: number;
  label: string;
  onChange: (value: boolean) => void;
  optionKey: string;
  saving: boolean;
  selectedCount: number;
  staged: boolean | undefined;
  value: boolean;
}

const pluralSuffix = function pluralSuffix(count: number): string {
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
  },
  BulkOwnershipOptionCopy = function BulkOwnershipOptionCopy({
    content,
    count,
    hintId,
    label,
    selectedCount,
  }: BulkOwnershipOptionCopyProps) {
    return (
      <span className="bulk-ownership-option-copy">
        <span className="bulk-ownership-option-label">{label}</span>
        <span className="bulk-ownership-option-hint" id={hintId}>
          {count} of {selectedCount} currently {content}
        </span>
      </span>
    );
  },
  BulkOwnershipOption = function BulkOwnershipOption({
    count,
    firstOptionRef,
    groupId,
    index,
    label,
    onChange,
    optionKey,
    saving,
    selectedCount,
    staged,
    value,
  }: BulkOwnershipOptionProps) {
    const hintId = `${groupId}-${optionKey}-hint`,
      resolvedRef = optionRef(index, firstOptionRef),
      content = ownershipWord(value);
    return (
      <label className="bulk-ownership-option">
        <input
          aria-describedby={hintId}
          aria-label={label}
          checked={staged === value}
          disabled={saving}
          name={groupId}
          onChange={() => onChange(value)}
          ref={resolvedRef}
          type="radio"
        />
        <BulkOwnershipOptionCopy
          content={content}
          count={count}
          hintId={hintId}
          label={label}
          selectedCount={selectedCount}
        />
      </label>
    );
  },
  BulkOwnershipPanel = function BulkOwnershipPanel({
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
          {options.map((option, index) => (
            <BulkOwnershipOption
              count={option.count}
              firstOptionRef={firstOptionRef}
              groupId={groupId}
              index={index}
              key={option.key}
              label={option.label}
              onChange={setStaged}
              optionKey={option.key}
              saving={saving}
              selectedCount={selectedCount}
              staged={staged}
              value={option.value}
            />
          ))}
        </div>
      </BulkPanel>
    );
  };

export default BulkOwnershipPanel;
