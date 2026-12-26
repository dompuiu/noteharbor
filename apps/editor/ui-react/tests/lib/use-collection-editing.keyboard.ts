interface NameKeyEventInput {
  readonly key: string;
  readonly preventDefault: () => void;
  readonly readDom: () => {
    readonly input: LockedHTMLInputElement;
    readonly nativeEvent: KeyboardEvent;
  };
}

const nameKeyDefaults: Omit<
    LockedReactKeyboardEvent<LockedHTMLInputElement>,
    "currentTarget" | "key" | "nativeEvent" | "preventDefault" | "target"
  > = {
    altKey: false,
    bubbles: true,
    cancelable: true,
    charCode: 0,
    code: "",
    ctrlKey: false,
    defaultPrevented: false,
    detail: 0,
    eventPhase: 0,
    getModifierState: (): boolean => false,
    isDefaultPrevented: (): boolean => false,
    isPropagationStopped: (): boolean => false,
    isTrusted: true,
    keyCode: 0,
    locale: "",
    location: 0,
    metaKey: false,
    persist: (): void => undefined,
    repeat: false,
    shiftKey: false,
    stopPropagation: (): void => undefined,
    timeStamp: 0,
    type: "keydown",
    which: 0,
  },
  makeNameKeyEvent = function makeNameKeyEvent({
    key,
    preventDefault,
    readDom,
  }: NameKeyEventInput): LockedReactKeyboardEvent<LockedHTMLInputElement> {
    const { input, nativeEvent } = readDom();
    return {
      ...nameKeyDefaults,
      currentTarget: input,
      key,
      nativeEvent,
      preventDefault,
      target: input,
    };
  },
  makeNameKeyEventFromDom = function makeNameKeyEventFromDom(
    blur: () => void,
    key: string,
    preventDefault: () => void,
  ): LockedReactKeyboardEvent<LockedHTMLInputElement> {
    const input = document.createElement("input"),
      nativeEvent = new KeyboardEvent("keydown", { key });
    Reflect.set(input, "blur", blur);
    return makeNameKeyEvent({
      key,
      preventDefault,
      readDom: () => ({ input, nativeEvent }),
    });
  },
  keyboardModule = {
    makeNameKeyEventFromDom,
  };

export default keyboardModule;
