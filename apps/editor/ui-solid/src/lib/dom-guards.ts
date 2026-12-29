// Runtime narrowing for readonly DOM views. Locked element types describe only
// What the UI reads, while browser APIs and testing helpers need the full DOM
// Interfaces; these guards verify the runtime object before handing it over.
const requireInstance = function requireInstance<Type>(
    value: LockedElement,
    Constructor: new () => Type,
    expected: string,
  ): Type {
    if (!(value instanceof Constructor)) {
      throw new TypeError(expected);
    }
    return value;
  },
  domTypeGuards = {
    requireElement: function requireElement(value: LockedElement): Element {
      return requireInstance(value, Element, "Expected a DOM Element");
    },
    requireHTMLElement: function requireHTMLElement(
      value: LockedElement,
    ): HTMLElement {
      return requireInstance(value, HTMLElement, "Expected an HTMLElement");
    },
    requireHTMLFormElement: function requireHTMLFormElement(
      value: LockedElement,
    ): HTMLFormElement {
      return requireInstance(
        value,
        HTMLFormElement,
        "Expected an HTMLFormElement",
      );
    },
    requireHTMLInputElement: function requireHTMLInputElement(
      value: LockedElement,
    ): HTMLInputElement {
      return requireInstance(
        value,
        HTMLInputElement,
        "Expected an HTMLInputElement",
      );
    },
    requireNode: function requireNode(value: LockedElement): Node {
      return requireInstance(value, Node, "Expected a DOM Node");
    },
  };

export default domTypeGuards;
