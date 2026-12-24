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

interface TagsFieldActions {
  readonly closeSuggestions: () => void;
  readonly commitRaw: (raw: string) => void;
  readonly focusInput: () => void;
  readonly pick: (entry?: string) => void;
  readonly removeTag: (tag: string) => void;
  readonly toggleSuggestions: () => void;
}

const { collectFreshTagParts } = tagsFieldHelpersModule,
  { splitTagInput, tagKey } = tagsModule,
  // The deferred focus returns from a click whose control may unmount.
  // If the click already moved focus elsewhere, leave it there instead of
  // Pulling it back into this field.
  focusInputCore = function focusInputCore(
    options: TagsFieldActionsOptions,
  ): void {
    const active = document.activeElement;
    if (
      !active ||
      active === document.body ||
      options.containerRef.current?.contains(active) === true
    ) {
      options.inputRef.current?.focus();
    }
  },
  createFocusInput = function createFocusInput(
    options: TagsFieldActionsOptions,
  ): () => void {
    return (): void => {
      focusInputCore(options);
    };
  },
  applyFreshTags = function applyFreshTags(
    options: TagsFieldActionsOptions,
    fresh: readonly string[],
  ): void {
    options.setNotice(undefined);
    options.onChange([...options.value, ...fresh]);
    const unknown = fresh.filter(
      (tag) => !options.vocabularyKeys.has(tag.toLowerCase()),
    );
    if (unknown.length > 0) {
      options.onCreate?.(unknown);
    }
  },
  resetTagInput = function resetTagInput(
    options: TagsFieldActionsOptions,
    focusInput: () => void,
  ): void {
    options.setInput("");
    options.setHighlighted(-1);
    requestAnimationFrame(focusInput);
  },
  collectTagParts = function collectTagParts(
    options: TagsFieldActionsOptions,
    parts: readonly string[],
  ): readonly string[] {
    return collectFreshTagParts(parts, {
      maxLength: options.maxLength,
      maxTags: options.maxTags,
      selectedKeys: options.selectedKeys,
      setNotice: options.setNotice,
      value: options.value,
    });
  },
  finishCommittedParts = function finishCommittedParts(
    options: TagsFieldActionsOptions,
    focusInput: () => void,
    parts: readonly string[],
  ): void {
    const fresh = collectTagParts(options, parts);
    if (fresh.length === 0) {
      return;
    }
    applyFreshTags(options, fresh);
    resetTagInput(options, focusInput);
  },
  commitRawParts = function commitRawParts(
    options: TagsFieldActionsOptions,
    focusInput: () => void,
    raw: string,
  ): void {
    const parts = splitTagInput(raw);
    if (parts.length === 0) {
      return;
    }
    finishCommittedParts(options, focusInput, parts);
  },
  createCommitRawHandler = function createCommitRawHandler(
    options: TagsFieldActionsOptions,
    focusInput: () => void,
  ): (raw: string) => void {
    return (raw: string): void => {
      commitRawParts(options, focusInput, raw);
    };
  },
  createCloseSuggestionsHandler = function createCloseSuggestionsHandler(
    options: TagsFieldActionsOptions,
  ): () => void {
    return (): void => {
      options.setIsOpen(false);
      options.setHighlighted(-1);
    };
  },
  createToggleSuggestionsHandler = function createToggleSuggestionsHandler(
    options: TagsFieldActionsOptions,
  ): () => void {
    return (): void => {
      options.setIsOpen((current) => !current);
      options.setHighlighted(-1);
    };
  },
  createRemoveTagHandler = function createRemoveTagHandler(
    options: TagsFieldActionsOptions,
    focusInput: () => void,
  ): (tag: string) => void {
    return (tag: string): void => {
      options.onChange(
        options.value.filter((item) => tagKey(item) !== tagKey(tag)),
      );
      requestAnimationFrame(focusInput);
    };
  },
  createPickHandler = function createPickHandler(
    options: TagsFieldActionsOptions,
    commitRaw: (raw: string) => void,
  ): (entry?: string) => void {
    return (entry?: string): void => {
      if (entry?.startsWith("__create:") === true) {
        commitRaw(options.trimmed);
      } else {
        commitRaw(entry ?? options.input);
      }
      options.setIsOpen(false);
    };
  },
  createTagsFieldHandle = function createTagsFieldHandle(
    commitRaw: (raw: string) => void,
    inputReference: LockedReferenceObject<LockedHTMLInputElement | null>,
  ): TagsFieldHandle {
    return {
      // Commit from outside (e.g. a suggestion cloud below the field)
      // Through the same dedupe/limit path as typing.
      add: (raw): void => {
        commitRaw(raw);
      },
      focus: (): void => {
        inputReference.current?.focus();
      },
      select: (): void => {
        inputReference.current?.select();
      },
    };
  },
  createTagsFieldActionsResult = function createTagsFieldActionsResult(
    options: TagsFieldActionsOptions,
    focusInput: () => void,
    commitRaw: (raw: string) => void,
  ): TagsFieldActions {
    return {
      closeSuggestions: createCloseSuggestionsHandler(options),
      commitRaw,
      focusInput,
      pick: createPickHandler(options, commitRaw),
      removeTag: createRemoveTagHandler(options, focusInput),
      toggleSuggestions: createToggleSuggestionsHandler(options),
    };
  },
  useTagsFieldActions = function useTagsFieldActions(
    options: TagsFieldActionsOptions,
  ): TagsFieldActions {
    const focusInput = createFocusInput(options),
      commitRaw = createCommitRawHandler(options, focusInput);
    useImperativeHandle(options.forwardedRef, () =>
      createTagsFieldHandle(commitRaw, options.inputRef),
    );
    return createTagsFieldActionsResult(options, focusInput, commitRaw);
  };

export default useTagsFieldActions;
