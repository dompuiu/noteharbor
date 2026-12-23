import { type JSX, useId, useRef, useState } from "react";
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

interface BulkOwnershipOptionCopyProperties {
  readonly content: string;
  readonly count: number;
  readonly hintId: string;
  readonly label: string;
  readonly selectedCount: number;
}

interface BulkOwnershipOptionProperties {
  readonly count: number;
  readonly firstOptionRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly groupId: string;
  readonly index: number;
  readonly label: string;
  readonly onChange: (isValue: boolean) => void;
  readonly optionKey: string;
  readonly saving: boolean;
  readonly selectedCount: number;
  readonly staged: boolean | undefined;
  readonly value: boolean;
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
    if (staged === undefined) {
      return "";
    }
    return `Selected notes will be marked ${ownershipWord(staged)}.`;
  },
  optionReference = function optionReference(
    index: number,
    firstOptionReference: LockedReferenceObject<LockedHTMLInputElement | null>,
  ): LockedReferenceObject<LockedHTMLInputElement | null> | undefined {
    if (index === 0) {
      return firstOptionReference;
    }
    return undefined;
  },
  BulkOwnershipOptionCopy = function BulkOwnershipOptionCopy({
    content,
    count,
    hintId,
    label,
    selectedCount,
  }: BulkOwnershipOptionCopyProperties): JSX.Element {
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
  }: BulkOwnershipOptionProperties): JSX.Element {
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
          onChange={() => {
            onChange(value);
          }}
          ref={(element: LockedHTMLInputElement | null): void => {
            if (resolvedReference !== undefined) {
              Reflect.set(resolvedReference, "current", element);
            }
          }}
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
  }: BulkOwnershipPanelProperties): JSX.Element {
    const firstOptionReference = useRef<HTMLInputElement | null>(null),
      groupId = useId(),
      [staged, setStaged] = useState<boolean | undefined>(),
      selectedCount = notes.length,
      ownedCount = notes.filter((note) => note.owned).length,
      unownedCount = selectedCount - ownedCount,
      suffix = pluralSuffix(selectedCount),
      selectedNoun = `${selectedCount} selected note${suffix}`,
      canApply = !saving && staged !== undefined,
      options: readonly {
        readonly count: number;
        readonly key: string;
        readonly label: string;
        readonly value: boolean;
      }[] = [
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
          if (staged !== undefined) {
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
