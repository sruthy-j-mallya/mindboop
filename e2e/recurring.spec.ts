import { expect, test } from "@playwright/test";
import { addDays, format } from "date-fns";

import { signupTokenFor } from "./helpers";

test("repeat a task daily, skip an occurrence on the Calendar, and complete it on to the next day", async ({
  page,
}) => {
  const email = `e2e-${crypto.randomUUID()}@example.com`;
  await page.goto(`/signup/${signupTokenFor(email)}`);
  await page.getByLabel("Password", { exact: true }).fill("password123");
  await page.getByLabel("Confirm password").fill("password123");
  await page.getByRole("button", { name: "Sign up" }).click();
  await expect(page.getByRole("heading", { name: "What do you want to get done?" })).toBeVisible();

  await page.getByRole("link", { name: "Tasks", exact: true }).click();
  const input = page.getByRole("textbox", { name: "New task" });
  await input.fill("Water the plants");
  await input.press("Enter");
  await page.getByRole("textbox", { name: "Water the plants" }).click();

  await page.getByRole("button", { name: "Due date", exact: true }).click();
  await page.getByRole("button", { name: format(addDays(new Date(), 1), "EEEE, MMMM do, yyyy") }).click();
  await page.getByRole("button", { name: "Repeat", exact: true }).click();
  await page.getByRole("menuitem", { name: "Daily" }).click();
  await expect(page.getByRole("button", { name: "Endlessly" })).toBeVisible();
  await page.getByRole("button", { name: "OK" }).click();

  const rowDate = page.getByRole("button", { name: /^Due date of Water the plants:/ });
  await expect(rowDate).toContainText("Tomorrow");
  await expect(rowDate.getByRole("img", { name: "Every day" })).toBeVisible();

  // Each day from tomorrow shows on the Calendar; a later one can be skipped.
  await page.getByRole("link", { name: "Calendar" }).click();
  await page.getByRole("combobox", { name: "Calendar view" }).click();
  await page.getByRole("option", { name: "Month", exact: true }).click();
  const occurrences = page.locator(".calendar-event-task", { hasText: "Water the plants" });
  await expect.poll(() => occurrences.count()).toBeGreaterThan(2);
  const count = await occurrences.count();

  await occurrences.nth(1).click();
  const editTask = page.getByRole("dialog", { name: "Edit task" });
  await editTask.getByRole("button", { name: "More actions" }).click();
  await page.getByRole("menuitem", { name: "Skip this occurrence" }).click();
  await expect(editTask).toBeHidden();
  await expect(occurrences).toHaveCount(count - 1);

  // Completing moves the task on to its next day instead of finishing it.
  await page.getByRole("link", { name: "Tasks", exact: true }).click();
  await page.getByRole("checkbox", { name: "Complete Water the plants" }).click();
  await expect(page.getByText(/Completed “Water the plants” · next:/)).toBeVisible();
  await expect(rowDate).toBeVisible();
  await expect(rowDate).not.toContainText("Tomorrow");
});
