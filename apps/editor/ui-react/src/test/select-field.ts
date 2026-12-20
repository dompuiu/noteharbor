import { screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";

// Open the Editor's select combobox and return its portalled option list.
const openSelect = async function openSelect(
    user: UserEvent,
    label: string,
  ): Promise<HTMLElement> {
    await user.click(screen.getByRole("combobox", { name: label }));
    return screen.findByRole("listbox", { name: `${label} options` });
  },
  // Pick one of a select's listed options by its visible label. The combobox
  // Never accepts a typed value that is not in this list.
  chooseSelectOption = async function chooseSelectOption(
    user: UserEvent,
    label: string,
    optionLabel: string,
  ): Promise<void> {
    const listbox = await openSelect(user, label);
    await user.click(
      within(listbox).getByRole("option", { name: optionLabel }),
    );
  },
  selectFieldModule = {
    chooseSelectOption,
    openSelect,
  };

export default selectFieldModule;
