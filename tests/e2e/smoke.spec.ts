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
});
