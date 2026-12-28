const requireElement = function requireElement(value: unknown): HTMLElement {
  if (!(value instanceof HTMLElement)) {
    throw new TypeError("Expected element to exist");
  }
  return value;
};

export default requireElement;
