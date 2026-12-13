import { test, expect } from "@playwright/test";

test.describe("HytteHub Public & Auth Protection Smoke Tests", () => {
  test("landing page renders hero and navigation", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: "HytteHub" })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /calm workspace for every cabin trip/i })
    ).toBeVisible();
  });

  test("unauthenticated access to protected trip/dashboard redirects to login", async ({
    page,
  }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);

    await page.goto("/trips/507f1f77bcf86cd799439011");
    await expect(page).toHaveURL(/\/login/);
  });

  test("auth pages render cleanly on mobile viewport", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/login");
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();

    await page.goto("/register");
    await expect(page.getByLabel("Display name")).toBeVisible();

    await page.goto("/forgot-password");
    await expect(
      page.getByRole("heading", { name: /reset password/i })
    ).toBeVisible();
  });

  test("PWA manifest, service worker, and offline page are served", async ({
    request,
  }) => {
    const manifestRes = await request.get("/manifest.webmanifest");
    expect(manifestRes.status()).toBe(200);
    const manifest = await manifestRes.json();
    expect(manifest.short_name).toBe("HytteHub");
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/dashboard");
    expect(Array.isArray(manifest.icons)).toBe(true);
    expect(manifest.icons.length).toBeGreaterThanOrEqual(2);

    const swRes = await request.get("/sw.js");
    expect(swRes.status()).toBe(200);
    expect(swRes.headers()["content-type"]).toContain("application/javascript");
    expect(swRes.headers()["cache-control"]).toContain("no-cache");

    const offlineRes = await request.get("/offline.html");
    expect(offlineRes.status()).toBe(200);
    expect(await offlineRes.text()).toContain("HytteHub");
  });
});
