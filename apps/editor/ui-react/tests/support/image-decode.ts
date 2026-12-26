// `jsdom` does not implement `HTMLImageElement.decode`, and the popover only
// Paints a source it has decoded. Define a resolving stand-in and hand back a
// Restore function so each test can put the host state back.
const resolveImageDecode = async (): Promise<void> => {
    /* The host resolves the image immediately. */
  },
  stubImageDecode = function stubImageDecode(): () => void {
    const { prototype } = HTMLImageElement,
      original = Object.getOwnPropertyDescriptor(prototype, "decode");

    Object.defineProperty(prototype, "decode", {
      configurable: true,
      value: resolveImageDecode,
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
