/* oxlint-disable eslint/sort-imports, typescript/consistent-type-imports, unicorn-js/consistent-arrow-return-style -- The app showcase-photo-size scenarios suite mirrors the React scenarios and shares their fixtures and assertions. */
import { expect, vi } from "vitest";
import { render, screen, within } from "./support/solid-testing-library";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../src/types/domain";
import apiModule from "../src/lib/api";
import shellModule from "../src/components/app-shell";
import showcaseAppModule from "./support/showcase-app";
import collectionsModule from "../src/lib/collections";
import fixturesModule from "./support/fixtures";
import preloadShowcaseScreen from "./support/preload-showcase-screen";
import routesModule from "../src/lib/routes";
import runWithSetupModule from "./support/run-with-setup";
import showcasesModule from "../src/lib/showcases";

const {
    getCategories,
    getCollections,
    getHealth,
    getShowcaseTree,
    getShowcases,
  } = apiModule,
  { makeCollection, makeNote, makeShowcase, makeShowcaseNode } = fixturesModule,
  { CollectionsProvider } = collectionsModule,
  { SHOWCASE_ROUTES } = routesModule,
  { ShellContent } = shellModule,
  { renderShowcaseRoute } = showcaseAppModule,
  { ShowcasesProvider } = showcasesModule,
  PHOTO_SIZE_STORAGE_KEY = "noteharbor.showcasePhotoSize",
  mockPhotoSizeBootstrap = function mockPhotoSizeBootstrap(): void {
    vi.mocked(getHealth).mockResolvedValue({ connected: true });
    vi.mocked(getCollections).mockResolvedValue({
      collections: [makeCollection({ id: 1, name: "Default" })],
    });
    vi.mocked(getShowcases).mockResolvedValue({
      showcases: [makeShowcase({ id: 1, name: "Summer" })],
    });
    vi.mocked(getCategories).mockResolvedValue({ categories: [] });
  },
  photoSizeChildNode = function photoSizeChildNode(): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      id: 11,
      note: makeNote({ denomination: "1", id: 100, issue_date: "1917" }),
      note_id: 100,
      parent_node_id: 10,
    });
  },
  mockPhotoSizeTree = function mockPhotoSizeTree(): void {
    vi.mocked(getShowcaseTree).mockResolvedValue({
      nodes: [
        makeShowcaseNode({
          category_id: 1,
          children: [photoSizeChildNode()],
          id: 10,
          name: "Summer",
          node_type: "category",
        }),
      ],
      showcase_id: 1,
    });
  },
  setupTest = async function setupTest(): Promise<void> {
    await preloadShowcaseScreen();
    vi.clearAllMocks();
    localStorage.clear();
    mockPhotoSizeBootstrap();
    mockPhotoSizeTree();
  },
  renderAt = function renderAt(path: string): ReturnType<typeof render> {
    return renderShowcaseRoute(path, (children) => (
      <CollectionsProvider>
        <ShowcasesProvider>
          <ShellContent>{children()}</ShellContent>
        </ShowcasesProvider>
      </CollectionsProvider>
    ));
  },
  photoSizeGroup = function photoSizeGroup(): Pick<typeof screen, "getByRole"> {
    return within(screen.getByRole("group", { name: "Photo size" }));
  },
  gridMinWidth = async function gridMinWidth(): Promise<string> {
    const grid = await screen.findByTestId("showcase-grid");
    return grid.style.getPropertyValue("--showcase-card-min");
  },
  reloadShowcase = function reloadShowcase(
    view: { readonly unmount: () => void },
    path: string,
  ): void {
    view.unmount();
    renderAt(path);
  },
  choosePhotoSize = async function choosePhotoSize(
    user: UserEvent,
    name: string,
  ): Promise<void> {
    await user.click(photoSizeGroup().getByRole("radio", { name }));
  },
  expectReloadedLargeSize = async function expectReloadedLargeSize(
    view: { readonly unmount: () => void },
    path: string,
  ): Promise<void> {
    reloadShowcase(view, path);
    await screen.findByRole("group", { name: "Photo size" });

    expect(
      photoSizeGroup().getByRole("radio", { name: "Large" }),
    ).toBeChecked();
    await expect(gridMinWidth()).resolves.toBe("480px");
  },
  offersThreeSizes = async function offersThreeSizes(): Promise<void> {
    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));

      const group = await screen.findByRole("group", { name: "Photo size" });

      expect(within(group).getByRole("radio", { name: "Small" })).toBeChecked();
      expect(
        within(group).getByRole("radio", { name: "Medium" }),
      ).not.toBeChecked();
      expect(
        within(group).getByRole("radio", { name: "Large" }),
      ).not.toBeChecked();
      await expect(gridMinWidth()).resolves.toBe("200px");
    });
  },
  resizesAndRemembers = async function resizesAndRemembers(): Promise<void> {
    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        view = renderAt(SHOWCASE_ROUTES.showcase(1));

      await screen.findByRole("group", { name: "Photo size" });
      await choosePhotoSize(user, "Large");

      await expect(gridMinWidth()).resolves.toBe("480px");
      expect(localStorage.getItem(PHOTO_SIZE_STORAGE_KEY)).toBe("large");

      // Simulate a reload: remount against the same browser storage.
      await expectReloadedLargeSize(view, SHOWCASE_ROUTES.showcase(1));
    });
  },
  resizesInEditMode = async function resizesInEditMode(): Promise<void> {
    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();

      renderAt(SHOWCASE_ROUTES.showcaseEdit(1));
      await screen.findByRole("group", { name: "Photo size" });
      await choosePhotoSize(user, "Medium");

      await expect(gridMinWidth()).resolves.toBe("320px");
    });
  },
  unknownValueFallsBackToSmall =
    async function unknownValueFallsBackToSmall(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        localStorage.setItem(PHOTO_SIZE_STORAGE_KEY, "gigantic");
        renderAt(SHOWCASE_ROUTES.showcase(1));
        await screen.findByRole("group", { name: "Photo size" });

        expect(
          photoSizeGroup().getByRole("radio", { name: "Small" }),
        ).toBeChecked();
        await expect(gridMinWidth()).resolves.toBe("200px");
      });
    },
  printsSizeLetters = async function printsSizeLetters(): Promise<void> {
    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));

      const group = await screen.findByRole("group", { name: "Photo size" });

      expect(within(group).getByText("S")).toBeInTheDocument();
      expect(within(group).getByText("M")).toBeInTheDocument();
      expect(within(group).getByText("L")).toBeInTheDocument();
    });
  },
  scenarioCases = [
    {
      scenario: offersThreeSizes,
      title: "offers Small, Medium, and Large with Small the default",
    },
    {
      scenario: resizesAndRemembers,
      title: "resizes the grid and is remembered across a reload",
    },
    {
      scenario: resizesInEditMode,
      title: "resizes the grid in edit mode too",
    },
    {
      scenario: unknownValueFallsBackToSmall,
      title: "an unknown remembered value falls back to Small",
    },
    {
      scenario: printsSizeLetters,
      title: "prints each size as the S / M / L letter in the pill",
    },
  ],
  scenarios = { scenarioCases };

export default scenarios;
