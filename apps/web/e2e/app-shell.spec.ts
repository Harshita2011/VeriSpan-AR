import { expect, test } from "@playwright/test";

test.describe("VeriSpan-AR End-to-End & Responsive QA (C06-C37)", () => {
  test("root landing page renders Parisian architectural studio showcase in Light & Dark modes and routes to Studio", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");

    await expect(page.getByRole("heading", { name: /Frame-aware geometry for reliable AR selection\./i, level: 1 })).toBeVisible();
    await expect(page.getByText("5,760", { exact: true })).toBeVisible();
    await expect(page.getByText("0 / 5,760", { exact: true })).toBeVisible();

    // Capture above-the-fold full-bleed hero frame after entrance transition settles
    await page.waitForTimeout(700);
    await page.screenshot({ path: "../../test-results/landing-hero-1440x900.png" });

    // Switch circular hero plate thumbnail and verify active state updates
    const secondThumb = page.getByRole("button", { name: /Preview studio plate 2/i });
    await secondThumb.click();
    await expect(secondThumb).toHaveAttribute("aria-pressed", "true");

    // Verify fixed nav starts over hero and morphs cleanly on scroll + scroll reveals trigger
    await expect(page.locator("header.landing-nav")).toHaveClass(/landing-nav--over-hero/);
    await page.getByRole("button", { name: "° Discover" }).click();
    await page.waitForTimeout(600);
    await expect(page.locator("header.landing-nav")).toHaveClass(/landing-nav--scrolled/);

    // Walk scroll height so all IntersectionObserver & curtain reveals trigger cleanly
    const docHeight = await page.evaluate(() => document.documentElement.scrollHeight);
    for (const frac of [0.35, 0.65, 0.92]) {
      await page.evaluate((y) => window.scrollTo(0, y), Math.round(docHeight * frac));
      await page.waitForTimeout(350);
    }
    const revealedCount = await page.evaluate(
      () => document.querySelectorAll('.arch-reveal[data-revealed="true"]').length
    );
    expect(revealedCount).toBeGreaterThanOrEqual(5);

    // Verify all custom architectural images loaded with non-zero dimensions
    const brokenImages = await page.evaluate(() =>
      Array.from(document.querySelectorAll("img"))
        .filter((img) => !img.complete || img.naturalWidth === 0)
        .map((img) => img.getAttribute("src"))
    );
    expect(brokenImages).toEqual([]);

    const overflowDesktop = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflowDesktop).toBe(false);
    await page.screenshot({ path: "../../test-results/landing-1440x900.png", fullPage: true });

    // Interactive Obsidian Sandbox presets + Adaptive vs Nominal mode
    await page.getByRole("button", { name: "Edge Straddle" }).click();
    await expect(page.getByText("DEFER · AMBIGUOUS CORRIDOR")).toBeVisible();
    await page.getByRole("button", { name: "Nominal Single-Frame" }).click();
    await expect(page.getByText("NOMINAL RISK · BLIND ALPHA")).toBeVisible();
    await page.getByRole("button", { name: "Adaptive Witness" }).click();
    await page.getByRole("button", { name: "Safe Alpha" }).click();
    await expect(page.getByText("ACCEPT · PART ALPHA")).toBeVisible();

    // Scroll back to top for lightbox & palette checks
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(200);
    await page.getByRole("button", { name: "Inspect Full Plate", exact: true }).click();
    await expect(page.getByRole("dialog", { name: /Architectural plate viewer/i })).toBeVisible();
    await page.getByRole("button", { name: "Next →" }).click();
    await page.getByRole("button", { name: "Close (Esc)" }).click();

    await page.getByRole("button", { name: "Open workspace command index" }).click();
    await expect(page.getByRole("dialog", { name: "Quick Studio Navigation Palette" })).toBeVisible();
    await page.getByRole("button", { name: "Esc" }).click();

    // Dark theme showcase screenshot
    await page.getByRole("button", { name: /Toggle color theme/ }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.screenshot({ path: "../../test-results/landing-dark-1440x900.png", fullPage: true });
    await page.getByRole("button", { name: /Toggle color theme/ }).click();

    // Mobile 390x844 zero horizontal overflow on landing page
    await page.setViewportSize({ width: 390, height: 844 });
    const overflowMobile = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflowMobile).toBe(false);
    await page.screenshot({ path: "../../test-results/landing-mobile-390x844.png", fullPage: true });

    // Enter Studio CTA transitions cleanly into workspace
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole("button", { name: /Open Live AR Studio/ }).click();
    await expect(page.getByRole("heading", { name: "AR Studio", level: 1 })).toBeVisible();
    expect(errors).toEqual([]);
  });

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
    await page.getByRole("button", { name: "Commits Only" }).click();
    await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();
    await page.getByRole("button", { name: /All Events/ }).click();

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
