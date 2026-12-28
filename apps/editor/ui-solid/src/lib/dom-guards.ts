// Runtime narrowing for readonly DOM views. Locked element types describe only
// What the UI reads, while browser APIs and testing helpers need the full DOM
// Interfaces; these guards verify the runtime object before handing it over.
const domTypeGuards = {
  requireElement: function requireElement(value: LockedElement): Element {
    if (!(value instanceof Element)) {
      throw new TypeError("Expected a DOM Element");
    }
    return value;
  },
  requireHTMLElement: function requireHTMLElement(
    value: LockedElement,
  ): HTMLElement {
    if (!(value instanceof HTMLElement)) {
      throw new TypeError("Expected an HTMLElement");
    }
    return value;
  },
  requireHTMLFormElement: function requireHTMLFormElement(
    value: LockedElement,
  ): HTMLFormElement {
    if (!(value instanceof HTMLFormElement)) {
      throw new TypeError("Expected an HTMLFormElement");
    }
    return value;
  },
  requireHTMLInputElement: function requireHTMLInputElement(
    value: LockedElement,
  ): HTMLInputElement {
    if (!(value instanceof HTMLInputElement)) {
      throw new TypeError("Expected an HTMLInputElement");
    }
    return value;
  },
  requireNode: function requireNode(value: LockedElement): Node {
    if (!(value instanceof Node)) {
      throw new TypeError("Expected a DOM Node");
    }
    return value;
  },
};

export default domTypeGuards;
