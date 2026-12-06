import { expect, test } from "@playwright/test";

test.describe("VeriSpan-AR End-to-End & Responsive QA (C06-C37)", () => {
  test("desktop 1440x900: Studio, Lab witness overlay pointer-through + Inspector + resize, Shelving, Replay JSONL", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/studio");

    await expect(page.getByRole("heading", { name: "AR Studio", level: 1 })).toBeVisible();
    await expect(page.getByText("LIVE CAMERA · IDLE", { exact: true })).toBeVisible();
    await expect(page.getByText("Tracking: NO_TRACKING")).toBeVisible();
    await expect(page.getByText("Camera Not Started (Explicit Permission Required)")).toBeVisible();

    // Toggle Marker #7 printable/downloadable SVG sheet
    await page.getByRole("button", { name: "Show Marker #7" }).click();
    await expect(page.getByRole("button", { name: "Download Marker SVG" })).toBeVisible();
    await page.getByRole("button", { name: "Hide Marker #7" }).click();

    // C12 + C36 synthetic marker tracking -> action -> loss -> reacquisition epoch check + telemetry export button
    await page.getByRole("button", { name: "Test Marker #7" }).click();
    await expect(page.getByText("Anchor: TRACKED (Epoch 1)")).toBeVisible();
    await expect(page.getByText("Tracking: TRACKED")).toBeVisible();
    await page.getByRole("button", { name: "Control A · Confirm Target" }).click();
    await expect(page.getByText(/ACCEPT: EXACT_AGREEMENT|ACCEPT: VERIFIED/)).toBeVisible();
    await page.screenshot({ path: "../../test-results/c12-studio-anchored-1440x900.png", fullPage: true });
    await page.getByRole("button", { name: "Simulate Loss" }).click();
    await expect(page.getByText("Anchor: NO_TRACKING (Epoch 1)")).toBeVisible();
    await expect(page.getByText("Export Telemetry JSONL (2)")).toBeEnabled();
    await page.getByRole("button", { name: "Test Marker #7" }).click();
    await expect(page.getByText("Anchor: TRACKED (Epoch 2)")).toBeVisible();

    const overflowDesktop = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflowDesktop).toBe(false);

    // Keyboard navigation between routes -> Research Lab
    const studioBtn = page.getByRole("button", { name: "AR Studio" });
    await studioBtn.focus();
    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("button", { name: "Research Lab" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name: "Research Lab", level: 1 })).toBeVisible();
    await expect(page.getByText("SIMULATED · NO ORACLE LEAKAGE")).toBeVisible();

    // C33 WitnessOverlay visibility & pointer-through click test
    const overlay = page.getByTestId("witness-overlay");
    await expect(overlay).toBeVisible();
    await expect(overlay).toHaveAttribute("data-invalidated", "false");

    const box = await overlay.boundingBox();
    expect(box).not.toBeNull();
    if (box) {
      await page.mouse.click(box.x + box.width * 0.25, box.y + box.height * 0.25);
      await expect(page.getByText(/norm\(0\.25, 0\.25\)/)).toBeVisible();
    }

    // C33 Keyboard Inspector check
    const firstTileOption = page.getByRole("listbox", { name: "Witness tiles" }).getByRole("option").first();
    await expect(firstTileOption).toBeVisible();
    await firstTileOption.focus();
    await page.keyboard.press("ArrowDown");
    await expect(page.getByText("Computed witnesses only — never claims user intent.")).toBeVisible();

    // C17 Timeline step check + side-by-side policy matrix + C31 ConfirmDialog linked fresh confirmation + screenshot
    await page.getByRole("button", { name: "Step Forward" }).click();
    await page.getByRole("button", { name: "Step Forward" }).click();
    await expect(page.getByText("Step 3 / 5 (600 ms)")).toBeVisible();
    await expect(page.getByRole("region", { name: "Side-by-side policy comparison" })).toBeVisible();
    await page.getByRole("button", { name: "Request Fresh Confirmation" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();
    await page.screenshot({ path: "../../test-results/c33-lab-witness-1440x900.png", fullPage: true });

    // C33 Resize invalidation check
    await page.setViewportSize({ width: 1180, height: 900 });
    await expect(overlay).toHaveAttribute("data-invalidated", "true");
    await page.setViewportSize({ width: 1440, height: 900 });

    // C35 Dense Shelving Scene switch inside Lab
    await page.getByLabel("Simulated scene").selectOption("shelving");
    await expect(page.getByLabel("Simulation seed")).toHaveValue("201");
    await page.screenshot({ path: "../../test-results/c35-shelving-1440x900.png", fullPage: true });

    // C34 Replay Studio JSONL sample import & timeline check
    await page.getByRole("button", { name: "Replay Studio" }).click();
    await expect(page.getByRole("heading", { name: "Replay Studio", level: 1 })).toBeVisible();
    await page.getByRole("button", { name: "Load Sample A-B-A Trace" }).click();
    await expect(page.getByText("Excluded (immutable snapshot refs only)")).toBeVisible();
    await expect(page.getByText("DEFER: CANDIDATE_CONFLICT")).toBeVisible();

    // Benchmarks remains strictly empty when no artifacts loaded, then loads verified manifests on demand
    await page.getByRole("button", { name: "Benchmarks" }).click();
    await expect(page.getByText("No Measured Benchmark Artifacts Loaded")).toBeVisible();
    await page.getByRole("button", { name: "Load Verified Held-Out Summary (C54/N07)" }).click();
    await expect(page.getByText("Frozen Held-Out Benchmark Summary (C54 / N07)")).toBeVisible();
    await expect(page.getByRole("img", { name: /Grouped bar chart comparing Latest Wrong Accepts/ })).toBeVisible();
    await expect(page.getByText("81 / 5760 (1.41%)")).toBeVisible();
    await page.screenshot({ path: "../../test-results/benchmarks-heldout-1440x900.png", fullPage: true });
    await page.getByRole("button", { name: "Load Gate 5 Repair Sweep (C45)" }).click();
    await expect(page.getByRole("img", { name: /Bar chart comparing Repair ms/ })).toBeVisible();
    await expect(page.getByRole("cell", { name: "small_local_patch" })).toBeVisible();

    // Verify Dark Theme rendering on Lab desktop
    await page.getByRole("button", { name: "Research Lab" }).click();
    await page.getByRole("button", { name: /Toggle color theme/ }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.screenshot({ path: "../../test-results/dark-lab-1440x900.png", fullPage: true });
    await page.getByRole("button", { name: /Toggle color theme/ }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    // About & Scope architectural pillar & schematic verification
    await page.getByRole("button", { name: "About & Scope" }).click();
    await expect(page.getByRole("heading", { name: "VeriSpan-AR Architectural Specification" })).toBeVisible();
    await expect(page.getByRole("img", { name: /One-way dependency architecture diagram/ })).toBeVisible();
    await page.screenshot({ path: "../../test-results/about-architecture-1440x900.png", fullPage: true });

    await page.screenshot({ path: "../../test-results/c06-desktop-1440x900.png", fullPage: true });
    expect(errors).toEqual([]);
  });

  test("mobile 390x844 and 200% zoom equivalent (720x450): zero overflow & drawer navigation", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    // C37 200% zoom equivalent viewport check (1440 / 2 = 720)
    await page.setViewportSize({ width: 720, height: 450 });
    await page.goto("/lab");
    await expect(page.getByRole("heading", { name: "Research Lab", level: 1 })).toBeVisible();
    const overflowZoom = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflowZoom).toBe(false);
    await page.screenshot({ path: "../../test-results/c37-zoom200-720x450.png", fullPage: true });

    // Narrow mobile 390x844 check
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/studio");
    await expect(page.getByRole("heading", { name: "AR Studio", level: 1 })).toBeVisible();

    const overflowMobile = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflowMobile).toBe(false);

    // Open mobile navigation drawer and switch to Settings -> Dark Theme
    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByRole("button", { name: "Settings" }).click();
    await expect(page.getByRole("heading", { name: "Settings & System Diagnostics" })).toBeVisible();
    await page.getByRole("button", { name: "Switch to Dark Theme" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    await page.screenshot({ path: "../../test-results/c06-mobile-390x844.png", fullPage: true });
    expect(errors).toEqual([]);
  });
});
