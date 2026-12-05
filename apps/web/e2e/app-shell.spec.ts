import { expect, test } from "@playwright/test";

test.describe("C06 AppShell & Responsive QA", () => {
  test("renders desktop 1440x900 with zero overflow, keyboard route navigation, and no auto camera", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/studio");

    await expect(page.getByRole("heading", { name: "AR Studio", level: 1 })).toBeVisible();
    await expect(page.getByText("LIVE CAMERA · IDLE", { exact: true })).toBeVisible();
    await expect(page.getByText("Tracking: NO_TRACKING")).toBeVisible();
    await expect(page.getByText("Camera Not Started (Explicit Permission Required)")).toBeVisible();

    // No horizontal overflow at 1440x900
    const overflowDesktop = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflowDesktop).toBe(false);

    // Keyboard navigation between routes (AR Studio -> Research Lab -> Replay Studio)
    const studioBtn = page.getByRole("button", { name: "AR Studio" });
    await studioBtn.focus();
    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("button", { name: "Research Lab" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name: "Research Lab", level: 1 })).toBeVisible();
    await expect(page.getByText("SIMULATED", { exact: true }).first()).toBeVisible();

    await page.getByRole("button", { name: "Research Lab" }).focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name: "Replay Studio", level: 1 })).toBeVisible();

    // Verify procedural assembly canvas renders on Research Lab without uncaught errors
    await page.getByRole("button", { name: "Research Lab" }).click();
    await expect(page.getByText("[SIM] Seed: 42")).toBeVisible();
    await page.screenshot({ path: "../../test-results/c07-lab-assembly-1440x900.png", fullPage: true });

    // Navigate to Benchmarks and ensure no fake charts or numbers are shown
    await page.getByRole("button", { name: "Benchmarks" }).click();
    await expect(page.getByText("No Measured Benchmark Artifacts Loaded")).toBeVisible();

    await page.screenshot({ path: "../../test-results/c06-desktop-1440x900.png", fullPage: true });
    expect(errors).toEqual([]);
  });

  test("renders mobile 390x844 with zero horizontal overflow and accessible drawers", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/studio");

    await expect(page.getByRole("heading", { name: "AR Studio", level: 1 })).toBeVisible();

    const overflowMobile = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflowMobile).toBe(false);

    // Open mobile navigation drawer and switch to Settings
    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByRole("button", { name: "Settings" }).click();
    await expect(page.getByRole("heading", { name: "Settings & System Diagnostics" })).toBeVisible();

    // Toggle theme Light -> Dark
    await page.getByRole("button", { name: "Switch to Dark Theme" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    await page.screenshot({ path: "../../test-results/c06-mobile-390x844.png", fullPage: true });
    expect(errors).toEqual([]);
  });
});
