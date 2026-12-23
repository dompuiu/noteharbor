import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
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

const { TAG_SEARCH_DEBOUNCE_MS } = tagsFieldHelpersModule,
  { normalizeTag } = tagsModule,
  useTagsFieldCore = function useTagsFieldCore({
    inputId: inputIdProperty,
    onHeightChange,
    onSearch,
  }: TagsFieldCoreOptions): TagsFieldCoreState {
    const [input, setInput] = useState(""),
      [isOpen, setIsOpen] = useState(false),
      [highlighted, setHighlighted] = useState(-1),
      [notice, setNotice] = useState<TagsFieldNotice | undefined>(),
      containerReference = useRef<HTMLDivElement | null>(null),
      dropdownReference = useRef<HTMLDivElement | null>(null),
      inputReference = useRef<HTMLInputElement | null>(null),
      autoId = useId(),
      inputId = inputIdProperty ?? autoId,
      dropdownId = `${inputId}-suggestions`;

    useLayoutEffect((): (() => void) | undefined => {
      const element = containerReference.current;
      if (!element || !onHeightChange) {
        return undefined;
      }
      onHeightChange(element.offsetHeight);
      {
        const observer = new ResizeObserver(() => {
          onHeightChange(element.offsetHeight);
        });
        observer.observe(element);
        return (): void => {
          observer.disconnect();
        };
      }
    }, [onHeightChange]);

    useEffect(() => {
      const timer = setTimeout(
        () => onSearch?.(normalizeTag(input)),
        TAG_SEARCH_DEBOUNCE_MS,
      );
      return (): void => {
        clearTimeout(timer);
      };
    }, [input, onSearch]);

    return {
      containerRef: containerReference,
      dropdownId,
      dropdownRef: dropdownReference,
      highlighted,
      input,
      inputId,
      inputRef: inputReference,
      isOpen,
      notice,
      setHighlighted,
      setInput,
      setIsOpen,
      setNotice,
    };
  };

export default useTagsFieldCore;
