import { expect, type Locator, type Page, test } from "@playwright/test";

import { addSteps, signupTokenFor } from "./helpers";

const signUp = async (page: Page) => {
  const email = `e2e-${crypto.randomUUID()}@example.com`;
  const password = "password123";

  await page.goto(`/signup/${signupTokenFor(email)}`);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password").fill(password);
  await page.getByRole("button", { name: "Sign up" }).click();
  await expect(page.getByRole("heading", { name: "What do you want to get done?" })).toBeVisible();
};

// The titles of the listed tasks, in order. Each row's title is an editable field.
const expectTasks = async (page: Page, titles: string[]) => {
  const tasks = page.getByRole("list", { name: "Tasks" }).getByRole("textbox");
  await expect(tasks).toHaveCount(titles.length);
  for (const [index, title] of titles.entries()) await expect(tasks.nth(index)).toHaveValue(title);
};

// Waits for each task to be listed before adding the next, so the saves can't race.
const addTasks = async (page: Page, titles: string[]) => {
  const input = page.getByRole("textbox", { name: "New task" });
  for (const title of titles) {
    await input.fill(title);
    await input.press("Enter");
    await expect(page.getByRole("textbox", { name: title })).toBeVisible();
  }
};

test("add tasks to the Inbox, open one, and complete it", async ({ page }) => {
  await signUp(page);

  await page.getByRole("link", { name: "Tasks", exact: true }).click();
  await expect(page).toHaveURL("/inbox");
  await expect(page.getByText("Your Inbox is empty")).toBeVisible();

  // Each save lands before the next is typed, so "newest" is the order they were added in.
  await addTasks(page, ["Water the plants", "Renew passport"]);

  // Newest first, as neither has a date.
  await expectTasks(page, ["Renew passport", "Water the plants"]);

  await page.getByRole("textbox", { name: "Renew passport" }).click();
  await expect(page.getByRole("heading", { name: "Renew passport" })).toBeVisible();
  await page.getByRole("button", { name: "More actions" }).click();
  await addSteps(page, ["Book an appointment"]);
  await expect(page.getByRole("list", { name: "Steps" })).toHaveText("Book an appointment");

  await page.reload();
  await expect(page.getByRole("heading", { name: "Renew passport" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Steps" })).toHaveText("Book an appointment");

  await page.getByRole("checkbox", { name: "Complete Renew passport" }).click();
  await expect(page).toHaveURL("/inbox");
  await expectTasks(page, ["Water the plants"]);

  await page.getByRole("textbox", { name: "Water the plants" }).click();
  await page.getByRole("checkbox", { name: "Mark as complete" }).click();
  await expect(page).toHaveURL("/inbox");
  await expect(page.getByText("Your Inbox is empty")).toBeVisible();
});

test("delete a task from its pane", async ({ page }) => {
  await signUp(page);

  await page.goto("/inbox");
  await addTasks(page, ["Cancel the gym", "Sort the mail"]);

  await page.getByRole("textbox", { name: "Cancel the gym" }).click();
  await page.getByRole("button", { name: "More actions" }).click();
  await page.getByRole("menuitem", { name: "Delete task" }).click();
  const dialog = page.getByRole("dialog", { name: "Delete this task?" });
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("heading", { name: "Cancel the gym" })).toBeVisible();

  await page.getByRole("button", { name: "More actions" }).click();
  await page.getByRole("menuitem", { name: "Delete task" }).click();
  await dialog.getByRole("button", { name: "Delete task" }).click();
  await expect(page).toHaveURL("/inbox");
  await expectTasks(page, ["Sort the mail"]);

  await page.reload();
  await expectTasks(page, ["Sort the mail"]);
});

test("delete a task from its row and undo it", async ({ page }) => {
  await signUp(page);

  await page.goto("/inbox");
  await addTasks(page, ["Cancel the gym", "Sort the mail"]);

  await expectTasks(page, ["Sort the mail", "Cancel the gym"]);

  await page.getByRole("textbox", { name: "Cancel the gym" }).hover();
  await page.getByRole("button", { name: "Delete Cancel the gym" }).click();
  await expectTasks(page, ["Sort the mail"]);
  await expect(page.getByText("Deleted “Cancel the gym”")).toBeVisible();

  await page.getByRole("button", { name: "Undo" }).click();
  await expectTasks(page, ["Sort the mail", "Cancel the gym"]);

  await page.reload();
  await expectTasks(page, ["Sort the mail", "Cancel the gym"]);
});

test("rename a task in its row", async ({ page }) => {
  await signUp(page);

  await page.goto("/inbox");
  await addTasks(page, ["Cancel the gym"]);

  // Going into the title opens the task beside the list.
  const title = page.getByRole("textbox", { name: "Cancel the gym" });
  await title.click();
  await expect(page.getByRole("heading", { name: "Cancel the gym" })).toBeVisible();

  await title.fill("Cancel the gym membership");
  await title.press("Enter");
  await expect(page.getByRole("heading", { name: "Cancel the gym membership" })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("textbox", { name: "Cancel the gym membership" })).toHaveValue(
    "Cancel the gym membership",
  );
});

test("rename a task from its pane", async ({ page }) => {
  await signUp(page);

  await page.goto("/inbox");
  await addTasks(page, ["Cancel the gym"]);
  await page.getByRole("textbox", { name: "Cancel the gym" }).click();

  const title = page.getByRole("textbox", { name: "Task title" });
  await title.fill("Cancel the gym membership");
  await title.press("Enter");
  await expect(page.getByRole("heading", { name: "Cancel the gym membership" })).toBeVisible();
  await expectTasks(page, ["Cancel the gym membership"]);

  await page.reload();
  await expect(page.getByRole("textbox", { name: "Task title" })).toHaveValue("Cancel the gym membership");
});

test("reopen a completed task and restore a deleted one from their pages", async ({ page }) => {
  await signUp(page);
  await page.goto("/inbox");
  await addTasks(page, ["Cancel the gym", "Sort the mail"]);
  const nav = page.getByRole("navigation", { name: "Areas of life" });

  await page.getByRole("checkbox", { name: "Complete Cancel the gym" }).click();
  await expectTasks(page, ["Sort the mail"]);
  await page.getByRole("textbox", { name: "Sort the mail" }).hover();
  await page.getByRole("button", { name: "Delete Sort the mail" }).click();
  await expect(page.getByText("Your Inbox is empty")).toBeVisible();

  await nav.getByRole("link", { name: "Completed" }).click();
  await page.getByRole("button", { name: "Reopen Cancel the gym" }).click();
  await expect(page.getByText("Nothing completed yet")).toBeVisible();

  await nav.getByRole("link", { name: "Trash" }).click();
  await page.getByRole("button", { name: "Restore Sort the mail" }).click();
  await expect(page.getByText("Restored “Sort the mail” to your Inbox")).toBeVisible();
  await expect(page.getByText("Trash is empty")).toBeVisible();

  await nav.getByRole("link", { name: "Inbox" }).click();
  await expectTasks(page, ["Sort the mail", "Cancel the gym"]);
});

test("open a link in a task's title in a new tab, and still edit the title", async ({ page, context }) => {
  await signUp(page);
  await page.goto("/inbox");

  const title = "Read https://example.com/";
  await addTasks(page, [title]);

  const list = page.getByRole("list", { name: "Tasks" });
  const link = list.getByRole("link", { name: "https://example.com/" });
  await expect(link).toHaveAttribute("target", "_blank");

  // Stub the address so the test doesn't reach the internet.
  await context.route("https://example.com/**", (route) => route.fulfill({ body: "Example" }));
  const [popup] = await Promise.all([context.waitForEvent("page"), link.click()]);
  await expect(popup).toHaveURL("https://example.com/");
  await popup.close();

  // Clicking the words rather than the link edits the title.
  await list.getByText("Read").click();
  const input = list.getByRole("textbox", { name: title });
  await expect(input).toBeFocused();
  await input.press("End");
  await input.pressSequentially(" again");
  await input.press("Enter");
  await expect(list.getByRole("textbox", { name: `${title} again` })).toBeVisible();
});

// Opens the open task's "New subtask" row from its menu and adds one.
const addSubtask = async (page: Page, title: string) => {
  await page.getByRole("button", { name: "More actions" }).click();
  await page.getByRole("menuitem", { name: "Add subtask" }).click();
  await page.getByRole("menuitem", { name: "New subtask" }).click();
  await page.getByRole("textbox", { name: "New subtask" }).fill(title);
  await page.getByRole("textbox", { name: "New subtask" }).press("Enter");
  await page.getByRole("textbox", { name: "New subtask" }).press("Escape");
};

test("nest tasks as subtasks, several levels deep, and follow the trail back up", async ({ page }) => {
  await signUp(page);
  await page.getByRole("link", { name: "Tasks", exact: true }).click();
  await addTasks(page, ["Plan the trip"]);

  // Nothing about subtasks shows until there's one, added from the menu.
  await page.getByRole("textbox", { name: "Plan the trip" }).click();
  await expect(page.getByRole("heading", { name: "Plan the trip" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Subtasks" })).toBeHidden();
  await addSubtask(page, "Book the train");
  const subtaskLink = page.getByRole("link", { name: "Book the train", exact: true });
  await expect(subtaskLink).toBeVisible();
  await expect(
    page
      .getByRole("list", { name: "Subtasks of Plan the trip" })
      .getByRole("textbox", { name: "Book the train" }),
  ).toBeVisible();

  // One more level down, from the subtask's own pane.
  await subtaskLink.click();
  await expect(page.getByRole("heading", { name: "Book the train" })).toBeVisible();
  await addSubtask(page, "Compare fares");
  await expect(
    page
      .getByRole("list", { name: "Subtasks of Book the train" })
      .getByRole("textbox", { name: "Compare fares" }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Compare fares", exact: true }).click();
  const trail = page.getByRole("navigation", { name: "Parent tasks" });
  await expect(trail).toContainText("Plan the trip");
  await expect(trail).toContainText("Book the train");

  // The trail leads back to the top of the tree, whose pane opens only the first level.
  await trail.getByRole("link", { name: "Plan the trip" }).click();
  await expect(page.getByRole("heading", { name: "Plan the trip" })).toBeVisible();
  const paneTree = page.getByRole("region", { name: "Subtasks" });
  await expect(paneTree.getByRole("link", { name: "Book the train" })).toBeVisible();
  await expect(paneTree.getByRole("link", { name: "Compare fares" })).toBeHidden();
  await paneTree.getByRole("button", { name: "Show subtasks of Book the train" }).click();
  await expect(paneTree.getByRole("link", { name: "Compare fares" })).toBeVisible();

  // Closing a task hides its subtasks in the list.
  await page.getByRole("button", { name: "Hide subtasks of Plan the trip" }).click();
  await expect(page.getByRole("textbox", { name: "Book the train" })).toBeHidden();
});

test("move an existing task under another, then undo it", async ({ page }) => {
  await signUp(page);
  await page.getByRole("link", { name: "Tasks", exact: true }).click();
  await addTasks(page, ["Plan the trip", "Book the train"]);

  await page.getByRole("textbox", { name: "Book the train" }).click();
  await expect(page.getByRole("heading", { name: "Book the train" })).toBeVisible();
  await page.getByRole("button", { name: "More actions" }).click();
  await page.getByRole("menuitem", { name: "Move under a task…" }).click();
  const dialog = page.getByRole("dialog", { name: "Move “Book the train” under…" });
  await dialog.getByRole("combobox", { name: "Search tasks" }).fill("trip");
  await dialog.getByRole("option", { name: /Plan the trip/ }).click();

  await expect(page.getByRole("navigation", { name: "Parent tasks" })).toContainText("Plan the trip");
  await expect(
    page
      .getByRole("list", { name: "Subtasks of Plan the trip" })
      .getByRole("textbox", { name: "Book the train" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("navigation", { name: "Parent tasks" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Hide subtasks of Plan the trip" })).toBeHidden();
});

// The row around a task's title in the list, which takes dropped tasks.
const taskRow = (page: Page, title: string) =>
  page
    .getByRole("textbox", { name: title, exact: true })
    .locator("xpath=ancestor::div[contains(concat(' ', @class, ' '), ' group ')][1]");

// Drags a task by its handle onto a row with the mouse, in small steps, as dnd-kit only starts a drag once the pointer
// has moved a little: into the row's middle, or onto its top edge to go beside it.
const dragTask = async (page: Page, title: string, onto: Locator, place: "inside" | "beside") => {
  await page.getByRole("textbox", { name: title, exact: true }).hover();
  await page.getByRole("button", { name: `Move ${title}` }).hover();
  await page.mouse.down();
  const box = await onto.boundingBox();
  if (!box) throw new Error("No row to drop on");
  const y = place === "inside" ? box.y + box.height / 2 : box.y + 3;
  await page.mouse.move(box.x + box.width / 2, y, { steps: 12 });
  await page.mouse.up();
};

test("nest tasks and move them between levels by dragging", async ({ page }) => {
  await signUp(page);
  await page.getByRole("link", { name: "Tasks", exact: true }).click();
  await addTasks(page, ["Plan the trip", "Book the train", "Pack the bag"]);

  // Into a row: a subtask of it, and of a subtask, a level further down.
  await dragTask(page, "Book the train", taskRow(page, "Plan the trip"), "inside");
  await expect(page.getByText("Moved “Book the train” under “Plan the trip”")).toBeVisible();
  await expect(
    page
      .getByRole("list", { name: "Subtasks of Plan the trip" })
      .getByRole("textbox", { name: "Book the train" }),
  ).toBeVisible();

  await dragTask(page, "Pack the bag", taskRow(page, "Book the train"), "inside");
  await expect(
    page
      .getByRole("list", { name: "Subtasks of Book the train" })
      .getByRole("textbox", { name: "Pack the bag" }),
  ).toBeVisible();

  // Beside a row: up a level, next to it, then back to the top beside a top-level row.
  await dragTask(page, "Pack the bag", taskRow(page, "Book the train"), "beside");
  await expect(page.getByText("Moved “Pack the bag” under “Plan the trip”")).toBeVisible();
  await expect(page.getByRole("list", { name: "Subtasks of Book the train" })).toBeHidden();

  await dragTask(page, "Pack the bag", taskRow(page, "Plan the trip"), "beside");
  await expect(page.getByText("Moved “Pack the bag” to the top")).toBeVisible();
  await expect(
    page
      .getByRole("list", { name: "Subtasks of Plan the trip" })
      .getByRole("textbox", { name: "Pack the bag" }),
  ).toBeHidden();

  // A task can't go under one of its own subtasks.
  await dragTask(page, "Plan the trip", taskRow(page, "Book the train"), "inside");
  await expect(page.getByRole("textbox", { name: "Plan the trip" })).toBeVisible();
  await expect(page.getByText(/Moved “Plan the trip”/)).toBeHidden();
});

test("put subtasks in order by dragging, in the pane and in the list", async ({ page }) => {
  await signUp(page);
  await page.getByRole("link", { name: "Tasks", exact: true }).click();
  await addTasks(page, ["Plan the trip"]);
  await page.getByRole("textbox", { name: "Plan the trip" }).click();
  await expect(page.getByRole("heading", { name: "Plan the trip" })).toBeVisible();

  // Added in turn, they're listed in that order.
  await page.getByRole("button", { name: "More actions" }).click();
  await page.getByRole("menuitem", { name: "Add subtask" }).click();
  await page.getByRole("menuitem", { name: "New subtask" }).click();
  const input = page.getByRole("textbox", { name: "New subtask" });
  const paneTree = page.getByRole("region", { name: "Subtasks" });
  for (const title of ["Book the train", "Pack the bag", "Water the plants"]) {
    await input.fill(title);
    await input.press("Enter");
    await expect(paneTree.getByRole("link", { name: title })).toBeVisible();
  }
  await input.press("Escape");
  const paneOrder = paneTree.getByRole("link");
  await expect(paneOrder).toHaveText(["Book the train", "Pack the bag", "Water the plants"]);

  // In the pane, by a subtask's handle.
  await paneTree.getByRole("link", { name: "Water the plants" }).hover();
  await paneTree.getByRole("button", { name: "Reorder Water the plants" }).hover();
  await page.mouse.down();
  const first = await paneTree.getByRole("link", { name: "Book the train" }).boundingBox();
  if (!first) throw new Error("No subtask to drop on");
  await page.mouse.move(first.x + 20, first.y + first.height / 2 - 4, { steps: 12 });
  await page.mouse.up();
  await expect(paneOrder).toHaveText(["Water the plants", "Book the train", "Pack the bag"]);

  // In the list, onto the bottom edge of another subtask.
  const listTitles = () =>
    page
      .getByRole("list", { name: "Subtasks of Plan the trip" })
      .first()
      .getByRole("textbox")
      .evaluateAll((fields) => fields.map((field) => (field as HTMLTextAreaElement).value));
  await expect.poll(listTitles).toEqual(["Water the plants", "Book the train", "Pack the bag"]);
  await page.getByRole("textbox", { name: "Water the plants", exact: true }).first().hover();
  await page.getByRole("button", { name: "Move Water the plants" }).hover();
  await page.mouse.down();
  const last = await taskRow(page, "Pack the bag").boundingBox();
  if (!last) throw new Error("No row to drop on");
  await page.mouse.move(last.x + last.width / 2, last.y + last.height - 3, { steps: 12 });
  await page.mouse.up();
  await expect(page.getByText("Moved “Water the plants” below “Pack the bag”")).toBeVisible();
  await expect.poll(listTitles).toEqual(["Book the train", "Pack the bag", "Water the plants"]);

  // The order is kept.
  await page.reload();
  await expect(paneOrder).toHaveText(["Book the train", "Pack the bag", "Water the plants"]);
});
