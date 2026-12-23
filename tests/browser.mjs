import { chromium } from "playwright";
import assert from "node:assert/strict";
const url = process.argv[2] || "http://localhost:4178";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  for (const width of [1440, 390]) {
    const p = await browser.newPage({
      viewport: { width, height: width === 390 ? 844 : 1024 },
      reducedMotion: "reduce",
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(40000);
    const visit = async (path) => {
      await p.goto(url + path);
      await p.waitForSelector("h1");
      console.log(width, path);
    };
    const check = async () => {
      assert.equal(
        await p.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
      );
      assert.deepEqual(errors, []);
    };
    await visit("/sdk");
    await p.getByText("SDK fixture", { exact: true }).click();
    await p.getByText("Check signature").click();
    await p.waitForTimeout(1800);
    console.log(await p.locator("[role=status]").innerText());
    await p
      .getByText("Signature mismatch", { exact: true })
      .waitFor({ timeout: 8000 });
    await p.locator("textarea").fill("{}");
    await p.getByText("Check signature").click();
    await p
      .getByText("Malformed or unsupported input", { exact: true })
      .waitFor();
    await check();
    await visit("/");
    await p.locator(".plot").waitFor();
    await check();
    await p.screenshot({
      path: "docs/" + (width === 390 ? "mobile" : "desktop") + ".png",
      fullPage: true,
    });
    const download = async (name) => {
      const event = p.waitForEvent("download");
      await p.getByText("Export " + name, { exact: true }).click();
      const file = await event;
      const obj = JSON.parse(
        (await import("node:fs")).readFileSync(await file.path(), "utf8"),
      );
      assert.equal(obj.chainId, 8453);
      assert.ok(obj.evidence);
    };
    await download("snapshot");
    await p.getByLabel("Chart period").selectOption("current");
    await p.getByLabel("Refresh").click();
    await p.locator(".plot").waitFor();
    for (const path of ["/nodes", "/reports"]) {
      await visit(path);
      await p.getByLabel("Block window").selectOption("incident");
      await p.locator("tbody tr").first().waitFor();
      if (path === "/nodes") {
        await p.locator("input").fill("zzz");
        await p.getByText("No matching addresses.").waitFor();
      } else await download("events");
      await check();
    }
    await visit("/diagnostics");
    await p.getByLabel("Symptom").selectOption({ index: 1 });
    await p.locator("input").fill("bad");
    await p.getByText("Inspect receipt").click();
    await p.getByText(/Expected 0x/).waitFor();
    await p
      .locator("input")
      .fill(
        "0xaf261b0f3f31bc4f11359e43669491799083c2b73324eb3c8b27c114f04c8077",
      );
    await p.getByText("Inspect receipt").click();
    await p.getByText("Transaction succeeded").waitFor();
    await p
      .getByText(/1 matching Task events|[2-9]\d* matching Task events/)
      .waitFor();
    await download("diagnostic");
    await check();
    await visit("/docs");
    await check();
    await p.route("**/api/network*", (r) =>
      r.fulfill({ status: 503, json: {} }),
    );
    await visit("/");
    await p.getByText(/RPC unavailable/).waitFor();
    await check();
    await p.close();
  }
} finally {
  await browser.close();
}
