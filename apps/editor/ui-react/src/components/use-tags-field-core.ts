"use no memo";

import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import domTypeGuards from "../lib/dom-guards";
import tagsFieldHelpersModule from "./tags-field-helpers";
import tagsModule from "../lib/tags";

interface TagsFieldNotice {
  readonly kind: "duplicate" | "error";
  readonly text: string;
}

interface TagsFieldCoreOptions {
  readonly inputId: string | undefined;
  readonly onHeightChange: ((height: number) => void) | undefined;
  readonly onSearch: ((query: string) => void) | undefined;
}

interface TagsFieldCoreState {
  readonly containerRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly dropdownId: string;
  readonly dropdownRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly highlighted: number;
  readonly input: string;
  readonly inputId: string;
  readonly inputRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly isOpen: boolean;
  readonly notice: TagsFieldNotice | undefined;
  readonly setHighlighted: Dispatch<SetStateAction<number>>;
  readonly setInput: Dispatch<SetStateAction<string>>;
  readonly setIsOpen: Dispatch<SetStateAction<boolean>>;
  readonly setNotice: Dispatch<SetStateAction<TagsFieldNotice | undefined>>;
}

interface TagEntryState {
  readonly highlighted: number;
  readonly input: string;
  readonly isOpen: boolean;
  readonly notice: TagsFieldNotice | undefined;
  readonly setHighlighted: Dispatch<SetStateAction<number>>;
  readonly setInput: Dispatch<SetStateAction<string>>;
  readonly setIsOpen: Dispatch<SetStateAction<boolean>>;
  readonly setNotice: Dispatch<SetStateAction<TagsFieldNotice | undefined>>;
}

interface TagFieldReferences {
  readonly containerRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly dropdownId: string;
  readonly dropdownRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly inputId: string;
  readonly inputRef: LockedReferenceObject<LockedHTMLInputElement | null>;
}

const { TAG_SEARCH_DEBOUNCE_MS } = tagsFieldHelpersModule,
  { normalizeTag } = tagsModule,
  useTagEntryState = function useTagEntryState(): TagEntryState {
    const [input, setInput] = useState(""),
      [isOpen, setIsOpen] = useState(false),
      [highlighted, setHighlighted] = useState(-1),
      [notice, setNotice] = useState<TagsFieldNotice | undefined>();

    return {
      highlighted,
      input,
      isOpen,
      notice,
      setHighlighted,
      setInput,
      setIsOpen,
      setNotice,
    };
  },
  useTagFieldReferences = function useTagFieldReferences(
    inputIdProperty: string | undefined,
  ): TagFieldReferences {
    const containerReference = useRef<HTMLDivElement | null>(null),
      dropdownReference = useRef<HTMLDivElement | null>(null),
      inputReference = useRef<HTMLInputElement | null>(null),
      autoId = useId(),
      inputId = inputIdProperty ?? autoId;

    return {
      containerRef: containerReference,
      dropdownId: `${inputId}-suggestions`,
      dropdownRef: dropdownReference,
      inputId,
      inputRef: inputReference,
    };
  },
  observeHeightChanges = function observeHeightChanges(
    element: LockedHTMLDivElement,
    onHeightChange: (height: number) => void,
  ): () => void {
    const observer = new ResizeObserver(() => {
      onHeightChange(element.offsetHeight);
    });

    observer.observe(domTypeGuards.requireElement(element));
    return (): void => {
      observer.disconnect();
    };
  },
  useElementHeightEffect = function useElementHeightEffect(
    reference: LockedReferenceObject<LockedHTMLDivElement | null>,
    onHeightChange: ((height: number) => void) | undefined,
  ): void {
    useLayoutEffect((): (() => void) | undefined => {
      const element = reference.current;
      if (!element || !onHeightChange) {
        return undefined;
      }
      onHeightChange(element.offsetHeight);
      return observeHeightChanges(element, onHeightChange);
    }, [onHeightChange, reference]);
  },
  useTagSearchEffect = function useTagSearchEffect(
    input: string,
    onSearch: ((query: string) => void) | undefined,
  ): void {
    useEffect(() => {
      const timer = setTimeout(
        () => onSearch?.(normalizeTag(input)),
        TAG_SEARCH_DEBOUNCE_MS,
      );

      return (): void => {
        clearTimeout(timer);
      };
    }, [input, onSearch]);
  },
  useTagsFieldCore = function useTagsFieldCore({
    inputId: inputIdProperty,
    onHeightChange,
    onSearch,
  }: TagsFieldCoreOptions): TagsFieldCoreState {
    const entryState = useTagEntryState(),
      references = useTagFieldReferences(inputIdProperty);

    useElementHeightEffect(references.containerRef, onHeightChange);
    useTagSearchEffect(entryState.input, onSearch);

    return { ...entryState, ...references };
  };

export default useTagsFieldCore;
