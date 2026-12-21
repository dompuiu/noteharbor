// `jsdom` does not implement `HTMLImageElement.decode`, and the popover only
// Paints a source it has decoded. Define a resolving stand-in and hand back a
// Restore function so each test can put the host state back.
const stubImageDecode = function stubImageDecode(): () => void {
  const prototype = HTMLImageElement.prototype,
    original = Object.getOwnPropertyDescriptor(prototype, "decode");

  Object.defineProperty(prototype, "decode", {
    configurable: true,
    value: () => Promise.resolve(),
    writable: true,
  });

  return () => {
    if (original) {
      Object.defineProperty(prototype, "decode", original);
      return;
    }

    delete (prototype as { decode?: unknown }).decode;
  };
};

export default stubImageDecode;
