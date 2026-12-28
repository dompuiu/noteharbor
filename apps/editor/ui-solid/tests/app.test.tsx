import { describe, expect, test, vi } from "vitest";
import { render, screen } from "@solidjs/testing-library";
import apiModule from "../src/lib/api";
import appModule from "../src/app";
import fixturesModule from "./support/fixtures";

const { App } = appModule,
  { getCollections, getHealth, getShowcases } = apiModule,
  { makeCollection } = fixturesModule;

vi.mock("../src/lib/api", async () => {
  const { default: apiMock } = await import("./app.routing.api-mock");
  return { default: apiMock };
});

describe("solid editor shell", () => {
  test("renders the shell and lands on the first collection", async () => {
    expect.hasAssertions();

    vi.mocked(getHealth).mockResolvedValue({ connected: true });
    vi.mocked(getCollections).mockResolvedValue({
      collections: [makeCollection({ id: 1, name: "Default" })],
    });
    vi.mocked(getShowcases).mockResolvedValue({ showcases: [] });

    render(() => <App />);

    await expect(
      screen.findByRole("navigation", { name: "Sections" }),
    ).resolves.toBeInTheDocument();
    await expect(
      screen.findByText("Collection view screen"),
    ).resolves.toBeInTheDocument();
  });
});
