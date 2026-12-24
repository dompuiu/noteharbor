import { type Mock, describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type { ComponentProps } from "react";
import NoteCounter from "../../src/components/note-counter";

const ENTERED_POSITION = 7,
  DIGITS_ONLY_POSITION = 123,
  SHORT_TOTAL = 5,
  renderCounter = function renderCounter(
    properties: Readonly<Partial<ComponentProps<typeof NoteCounter>>> = {},
  ): ReturnType<typeof render> {
    return render(<NoteCounter position={3} total={9} {...properties} />);
  },
  renderedValue = function renderedValue(
    container: LockedHTMLElement,
  ): Element | null {
    return container.querySelector(".note-counter-value");
  },
  openEditable = async function openEditable(
    properties = {},
  ): Promise<{ onJump: Mock; user: UserEvent }> {
    const onJump = vi.fn(),
      user = userEvent.setup();
    renderCounter({
      onJump: (position: number | undefined) => {
        onJump(position);
      },
      total: 20,
      ...properties,
    });

    {
      const field = screen.getByRole("textbox", { name: "Note position" });
      await user.click(field);
    }
    return { onJump, user };
  },
  clickNamedButton = async function clickNamedButton(
    user: UserEvent,
    name: string,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name }));
  },
  runNavigationCallbacks =
    async function runNavigationCallbacks(): Promise<void> {
      const onPrevious = vi.fn(),
        onNext = vi.fn(),
        user = userEvent.setup();
      renderCounter({
        onNext: () => {
          onNext();
        },
        onPrevious: () => {
          onPrevious();
        },
      });

      await clickNamedButton(user, "Edit previous note");
      await clickNamedButton(user, "Edit next note");

      expect(onPrevious).toHaveBeenCalledTimes(1);
      expect(onNext).toHaveBeenCalledTimes(1);
    };

describe("note counter display", () => {
  test("renders the position and total as visible text", () => {
    expect.hasAssertions();

    const { container } = renderCounter();

    expect(renderedValue(container)).toHaveTextContent("3 / 9");
  });
});

describe("note counter separator", () => {
  test("the separator joins the two numbers as a caller spells it", () => {
    expect.hasAssertions();

    const { container } = renderCounter({ separator: " of " });

    expect(renderedValue(container)).toHaveTextContent("3 of 9");
  });
});

describe("note counter navigation", () => {
  test("the previous and next controls fire their callbacks", async () => {
    expect.hasAssertions();

    await runNavigationCallbacks();
  });
});

describe("note counter labels", () => {
  test("the arrow controls use the supplied accessible names", () => {
    expect.hasAssertions();

    renderCounter({
      nextLabel: "Next slide",
      previousLabel: "Previous slide",
    });

    expect(
      screen.getByRole("button", { name: "Previous slide" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Next slide" }),
    ).toBeInTheDocument();
  });
});

describe("note counter empty", () => {
  test("an empty list drops the arrows", () => {
    expect.hasAssertions();

    renderCounter({ position: undefined, showArrows: true, total: 0 });

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("note counter noun", () => {
  test("an optional count noun names what the numbers count", () => {
    expect.hasAssertions();

    const { container } = renderCounter({ countNoun: "Image" });

    expect(container.querySelector(".note-counter-label")).toHaveTextContent(
      "Image",
    );
    // The gap after the noun is the label's margin, not a space: the raw text
    // Runs together and still reads "Image 3 / 9".
    expect(renderedValue(container)).toHaveTextContent("Image3 / 9");
  });
});

describe("note counter default noun", () => {
  test("no count noun is rendered by default", () => {
    expect.hasAssertions();

    const { container } = renderCounter();

    expect(
      container.querySelector(".note-counter-label"),
    ).not.toBeInTheDocument();
  });
});

describe("note counter add variant", () => {
  test("the add variant renders ? / N and never a number", () => {
    expect.hasAssertions();

    const { container } = renderCounter({
        addMode: true,
        position: undefined,
        total: 4,
      }),
      counter = renderedValue(container);

    expect(counter).toHaveTextContent("? / 4");
    expect(counter).not.toHaveTextContent("1 / 4");
    expect(counter).not.toHaveTextContent("0 / 4");
  });
});

describe("note counter editing enter", () => {
  test("enter jumps to the typed position", async () => {
    expect.hasAssertions();

    const { onJump, user } = await openEditable(),
      input = screen.getByRole<HTMLInputElement>("textbox", {
        name: "Note position",
      });
    await user.type(input, "7{Enter}");

    expect(onJump).toHaveBeenCalledWith(ENTERED_POSITION);
  });
});

describe("note counter editing digits", () => {
  test("only digits can be typed", async () => {
    expect.hasAssertions();

    const { onJump, user } = await openEditable({ total: 200 }),
      input = screen.getByRole<HTMLInputElement>("textbox", {
        name: "Note position",
      });
    await user.type(input, "1a2b3{Enter}");

    expect(onJump).toHaveBeenCalledWith(DIGITS_ONLY_POSITION);
  });
});

describe("note counter editing textbox", () => {
  test("the textbox exposes the number alone, not the total", () => {
    expect.hasAssertions();

    renderCounter({
      onJump: vi.fn<(position: number | undefined) => void>(),
      total: 9,
    });

    const field = screen.getByRole("textbox", { name: "Note position" });

    expect(field).toHaveTextContent(/^3$/);
    expect(field).not.toHaveTextContent("/");
  });
});

describe("note counter editing clamp", () => {
  test("an out-of-range value clamps to the nearest position", async () => {
    expect.hasAssertions();

    const { onJump, user } = await openEditable({ total: SHORT_TOTAL }),
      input = screen.getByRole<HTMLInputElement>("textbox", {
        name: "Note position",
      });
    await user.type(input, "99{Enter}");

    expect(onJump).toHaveBeenCalledWith(SHORT_TOTAL);
  });
});

describe("note counter editing escape", () => {
  test("escape restores the current number and blurs without jumping", async () => {
    expect.hasAssertions();

    const { onJump, user } = await openEditable(),
      input = screen.getByRole<HTMLInputElement>("textbox", {
        name: "Note position",
      });
    await user.type(input, "5");
    await user.keyboard("{Escape}");

    expect(onJump).not.toHaveBeenCalled();
    expect(
      screen
        .getByRole("textbox", { name: "Note position" })
        .closest(".note-counter-value"),
    ).toHaveTextContent("3 / 20");
    expect(document.activeElement).toBe(document.body);
  });
});

describe("note counter editing disallow question", () => {
  test("? cannot be typed", async () => {
    expect.hasAssertions();

    const { onJump, user } = await openEditable({
        addMode: true,
        position: undefined,
      }),
      input = screen.getByRole<HTMLInputElement>("textbox", {
        name: "Note position",
      });
    await user.type(input, "?");

    expect(input).toHaveValue("");

    await user.keyboard("{Enter}");

    expect(onJump).not.toHaveBeenCalled();
  });
});

describe("note counter editing caret", () => {
  test("left/right arrows move the caret instead of committing", async () => {
    expect.hasAssertions();

    const { onJump, user } = await openEditable(),
      input = screen.getByRole<HTMLInputElement>("textbox", {
        name: "Note position",
      });
    await user.type(input, "12");

    expect(input.selectionStart).toBe(2);

    await user.keyboard("{ArrowLeft}");

    expect(input.selectionStart).toBe(1);
    expect(onJump).not.toHaveBeenCalled();
  });
});
