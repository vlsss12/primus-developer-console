import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const p = await browser.newPage();
  const times = [];
  const match = (r) => r.url().endsWith("/api/network?key=6000");
  p.on("request", (r) => {
    if (match(r)) times.push(Date.now());
  });
  const sample = async () => {
    const r = await p.waitForResponse(match, { timeout: 35000 });
    assert.equal(r.status(), 200);
    assert.match(r.headers()["cache-control"], /no-store/);
    const s = await r.json();
    await p
      .getByText("Block " + s.to.toLocaleString("en-US"), { exact: false })
      .first()
      .waitFor();
    console.log(s.to, s.at, s.observed);
    return s;
  };
  const first = sample();
  await p.goto(process.argv[2] || "http://localhost:4178");
  const a = await first;
  assert.equal(await p.getByLabel("Chart period").inputValue(), "current");
  await p.setViewportSize({ width: 390, height: 844 });
  const b = await sample();
  const gap = times[1] - times[0];
  console.log("Request interval (ms)", gap);
  assert.ok(gap >= 19500 && gap < 22000);
  assert.ok(b.observed > a.observed && b.to > a.to);
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
} finally {
  await browser.close();
}
