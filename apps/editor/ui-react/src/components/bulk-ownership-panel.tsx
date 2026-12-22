import { type RefObject, useId, useRef, useState } from "react";
import BulkPanel from "./bulk-panel";
import type DomainTypes from "../types/domain";

// The bulk Ownership panel. It stages one state for the whole selection, so the
// Bar carries a single action instead of a pair of buttons that both write the
// Moment they are clicked. The Table screen owns the write and its refetch;
// This panel only holds the staged choice.
interface BulkOwnershipPanelProperties {
  anchorRef: RefObject<Element | null>;
  error?: string;
  notes?: DomainTypes.Note[];
  onApply: (isOwned: boolean) => void;
  onClose: () => void;
  saving?: boolean;
}

interface BulkOwnershipOptionCopyProperties {
  content: string;
  count: number;
  hintId: string;
  label: string;
  selectedCount: number;
}

interface BulkOwnershipOptionProperties {
  count: number;
  firstOptionRef: RefObject<HTMLInputElement | null>;
  groupId: string;
  index: number;
  label: string;
  onChange: (isValue: boolean) => void;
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
  ownershipWord = function ownershipWord(isOwned: boolean): string {
    if (isOwned) {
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
  optionReference = function optionReference(
    index: number,
    firstOptionReference: RefObject<HTMLInputElement | null>,
  ): RefObject<HTMLInputElement | null> | undefined {
    if (index === 0) {
      return firstOptionReference;
    }
    return;
  },
  BulkOwnershipOptionCopy = function BulkOwnershipOptionCopy({
    content,
    count,
    hintId,
    label,
    selectedCount,
  }: BulkOwnershipOptionCopyProperties) {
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
  }: BulkOwnershipOptionProperties) {
    const hintId = `${groupId}-${optionKey}-hint`,
      resolvedReference = optionReference(index, firstOptionRef),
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
          ref={resolvedReference}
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
  }: BulkOwnershipPanelProperties) {
    const firstOptionReference = useRef<HTMLInputElement | null>(null),
      groupId = useId(),
      [staged, setStaged] = useState<boolean | undefined>(),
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
        focusRef={firstOptionReference}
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
            const returnValue = (
              <BulkOwnershipOption
                count={option.count}
                firstOptionRef={firstOptionReference}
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
            );
            return returnValue;
          })}
        </div>
      </BulkPanel>
    );
  };

export default BulkOwnershipPanel;
