// jsdom does not implement `HTMLImageElement.decode`, and the popover only
// paints a source it has decoded. Define a resolving stand-in and hand back a
// restore function so each test can put the host state back.
export function stubImageDecode(): () => void {
  const proto = window.HTMLImageElement.prototype;
  const original = Object.getOwnPropertyDescriptor(proto, "decode");

  Object.defineProperty(proto, "decode", {
    configurable: true,
    value: () => Promise.resolve(),
    writable: true,
  });

  return () => {
    if (original) {
      Object.defineProperty(proto, "decode", original);
      return;
    }

    delete (proto as { decode?: unknown }).decode;
  };
}
