import { defineConfig } from "@playwright/test";

// Ensure local preview server probes bypass any host HTTP_PROXY.
const localBypass = "127.0.0.1,localhost";
process.env["NO_PROXY"] = process.env["NO_PROXY"]
  ? `${process.env["NO_PROXY"]},${localBypass}`
  : localBypass;
process.env["no_proxy"] = process.env["NO_PROXY"];

export default defineConfig({
  testDir: "./e2e",
  outputDir: "../../test-results/playwright",
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:4179",
    headless: true,
    launchOptions: {
      args: ["--proxy-bypass-list=<-loopback>"]
    }
  },
  webServer: {
    command: "npm run preview -- --host 127.0.0.1 --port 4179",
    url: "http://127.0.0.1:4179",
    reuseExistingServer: false,
    timeout: 60000
  }
});
