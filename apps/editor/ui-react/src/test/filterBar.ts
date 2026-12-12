import { screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";

export function filterFieldButton(): HTMLElement {
  return screen.getByRole("button", { name: /^Filter field/ });
}

// Open the field menu and pick one of its options by its visible label.
export async function chooseFilterField(
  user: UserEvent,
  label: string,
): Promise<void> {
  await user.click(filterFieldButton());
  const menu = await screen.findByRole("menu", { name: "Filter field" });
  await user.click(within(menu).getByRole("menuitemradio", { name: label }));
}
