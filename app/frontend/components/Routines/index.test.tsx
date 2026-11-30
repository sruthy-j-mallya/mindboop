import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { format, set, startOfMonth, subMonths } from "date-fns";
import { generatePath, Route, Routes, useLocation } from "react-router";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/apis/axios";
import currentTimeLogsApi from "@/apis/current_time_logs";
import routineArchivesApi from "@/apis/routine_archives";
import routineStepsApi from "@/apis/routine_steps";
import routineTimeLogsApi from "@/apis/routine_time_logs";
import routinesApi from "@/apis/routines";
import timeLogsApi from "@/apis/time_logs";
import type { Routine, TimeLog } from "@/apis/types";
import Routines from "@/components/Routines";
import NoRoutineSelected from "@/components/Routines/NoRoutineSelected";
import RoutinePane from "@/components/Routines/RoutinePane";
import { Toaster } from "@/components/ui/sonner";
import routes from "@/routes";
import { renderWithProviders } from "@/test/utils";

const CREATED_AT = "2026-11-05T10:00:00.000Z";

const buildRoutine = (overrides: Partial<Routine> = {}): Routine => ({
  id: crypto.randomUUID(),
  title: "Meditation",
  emoji: "🧘",
  color: "violet",
  sound: "bells",
  durationMinutes: 10,
  reminderTime: null,
  reminderDays: [],
  archivedAt: null,
  steps: [],
  sessionsCount: 0,
  totalSeconds: 0,
  lastDoneAt: null,
  createdAt: CREATED_AT,
  updatedAt: CREATED_AT,
  ...overrides,
});

const CurrentPath = () => <p data-testid="path">{useLocation().pathname}</p>;

const routinePath = (routineId: string) => generatePath(routes.routines.show, { routineId });

const renderRoutines = (routines: Routine[], initialPath: string = routes.routines.index) => {
  vi.spyOn(routinesApi, "fetchList").mockResolvedValue({ routines });
  vi.spyOn(routineTimeLogsApi, "fetchList").mockResolvedValue({ timeLogs: [] });
  vi.spyOn(currentTimeLogsApi, "show").mockResolvedValue({ timeLog: null });

  return renderWithProviders(
    <>
      <Routes>
        <Route element={<Routines />} path={routes.routines.index}>
          <Route index element={<NoRoutineSelected />} />
          <Route element={<RoutinePane />} path={routes.routines.show} />
        </Route>
        <Route element={<p>Timer page</p>} path={routes.timer} />
      </Routes>
      <CurrentPath />
      <Toaster />
    </>,
    undefined,
    initialPath,
  );
};

