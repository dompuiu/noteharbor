import { type Dispatch, type SetStateAction, useImperativeHandle } from "react";
import tagsFieldHelpersModule from "./tags-field-helpers";
import tagsModule from "../lib/tags";

interface TagsFieldNotice {
  readonly kind: "duplicate" | "error";
  readonly text: string;
}

interface TagsFieldHandle {
  readonly focus: () => void;
  readonly select: () => void;
  readonly add: (raw: string) => void;
}

interface TagsFieldActionsOptions {
  readonly containerRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly forwardedRef: LockedForwardedReference<TagsFieldHandle>;
  readonly input: string;
  readonly inputRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly maxLength: number | undefined;
  readonly maxTags: number | undefined;
  readonly onChange: (value: readonly string[]) => void;
  readonly onCreate: ((tags: readonly string[]) => void) | undefined;
  readonly selectedKeys: Readonly<ReadonlySet<string>>;
  readonly setHighlighted: Dispatch<SetStateAction<number>>;
  readonly setInput: Dispatch<SetStateAction<string>>;
  readonly setIsOpen: Dispatch<SetStateAction<boolean>>;
  readonly setNotice: Dispatch<SetStateAction<TagsFieldNotice | undefined>>;
  readonly trimmed: string;
  readonly value: readonly string[];
  readonly vocabularyKeys: Readonly<ReadonlySet<string>>;
}

const { collectFreshTagParts } = tagsFieldHelpersModule,
  { splitTagInput, tagKey } = tagsModule,
  useTagsFieldActions = function useTagsFieldActions({
    containerRef,
    forwardedRef,
    input,
    inputRef,
    maxLength,
    maxTags,
    onChange,
    onCreate,
    selectedKeys,
    setHighlighted,
    setInput,
    setIsOpen,
    setNotice,
    trimmed,
    value,
    vocabularyKeys,
  }: TagsFieldActionsOptions): {
    readonly closeSuggestions: () => void;
    readonly commitRaw: (raw: string) => void;
    readonly focusInput: () => void;
    readonly pick: (entry?: string) => void;
    readonly removeTag: (tag: string) => void;
    readonly toggleSuggestions: () => void;
  } {
    const focusInput = function focusInput(): void {
        const active = document.activeElement;

        // The deferred focus returns from a click whose control may unmount.
        // If the click already moved focus elsewhere, leave it there instead of
        // Pulling it back into this field.
        if (
          !active ||
          active === document.body ||
          containerRef.current?.contains(active) === true
        ) {
          inputRef.current?.focus();
        }
      },
      applyFreshTags = function applyFreshTags(fresh: readonly string[]): void {
        setNotice(undefined);
        onChange([...value, ...fresh]);
        const unknown = fresh.filter(
          (tag) => !vocabularyKeys.has(tag.toLowerCase()),
        );
        if (unknown.length > 0) {
          onCreate?.(unknown);
        }
      },
      resetTagInput = function resetTagInput(): void {
        setInput("");
        setHighlighted(-1);
        requestAnimationFrame(focusInput);
      },
      closeSuggestions = function closeSuggestions(): void {
        setIsOpen(false);
        setHighlighted(-1);
      },
      toggleSuggestions = function toggleSuggestions(): void {
        setIsOpen((current) => !current);
        setHighlighted(-1);
      },
      commitRaw = function commitRaw(raw: string): void {
        const parts = splitTagInput(raw);
        if (parts.length === 0) {
          return;
        }
        {
          const fresh = collectFreshTagParts(parts, {
            maxLength,
            maxTags,
            selectedKeys,
            setNotice,
            value,
          });
          if (fresh.length === 0) {
            return;
          }
          applyFreshTags(fresh);
          resetTagInput();
        }
      },
      removeTag = function removeTag(tag: string): void {
        onChange(value.filter((item) => tagKey(item) !== tagKey(tag)));
        requestAnimationFrame(focusInput);
      },
      pick = function pick(entry?: string): void {
        if (entry?.startsWith("__create:") === true) {
          commitRaw(trimmed);
        } else {
          commitRaw(entry ?? input);
        }
        setIsOpen(false);
      };

    useImperativeHandle(forwardedRef, () => {
      const returnValue: TagsFieldHandle = {
        // Commit from outside (e.g. a suggestion cloud below the field)
        // Through the same dedupe/limit path as typing.
        add: (raw) => {
          commitRaw(raw);
        },
        focus: () => inputRef.current?.focus(),
        select: () => inputRef.current?.select(),
      };
      return returnValue;
    });

    return {
      closeSuggestions,
      commitRaw,
      focusInput,
      pick,
      removeTag,
      toggleSuggestions,
    };
  };

export default useTagsFieldActions;
