/* oxlint-disable eslint/max-lines-per-function, vitest/padding-around-all -- The app showcase-catalog layout support suite mirrors the React scenarios and shares their fixtures and assertions. */
import { screen, waitFor, within } from "./support/solid-testing-library";
import type { UserEvent } from "@testing-library/user-event";
import catalogSupportModule from "./app.showcase-catalog.support";
import { expect } from "vitest";
import routesModule from "../src/lib/routes";

interface RenderView {
  readonly container: LockedHTMLElement;
  readonly unmount: () => void;
}

const { SHOWCASE_ROUTES } = routesModule,
  { grid, layoutGroup, renderAt } = catalogSupportModule,
  choosePhotoSizeAndExpect = async function choosePhotoSizeAndExpect(
    user: UserEvent,
    {
      label,
      minWidth,
      size,
    }: {
      readonly label: string;
      readonly minWidth: string;
      readonly size: string;
    },
  ): Promise<void> {
    await user.click(screen.getByRole("radio", { name: label }));

    expect(grid()).toHaveAttribute("data-photo-size", size);
    expect(grid().style.getPropertyValue("--showcase-card-min")).toBe(minWidth);
  },
  chooseLayoutAndExpect = async function chooseLayoutAndExpect(
    user: UserEvent,
    { layout, name }: { readonly layout: string; readonly name: string },
  ): Promise<void> {
    await user.click(within(layoutGroup()).getByRole("radio", { name }));

    expect(grid()).toHaveAttribute("data-catalog-layout", layout);
  },
  expectSmallRailView = function expectSmallRailView(view: RenderView): void {
    // The rail sizes its cards by column count; the photo size still feeds
    // The labels grid and the grid's data attribute.
    expect(grid()).toHaveAttribute("data-photo-size", "small");
    expect(grid().style.getPropertyValue("--showcase-card-min")).toBe("200px");
    expect(
      view.container.querySelector(
        ":scope .showcase-catalog-cell .showcase-card--rail",
      ),
    ).not.toBeNull();
    expect(localStorage.getItem("noteharbor.showcaseCatalogLayout")).toBe(
      "rail",
    );
  },
  chooseRailLayoutAndExpectSmall =
    async function chooseRailLayoutAndExpectSmall(
      user: UserEvent,
      view: RenderView,
    ): Promise<void> {
      await chooseLayoutAndExpect(user, {
        layout: "rail",
        name: "Auction rail",
      });

      expectSmallRailView(view);
    },
  expectReloadedLayoutLabels = async function expectReloadedLayoutLabels(
    view: RenderView,
  ): Promise<void> {
    // Simulate a reload: remount against the same browser storage.
    view.unmount();

    const reloaded = renderAt(SHOWCASE_ROUTES.showcase(1));

    await screen.findByRole("group", { name: "Card layout" });

    expect(
      within(layoutGroup()).getByRole("radio", { name: "Library label" }),
    ).toBeChecked();
    await waitFor(() => {
      expect(
        reloaded.container.querySelector(
          ":scope .showcase-catalog-cell .showcase-card--labels",
        ),
      ).not.toBeNull();
    });
  },
  expectGroupingRailLayout = async function expectGroupingRailLayout(
    user: UserEvent,
    grouping: LockedHTMLElement,
  ): Promise<void> {
    expect(grouping).not.toHaveClass("showcase-card--grouping-rail");

    await user.click(
      within(layoutGroup()).getByRole("radio", { name: "Auction rail" }),
    );

    expect(grouping).toHaveClass("showcase-card--grouping-rail");
    expect(
      grouping.querySelector(".showcase-grouping-rail-body"),
    ).not.toBeNull();
    expect(
      grouping.querySelector(".showcase-grouping-rail-count"),
    ).toHaveTextContent("2");
    expect(grouping.querySelector(".showcase-grouping-head")).toBeNull();
  },
  layoutSupport = {
    chooseLayoutAndExpect,
    choosePhotoSizeAndExpect,
    chooseRailLayoutAndExpectSmall,
    expectGroupingRailLayout,
    expectReloadedLayoutLabels,
  };

export default layoutSupport;
