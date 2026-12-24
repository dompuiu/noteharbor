import { describe, expect, test } from "vitest";
import listboxNavigationSupport from "./use-listbox-navigation.support";

const { setup } = listboxNavigationSupport,
  registerEscapeDismissalTest = function registerEscapeDismissalTest(): void {
    test("dismisses an open list on Escape and ignores it when closed", () => {
      expect.hasAssertions();

      const nav = setup();

      expect(nav.press("Escape").handled).toBe(true);
      expect(nav.onEscape).toHaveBeenCalledTimes(1);
      // A field that wants Escape not to reach the surface adds the stop in its
      // Own callback; the hook only prevents the default.
      expect(nav.press("Escape").event.stopPropagation).not.toHaveBeenCalled();

      nav.setOpen(false);

      expect(nav.press("Escape").handled).toBe(false);
    });
  },
  registerTabDismissalTest = function registerTabDismissalTest(): void {
    test("closes on Tab only while open", () => {
      expect.hasAssertions();

      const nav = setup();

      expect(nav.press("Tab").handled).toBe(true);
      expect(nav.onTab).toHaveBeenCalledTimes(1);

      nav.setOpen(false);

      expect(nav.press("Tab").handled).toBe(false);
    });
  };

describe("useListboxNavigation dismissal", () => {
  registerEscapeDismissalTest();
  registerTabDismissalTest();
});