describe("Routines", () => {
  beforeEach(() => {
    vi.spyOn(routinesApi, "create");
  });

  afterEach(() => {
    vi.restoreAllMocks();
    // Sonner keeps its toasts in module state and replays the active ones to each new Toaster.
    toast.dismiss();
  });

  it("offers ideas to start with until there's a routine, adding the ones picked in one go, in order", async () => {
    const create = vi
      .mocked(routinesApi.create)
      .mockResolvedValue({ routine: buildRoutine({ title: "Shower" }) });
    renderRoutines([]);

    const add = await screen.findByRole("button", { name: "Pick some to add" });
    expect(add).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: /Meditation/ }));
    await userEvent.click(screen.getByRole("button", { name: /Shower/ }));
    await userEvent.click(screen.getByRole("button", { name: /Reading/ }));
    await userEvent.click(screen.getByRole("button", { name: /Reading/ }));
    expect(screen.getByRole("button", { name: /Shower/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /Reading/ })).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(screen.getByRole("button", { name: "Add 2 routines" }));

    await waitFor(() => expect(create).toHaveBeenCalledTimes(2));
    expect(create.mock.calls.map(([payload]) => payload.title)).toEqual(["Shower", "Meditation"]);
    expect(create.mock.calls[0][0]).toMatchObject({
      emoji: "🛁",
      durationMinutes: 15,
      reminderTime: null,
    });
  });

  it("keeps the ideas that couldn't be added picked, to try again", async () => {
    vi.mocked(routinesApi.create)
      .mockResolvedValueOnce({ routine: buildRoutine({ title: "Shower" }) })
      .mockRejectedValueOnce(new ApiError(422, "Title is too long"));
    renderRoutines([]);

    await userEvent.click(await screen.findByRole("button", { name: /Shower/ }));
    await userEvent.click(screen.getByRole("button", { name: /Meditation/ }));
    await userEvent.click(screen.getByRole("button", { name: "Add 2 routines" }));

    expect(await screen.findByRole("button", { name: "Add 1 routine" })).toBeEnabled();
    expect(screen.getByRole("button", { name: /Meditation/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /Shower/ })).toHaveAttribute("aria-pressed", "false");
  });

  it("lists routines with how long they take and when they were last done", async () => {
    renderRoutines([
      buildRoutine(),
      buildRoutine({ title: "Fold clothes", durationMinutes: 15, lastDoneAt: new Date().toISOString() }),
    ]);

    const list = await screen.findByRole("list", { name: "Routines" });
    const [meditation, foldClothes] = within(list).getAllByRole("listitem");
    expect(meditation).toHaveTextContent("Meditation10 min·Not yet");
    expect(foldClothes).toHaveTextContent("Fold clothes15 min·Today");
    expect(screen.queryByText("Ideas to start with")).not.toBeInTheDocument();
  });

  it("gives each routine a handle to drag it into place", async () => {
    renderRoutines([buildRoutine(), buildRoutine({ title: "Fold clothes" })]);

    const [meditation, foldClothes] = within(
      await screen.findByRole("list", { name: "Routines" }),
    ).getAllByRole("listitem");
    expect(within(meditation).getByRole("button", { name: "Reorder Meditation" })).toBeInTheDocument();
    expect(within(foldClothes).getByRole("button", { name: "Reorder Fold clothes" })).toBeInTheDocument();
  });

  it("adds a routine with a reminder on the days picked", async () => {
    const meditation = buildRoutine();
    const routine = buildRoutine({ title: "Shower" });
    const create = vi.mocked(routinesApi.create).mockResolvedValue({ routine });
    renderRoutines([meditation]);
    // The list refetches with the new routine before its pane opens.
    vi.mocked(routinesApi.fetchList).mockResolvedValue({ routines: [meditation, routine] });

    await userEvent.click(await screen.findByRole("button", { name: "New routine" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText("Name"), "Shower");
    await userEvent.click(within(dialog).getByRole("button", { name: "15 min" }));
    await userEvent.click(within(dialog).getByRole("button", { name: "Emoji: sparkles" }));
    await userEvent.type(await screen.findByRole("searchbox", { name: "Search emojis" }), "bathtub");
    await userEvent.click(await screen.findByRole("gridcell", { name: "bathtub" }));
    await userEvent.click(within(dialog).getByRole("radio", { name: "Custom" }));
    await userEvent.click(within(dialog).getByRole("button", { name: "Monday" }));
    await userEvent.click(within(dialog).getByRole("button", { name: "Friday" }));
    await userEvent.click(within(dialog).getByRole("button", { name: "Add routine" }));

    await waitFor(() =>
      expect(create).toHaveBeenCalledWith(
        {
          title: "Shower",
          durationMinutes: 15,
          emoji: "🛁",
          color: "indigo",
          sound: "none",
          reminderTime: "09:00",
          reminderDays: [1, 5],
        },
        expect.anything(),
      ),
    );
    await waitFor(() => expect(screen.getByTestId("path")).toHaveTextContent(routinePath(routine.id)));
  });

  it("asks for a day when a custom reminder has none", async () => {
    renderRoutines([buildRoutine()]);

    await userEvent.click(await screen.findByRole("button", { name: "New routine" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText("Name"), "Shower");
    await userEvent.click(within(dialog).getByRole("radio", { name: "Custom" }));
    await userEvent.click(within(dialog).getByRole("button", { name: "Add routine" }));

    expect(await within(dialog).findByText("Pick a day")).toBeVisible();
    expect(routinesApi.create).not.toHaveBeenCalled();
  });

  it("shows only what was done in the pane, never what wasn't", async () => {
    const routine = buildRoutine({
      sessionsCount: 11,
      totalSeconds: 7140,
      lastDoneAt: new Date().toISOString(),
      reminderTime: "08:30",
      reminderDays: [1],
    });
    renderRoutines([routine], routinePath(routine.id));

    expect(await screen.findByRole("heading", { name: "Meditation" })).toBeVisible();
    expect(screen.getByText(/^Mondays at 8:30/)).toBeVisible();
    expect(screen.getByText("Times done").nextSibling).toHaveTextContent("11");
    expect(screen.getByText("Time given").nextSibling).toHaveTextContent("1 h 59 min");
    expect(screen.getByText(/Every time counts/)).toBeVisible();
    expect(screen.queryByText(/streak/i)).not.toBeInTheDocument();
  });

  it("adds steps to a routine in the pane, as a list without ticks", async () => {
    const routine = buildRoutine({ steps: [{ id: crypto.randomUUID(), title: "Stretch in bed" }] });
    const create = vi.spyOn(routineStepsApi, "create").mockResolvedValue({
      routine: { ...routine, steps: [...routine.steps, { id: crypto.randomUUID(), title: "Make bed" }] },
    });
    renderRoutines([routine], routinePath(routine.id));

    expect(await screen.findByRole("button", { name: "Edit Stretch in bed" })).toBeVisible();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    // Enter in a step opens a new one right below it.
    await userEvent.click(screen.getByRole("button", { name: "Edit Stretch in bed" }));
    await userEvent.keyboard("{Enter}");
    await userEvent.type(screen.getByRole("textbox", { name: "New step" }), "Make bed{Enter}");

    await waitFor(() =>
      expect(create).toHaveBeenCalledWith(
        { routineId: routine.id, title: "Make bed", position: 1 },
        expect.anything(),
      ),
    );
    expect(await screen.findByRole("button", { name: "Edit Make bed" })).toBeVisible();
  });

  it("offers to add the first step to a routine without any", async () => {
    const routine = buildRoutine();
    const create = vi.spyOn(routineStepsApi, "create").mockResolvedValue({ routine });
    renderRoutines([routine], routinePath(routine.id));

    expect(await screen.findByText(/Add the steps you go through/)).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Add step" }));
    await userEvent.type(screen.getByRole("textbox", { name: "New step" }), "Brush teeth{Enter}");

    await waitFor(() =>
      expect(create).toHaveBeenCalledWith({ routineId: routine.id, title: "Brush teeth" }, expect.anything()),
    );
  });

  it("starts the routine's timer and opens the Timer", async () => {
    const routine = buildRoutine();
    const create = vi.spyOn(timeLogsApi, "create").mockResolvedValue({
      timeLog: { id: crypto.randomUUID(), routineId: routine.id, completedAt: null } as TimeLog,
    });
    renderRoutines([routine]);

    await userEvent.click(await screen.findByRole("button", { name: "Start: Meditation" }));

    await waitFor(() =>
      expect(create).toHaveBeenCalledWith({ routineId: routine.id, mode: "timer" }, expect.anything()),
    );
    await waitFor(() => expect(screen.getByTestId("path")).toHaveTextContent(routes.timer));
  });

  it("logs time by hand on a past day", async () => {
    const routine = buildRoutine();
    const create = vi.spyOn(timeLogsApi, "create").mockResolvedValue({
      timeLog: { id: crypto.randomUUID(), routineId: routine.id, completedAt: CREATED_AT } as TimeLog,
    });
    renderRoutines([routine], routinePath(routine.id));
    const day = set(startOfMonth(subMonths(new Date(), 1)), { date: 15 });

    await userEvent.click(await screen.findByRole("button", { name: "Previous month" }));
    await userEvent.click(screen.getByRole("button", { name: `Log time on ${format(day, "EEEE, d MMMM")}` }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByLabelText("Minutes")).toHaveValue(10);
    fireEvent.change(within(dialog).getByLabelText("Started at"), { target: { value: "07:30" } });
    await userEvent.clear(within(dialog).getByLabelText("Minutes"));
    await userEvent.type(within(dialog).getByLabelText("Minutes"), "25");
    await userEvent.click(within(dialog).getByRole("button", { name: "Log time" }));

    await waitFor(() =>
      expect(create).toHaveBeenCalledWith(
        {
          mode: "manual",
          routineId: routine.id,
          startedAt: set(day, { hours: 7, minutes: 30 }).toISOString(),
          completedAt: set(day, { hours: 7, minutes: 55 }).toISOString(),
        },
        expect.anything(),
      ),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("keeps the log dialog open with the server's reason when the time is taken", async () => {
    const routine = buildRoutine();
    vi.spyOn(timeLogsApi, "create").mockRejectedValue(new ApiError(422, "This overlaps another session."));
    renderRoutines([routine], routinePath(routine.id));

    await userEvent.click(await screen.findByRole("button", { name: "Previous month" }));
    await userEvent.click(screen.getAllByRole("button", { name: /^Log time on/ })[0]);
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Log time" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent("This overlaps another session.");
  });

  it("can't log time on a day still to come", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 10, 25, 18) });
    const routine = buildRoutine();
    renderRoutines([routine], routinePath(routine.id));

    expect(await screen.findByRole("button", { name: "Thursday, 26 November" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Log time on Wednesday, 25 November" })).toBeEnabled();
    vi.useRealTimers();
  });

  it("offers to delete a routine from its row's menu", async () => {
    renderRoutines([buildRoutine()]);

    await userEvent.click(await screen.findByRole("button", { name: /^Options for/ }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));

    expect(await screen.findByRole("dialog")).toBeVisible();
  });

  it("edits a routine from its right-click menu", async () => {
    const routine = buildRoutine();
    const update = vi.spyOn(routinesApi, "update").mockResolvedValue({ routine });
    renderRoutines([routine]);

    const row = (await screen.findByRole("link", { name: /Meditation/ })).closest("li")!;
    fireEvent.contextMenu(row);
    await userEvent.click(await screen.findByRole("menuitem", { name: "Edit" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.clear(within(dialog).getByLabelText("Name"));
    await userEvent.type(within(dialog).getByLabelText("Name"), "Morning meditation");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(update).toHaveBeenCalledWith(
        expect.objectContaining({ id: routine.id, title: "Morning meditation" }),
        expect.anything(),
      ),
    );
  });

  it("deletes another routine from its right-click menu, keeping the open one in view", async () => {
    const open = buildRoutine();
    const other = buildRoutine({ title: "Shower" });
    const destroy = vi.spyOn(routinesApi, "destroy").mockResolvedValue({} as never);
    renderRoutines([open, other], routinePath(open.id));

    const row = (await screen.findByRole("link", { name: /Shower/ })).closest("li")!;
    fireEvent.contextMenu(row);
    await userEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Delete routine" }),
    );

    await waitFor(() => expect(destroy).toHaveBeenCalledWith(other.id, expect.anything()));
    expect(screen.getByTestId("path")).toHaveTextContent(routinePath(open.id));
  });

  it("deletes a routine after asking, then goes back to the list", async () => {
    const routine = buildRoutine();
    const destroy = vi.spyOn(routinesApi, "destroy").mockResolvedValue({} as never);
    renderRoutines([routine], routinePath(routine.id));

    await userEvent.click(await screen.findByRole("button", { name: "More actions" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("The time you’ve already spent on it stays on your Calendar.");
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete routine" }));

    await waitFor(() => expect(destroy).toHaveBeenCalledWith(routine.id, expect.anything()));
    await waitFor(() => expect(screen.getByTestId("path")).toHaveTextContent(routes.routines.index));
  });

  it("focuses the delete button, so Enter deletes the routine", async () => {
    const routine = buildRoutine();
    const destroy = vi.spyOn(routinesApi, "destroy").mockResolvedValue({} as never);
    renderRoutines([routine], routinePath(routine.id));

    await userEvent.click(await screen.findByRole("button", { name: "More actions" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
    const dialog = await screen.findByRole("dialog");
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Delete routine" })).toHaveFocus());
    await userEvent.keyboard("{Enter}");

    await waitFor(() => expect(destroy).toHaveBeenCalledWith(routine.id, expect.anything()));
  });

  it("shows the active routines by default, and the archived ones, latest first, in their own tab", async () => {
    renderRoutines([
      buildRoutine(),
      buildRoutine({ title: "Old run", archivedAt: "2026-11-01T10:00:00.000Z" }),
      buildRoutine({ title: "Journaling", archivedAt: "2026-11-20T10:00:00.000Z" }),
    ]);

    const active = await screen.findByRole("list", { name: "Routines" });
    expect(screen.getByRole("tab", { name: "Active" })).toHaveAttribute("aria-selected", "true");
    expect(within(active).getAllByRole("listitem")).toHaveLength(1);
    expect(active).toHaveTextContent("Meditation");

    await userEvent.click(screen.getByRole("tab", { name: "Archived" }));

    const archived = await screen.findByRole("list", { name: "Archived routines" });
    const [journaling, oldRun] = within(archived).getAllByRole("listitem");
    expect(journaling).toHaveTextContent("Journaling");
    expect(oldRun).toHaveTextContent("Old run");
    expect(within(journaling).queryByRole("button", { name: /^Start/ })).not.toBeInTheDocument();
    expect(within(journaling).queryByRole("button", { name: /^Reorder/ })).not.toBeInTheDocument();
  });

  it("says where archived routines are when every routine is archived", async () => {
    renderRoutines([buildRoutine({ archivedAt: CREATED_AT })]);

    expect(await screen.findByText(/bring one back from Archived/)).toBeInTheDocument();
    expect(screen.queryByText("Ideas to start with")).not.toBeInTheDocument();
  });

  it("archives a routine from its row's menu, moving it to Archived, with a way to undo it", async () => {
    const routine = buildRoutine();
    const archived = { ...routine, archivedAt: new Date().toISOString() };
    const create = vi.spyOn(routineArchivesApi, "create").mockResolvedValue({ routine: archived });
    const destroy = vi.spyOn(routineArchivesApi, "destroy").mockResolvedValue({ routine });
    renderRoutines([routine, buildRoutine({ title: "Shower" })]);

    const row = (await screen.findByRole("link", { name: /Meditation/ })).closest("li")!;
    await userEvent.click(within(row).getByRole("button", { name: "Options for Meditation" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Archive" }));

    expect(create).toHaveBeenCalledWith(routine.id, expect.anything());
    expect(await screen.findByText("Archived “Meditation”")).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole("list", { name: "Routines" })).not.toHaveTextContent("Meditation"),
    );
    await userEvent.click(screen.getByRole("tab", { name: "Archived" }));
    expect(await screen.findByRole("list", { name: "Archived routines" })).toHaveTextContent("Meditation");

    await userEvent.click(screen.getByRole("button", { name: "Undo" }));

    await waitFor(() => expect(destroy).toHaveBeenCalledWith(routine.id, expect.anything()));
  });

  it("brings an archived routine back from its right-click menu", async () => {
    const routine = buildRoutine({ archivedAt: CREATED_AT });
    const destroy = vi
      .spyOn(routineArchivesApi, "destroy")
      .mockResolvedValue({ routine: { ...routine, archivedAt: null } });
    renderRoutines([routine]);

    await userEvent.click(await screen.findByRole("tab", { name: "Archived" }));
    const row = (await screen.findByRole("link", { name: /Meditation/ })).closest("li")!;
    fireEvent.contextMenu(row);
    await userEvent.click(await screen.findByRole("menuitem", { name: "Unarchive" }));

    expect(destroy).toHaveBeenCalledWith(routine.id, expect.anything());
    expect(await screen.findByText("“Meditation” is back with your routines")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Active" }));
    expect(await screen.findByRole("list", { name: "Routines" })).toHaveTextContent("Meditation");
  });

  it("shows an archived routine's pane without Start or logging, and brings it back from there", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 10, 25, 18) });
    const routine = buildRoutine({ archivedAt: CREATED_AT });
    const destroy = vi
      .spyOn(routineArchivesApi, "destroy")
      .mockResolvedValue({ routine: { ...routine, archivedAt: null } });
    renderRoutines([routine], routinePath(routine.id));

    expect(await screen.findByText(/^Archived\. It keeps its history/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Start" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Wednesday, 25 November" })).toBeDisabled();
    vi.useRealTimers();

    await userEvent.click(screen.getByRole("button", { name: "Unarchive" }));

    expect(destroy).toHaveBeenCalledWith(routine.id, expect.anything());
    expect(await screen.findByRole("button", { name: "Start" })).toBeInTheDocument();
  });
});
