import { screen, within } from "@solidjs/testing-library";
import type { UserEvent } from "@testing-library/user-event";

const filterFieldButton = function filterFieldButton(): HTMLElement {
    return screen.getByRole("button", { name: /^Filter field/ });
  },
  // Open the field menu and pick one of its options by its visible label.
  chooseFilterField = async function chooseFilterField(
    user: UserEvent,
    label: string,
  ): Promise<void> {
    await user.click(filterFieldButton());
    // The full suite runs many files in parallel; the menu can mount after the
    // Default one-second find timeout under that load.
    const menu = await screen.findByRole(
      "menu",
      { name: "Filter field" },
      { timeout: 3000 },
    );
    await user.click(within(menu).getByRole("menuitemradio", { name: label }));
  },
  filterBarModule = {
    chooseFilterField,
    filterFieldButton,
  };

export default filterBarModule;
