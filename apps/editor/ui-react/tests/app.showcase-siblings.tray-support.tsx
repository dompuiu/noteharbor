import { expect, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../src/types/domain";
import { MemoryRouter } from "react-router-dom";
import apiModule from "../src/lib/api";
import domTypeGuards from "../src/lib/dom-guards";
import routesModule from "../src/lib/routes";
import siblingSupport from "./app.showcase-siblings.support";

const { getShowcaseTree } = apiModule,
  { SHOWCASE_ROUTES } = routesModule,
  { ShowcaseTestApp, siblingTree } = siblingSupport,
  renderAt = function renderAt(path: string): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={[path]}>
        <ShowcaseTestApp />
      </MemoryRouter>,
    );
  },
  openShowcase = async function openShowcase(
    tree: readonly DomainTypes.ShowcaseNode[] = siblingTree(),
  ): Promise<ReturnType<typeof render>> {
    vi.mocked(getShowcaseTree).mockResolvedValue({
      nodes: tree,
      showcase_id: 1,
    });
    const result = renderAt(SHOWCASE_ROUTES.showcase(1));
    await screen.findByRole("heading", { name: "Summer" });
    return result;
  },
  chip = function chip(): HTMLElement {
    return screen.getByRole("button", { name: /^Show 3 sibling notes/ });
  },
  cardButton = function cardButton(): HTMLElement {
    return screen.getByRole("button", {
      name: "Pick 22a · 1917 · 1 leu",
    });
  },
  openTray = async function openTray(): Promise<{
    tray: HTMLElement;
    user: UserEvent;
  }> {
    await openShowcase();
    const user = userEvent.setup();
    await user.click(chip());
    return {
      tray: await screen.findByRole("dialog", {
        name: "Pick 22a · 1917 · 1 leu",
      }),
      user,
    };
  },
  firstAvailableSibling = function firstAvailableSibling(
    tray: LockedHTMLElement,
  ): HTMLElement {
    return within(domTypeGuards.requireHTMLElement(tray)).getByRole("button", {
      name: "Select Pick 23b · 1919 · 2 lei",
    });
  },
  waitForFirstSiblingFocus = async function waitForFirstSiblingFocus(
    tray: LockedHTMLElement,
  ): Promise<void> {
    await waitFor(() => {
      expect(firstAvailableSibling(tray)).toHaveFocus();
    });
  },
  pressKeyAndExpectFocus = async function pressKeyAndExpectFocus(
    user: ReturnType<typeof userEvent.setup>,
    key: string,
    element: LockedHTMLElement,
  ): Promise<void> {
    await user.keyboard(key);

    expect(element).toHaveFocus();
  },
  expectSelectedSiblingWalk = async function expectSelectedSiblingWalk(
    tray: LockedHTMLElement,
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    const picked = within(domTypeGuards.requireHTMLElement(tray)).getByRole(
      "button",
      {
        name: "Pick 23b · 1919 · 2 lei selected",
      },
    );

    expect(picked).toHaveFocus();

    await user.keyboard("{ArrowRight}");

    expect(
      within(domTypeGuards.requireHTMLElement(tray)).getByRole("button", {
        name: "Select Pick 25d · 1921 · 10 lei",
      }),
    ).toHaveFocus();

    await user.keyboard("{ArrowLeft}");

    expect(picked).toHaveFocus();
  },
  selectFirstSiblingAndFocusReplace =
    async function selectFirstSiblingAndFocusReplace(
      tray: LockedHTMLElement,
      user: ReturnType<typeof userEvent.setup>,
    ): Promise<HTMLElement> {
      const replace = within(domTypeGuards.requireHTMLElement(tray)).getByRole(
        "button",
        {
          name: "Replace note",
        },
      );

      await waitForFirstSiblingFocus(tray);

      expect(replace).toBeDisabled();

      await user.keyboard("{Enter}");

      expect(replace).toBeEnabled();

      await waitFor(() => {
        expect(replace).toHaveFocus();
      });
      return replace;
    },
  expectSiblingErrorRetryFlow = async function expectSiblingErrorRetryFlow(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    const tray = await screen.findByRole("dialog", {
      name: "Pick 22a · 1917 · 1 leu",
    });

    await expect(
      within(tray).findByText("Siblings are offline."),
    ).resolves.toBeInTheDocument();

    await user.click(within(tray).getByRole("button", { name: "Try again" }));

    await waitForFirstSiblingFocus(tray);
  },
  previewCounter = function previewCounter(): HTMLElement {
    return screen.getByRole("spinbutton", { name: "Image position" });
  },
  previewAnnouncer = function previewAnnouncer(): Element | null {
    return document.querySelector(".image-popover-announcer[role='status']");
  },
  expectPreviewPosition = function expectPreviewPosition(
    position: string,
  ): void {
    expect(previewCounter()).toHaveAttribute("aria-valuenow", position);
  },
  expectPreviewAnnouncer = function expectPreviewAnnouncer(text: string): void {
    expect(previewAnnouncer()).toHaveTextContent(text);
  },
  clickPreviewButton = async function clickPreviewButton(
    user: ReturnType<typeof userEvent.setup>,
    name: string,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name }));
  },
  advanceAndRetreatSiblingPreview =
    async function advanceAndRetreatSiblingPreview(
      user: ReturnType<typeof userEvent.setup>,
    ): Promise<void> {
      expectPreviewPosition("1");
      await clickPreviewButton(user, "Show next image");
      expectPreviewPosition("2");

      expect(screen.getByRole("button", { name: "Back" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );

      expectPreviewAnnouncer("Back");
      await clickPreviewButton(user, "Show previous image");
      expectPreviewPosition("1");
      expectPreviewAnnouncer("Front");
      await clickPreviewButton(user, "Back");
      expectPreviewPosition("2");
    },
  jumpSiblingPreviewToBackImage = async function jumpSiblingPreviewToBackImage(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    await user.click(previewCounter());
    await user.type(screen.getByLabelText("Image position"), "4{Enter}");
    expectPreviewPosition("4");
    await clickPreviewButton(user, "Show next image");
    expectPreviewPosition("1");
  },
  pressTabAndExpectFocus = async function pressTabAndExpectFocus(
    user: ReturnType<typeof userEvent.setup>,
    element: LockedHTMLElement,
  ): Promise<void> {
    await user.tab();

    expect(element).toHaveFocus();
  },
  pressEscapeAndExpectChipFocus = async function pressEscapeAndExpectChipFocus(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(chip()).toHaveFocus();
    });
  },
  siblingTraySupport = {
    advanceAndRetreatSiblingPreview,
    cardButton,
    chip,
    clickPreviewButton,
    expectPreviewAnnouncer,
    expectPreviewPosition,
    expectSelectedSiblingWalk,
    expectSiblingErrorRetryFlow,
    firstAvailableSibling,
    jumpSiblingPreviewToBackImage,
    openShowcase,
    openTray,
    pressEscapeAndExpectChipFocus,
    pressKeyAndExpectFocus,
    pressTabAndExpectFocus,
    previewAnnouncer,
    previewCounter,
    selectFirstSiblingAndFocusReplace,
    waitForFirstSiblingFocus,
  };

export default siblingTraySupport;
