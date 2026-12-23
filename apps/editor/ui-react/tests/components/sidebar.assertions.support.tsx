import APP_VERSION from "../../src/lib/version";
import type { UserEvent } from "@testing-library/user-event";
import { expect } from "vitest";
import { screen } from "@testing-library/react";
import sidebarSupport from "./sidebar.support";

const { CATALOG_ROUTES, requireElement, renderSidebar } = sidebarSupport,
  expectGroupMarker = function expectGroupMarker(
    container: LockedElement,
    groupId: string,
    label: string,
  ): void {
    const groupLabel = requireElement(container.querySelector(`#${groupId}`));

    expect(groupLabel).toHaveTextContent(label);
    expect(
      groupLabel.querySelector(":scope .sidebar-group-ic svg"),
    ).not.toBeNull();
  },
  expectVersionFooterPinnedToBottom =
    function expectVersionFooterPinnedToBottom(
      nav: LockedElement,
      container: LockedElement,
    ): void {
      expect(container.querySelector(".sidebar-foot")).toBeInTheDocument();

      // The footer sits after the scrolling nav, so it stays pinned bottom.
      expect(
        requireElement(nav.lastElementChild).classList.contains("sidebar-foot"),
      ).toBe(true);
    },
  expectPinnedVersionFooter = function expectPinnedVersionFooter(
    container: LockedElement,
  ): void {
    // Display-only footer: centered text, not a link or button, so it never
    // Joins the keyboard cursor stops.
    const version = screen.getByText(`v${APP_VERSION}`),
      nav = requireElement(container.querySelector("#app-sidebar"));

    expect(version).toBeInTheDocument();
    expect(version.classList.contains("sidebar-version")).toBe(true);
    expect(version.closest("#app-sidebar")).not.toBeNull();
    expect(version.closest(".sidebar-foot")).not.toBeNull();
    expect(version.tagName).toBe("SPAN");

    expectVersionFooterPinnedToBottom(nav, container);
  },
  expectSidebarPinnedState = function expectSidebarPinnedState(
    container: LockedHTMLElement,
    isPinned: boolean,
  ): void {
    const dock = container.querySelector(".sidebar-dock--pinned");
    if (isPinned) {
      expect(dock).not.toBeNull();
    } else {
      expect(dock).toBeNull();
    }
  },
  expectSidebarPinState = function expectSidebarPinState(
    pressed: "false" | "true",
  ): void {
    expect(screen.getByRole("button", { name: "Pin sidebar" })).toHaveAttribute(
      "aria-pressed",
      pressed,
    );
  },
  toggleSidebarPin = async function toggleSidebarPin(
    user: UserEvent,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name: "Pin sidebar" }));
  },
  expectReloadedSidebarPinned =
    async function expectReloadedSidebarPinned(): Promise<void> {
      const reloaded = await renderSidebar(CATALOG_ROUTES.collection(1));

      expect(
        reloaded.container.querySelector(".sidebar-dock--pinned"),
      ).not.toBeNull();
    },
  pressKeyAndExpectPinFocus = async function pressKeyAndExpectPinFocus(
    user: UserEvent,
    key: string,
  ): Promise<void> {
    await user.keyboard(key);

    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Pin sidebar" }),
    );
  },
  pressEnterToPin = async function pressEnterToPin(
    user: UserEvent,
    container: LockedHTMLElement,
  ): Promise<void> {
    await user.keyboard("{Enter}");
    expectSidebarPinnedState(container, true);
    expectSidebarPinState("true");
  },
  pressEnterToUnpin = async function pressEnterToUnpin(
    user: UserEvent,
    container: LockedHTMLElement,
  ): Promise<void> {
    await user.keyboard("{Enter}");
    expectSidebarPinnedState(container, false);
    expectSidebarPinState("false");
  },
  pressCursorKeyAndExpectDockOpen =
    async function pressCursorKeyAndExpectDockOpen(
      user: UserEvent,
      key: string,
      container: LockedHTMLElement,
    ): Promise<void> {
      await user.keyboard(key);

      expect(container.querySelector(".sidebar-dock--open")).not.toBeNull();
    },
  pressKeyAndExpectActiveText = async function pressKeyAndExpectActiveText(
    user: UserEvent,
    key: string,
    text: string,
  ): Promise<void> {
    await user.keyboard(key);

    expect(document.activeElement).toHaveTextContent(text);
  },
  pressBAndExpectSidebarCursor = async function pressBAndExpectSidebarCursor(
    user: UserEvent,
    container: LockedHTMLElement,
  ): Promise<void> {
    await user.keyboard("{b}");

    expect(container.querySelector(".sidebar-link--cursor")).not.toBeNull();
    expect(document.activeElement).toHaveTextContent("Default");
  },
  pressBAndExpectSidebarClosed = async function pressBAndExpectSidebarClosed(
    user: UserEvent,
    container: LockedHTMLElement,
    expectedFocus: LockedElement,
  ): Promise<void> {
    await user.keyboard("{b}");

    expect(container.querySelector(".sidebar-link--cursor")).toBeNull();
    expect(document.activeElement).toBe(expectedFocus);
  },
  expectEscapeReturnsFocusToOrigin =
    async function expectEscapeReturnsFocusToOrigin(
      user: UserEvent,
    ): Promise<void> {
      const origin = document.createElement("button");
      origin.textContent = "Row";
      document.body.append(origin);
      origin.focus();

      await user.keyboard("{b}");

      expect(document.activeElement).toHaveTextContent("Default");

      await user.keyboard("{Escape}");

      expect(document.activeElement).toBe(origin);

      origin.remove();
    },
  sidebarAssertionsSupport = {
    expectEscapeReturnsFocusToOrigin,
    expectGroupMarker,
    expectPinnedVersionFooter,
    expectReloadedSidebarPinned,
    expectSidebarPinState,
    expectSidebarPinnedState,
    expectVersionFooterPinnedToBottom,
    pressBAndExpectSidebarClosed,
    pressBAndExpectSidebarCursor,
    pressCursorKeyAndExpectDockOpen,
    pressEnterToPin,
    pressEnterToUnpin,
    pressKeyAndExpectActiveText,
    pressKeyAndExpectPinFocus,
    toggleSidebarPin,
  };

export default sidebarAssertionsSupport;
