import { describe, expect, test, vi } from "vitest";
import { render, screen } from "@solidjs/testing-library";
import apiModule from "../src/lib/api";
import appModule from "../src/app";
import fixturesModule from "./support/fixtures";

const { App } = appModule,
  { getAllNotes, getCollections, getHealth, getNotes, getShowcases } =
    apiModule,
  { makeCollection } = fixturesModule,
  setupShellMocks = function setupShellMocks(): void {
    vi.mocked(getHealth).mockResolvedValue({ connected: true });
    vi.mocked(getAllNotes).mockResolvedValue({ notes: [] });
    vi.mocked(getNotes).mockResolvedValue({ notes: [] });
    vi.mocked(getCollections).mockResolvedValue({
      collections: [makeCollection({ id: 1, name: "Default" })],
    });
    vi.mocked(getShowcases).mockResolvedValue({ showcases: [] });
  };

vi.mock("../src/lib/api", async () => {
  const { default: apiMock } = await import("./app.routing.api-mock");
  return { default: apiMock };
});

describe("solid editor shell", () => {
  test("renders the shell and lands on the first collection", async () => {
    expect.hasAssertions();

    setupShellMocks();
    render(() => <App />);

    await expect(
      screen.findByRole("navigation", { name: "Sections" }),
    ).resolves.toBeInTheDocument();
    await expect(
      screen.findByRole("heading", { name: "Default" }, { timeout: 5000 }),
    ).resolves.toBeInTheDocument();
    expect(document.querySelector(".page-focus-anchor")).not.toHaveAttribute(
      "aria-hidden",
    );
  });
});
