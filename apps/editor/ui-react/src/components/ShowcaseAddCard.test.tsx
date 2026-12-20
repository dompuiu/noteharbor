import { describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { ShowcaseAddCard } from "./ShowcaseAddCard";
import userEvent from "@testing-library/user-event";

describe("ShowcaseAddCard", () => {
  test("names the things a card adds, not the screen's level", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      onAdd = vi.fn();
    render(<ShowcaseAddCard onAdd={onAdd} />);

    {
      const card = screen.getByRole("button", {
        name: "Add a note or placeholder",
      });

      expect(card).toHaveTextContent("Add a note or placeholder");
      expect(card).toHaveTextContent("Groupings too");
      expect(card).not.toHaveTextContent("level");

      await user.click(card);
    }

    expect(onAdd).toHaveBeenCalledTimes(1);
  });
});
