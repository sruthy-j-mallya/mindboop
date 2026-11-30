import {
  addDays,
  addMinutes,
  addMonths,
  addWeeks,
  addYears,
  differenceInMinutes,
  endOfMonth,
  endOfWeek,
  format,
  getDay,
  isSameDay,
  max,
  min,
  parse,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
  startOfYear,
  subDays,
  subHours,
  subMilliseconds,
} from "date-fns";
import { enUS } from "date-fns/locale";
import type { CSSProperties, SyntheticEvent } from "react";
import { dateFnsLocalizer, type DateRange, type Formats } from "react-big-calendar";

import type { LifeArea, Task, TimeFormat, TimeLog, WeekStartsOn } from "@/apis/types";
import { getLifeAreaColor } from "@/components/commons/LifeArea/utils";
import type { Schedule } from "@/components/commons/ScheduleLabel/types";
import type { SchedulePayload } from "@/components/commons/SchedulePicker/types";
import { DEFAULT_WEEK_STARTS_ON, PHONE_LAYOUT_QUERY } from "@/constants";
import {
  formatDayRange,
  formatLongDate,
  formatTime,
  formatTimeRange,
  getEarliestTaskStart,
} from "@/utils/dateTime";
import { getOccurrences } from "@/utils/recurrence";
import { readStorage } from "@/utils/storage";

import {
  CALENDAR_VIEWS,
  DAY_COUNT_STORAGE_KEY,
  DEFAULT_MULTI_DAY_COUNT,
  DEFAULT_PHONE_VIEW,
  DEFAULT_TASK_MINUTES,
  DEFAULT_VIEW,
  EVENT_CLASS_NAMES,
  EVENT_KINDS,
  INITIAL_WHEEL_GESTURE,
  MOVE_ERRORS,
  MULTI_DAY_COUNT_OPTIONS,
  SELECTION_ERRORS,
  SHORT_EVENT_MINUTES,
  SLOT_MINUTES,
  TIME_LOG_WINDOW_HOURS,
  VIEW_OPTIONS,
  VIEW_STORAGE_KEY,
  WHEEL_DELTA_MODE_PIXELS,
  WHEEL_GESTURE_GAP,
  WHEEL_NEW_SWIPE_MIN_SPEED,
  WHEEL_NEW_SWIPE_RATIO,
  WHEEL_PAGE_DISTANCE,
  YEAR_VIEW_BUFFER_YEARS,
} from "./constants";
import type {
  AnchorRect,
  BreakBand,
  CalendarEvent,
  CalendarView,
  EventTimes,
  SelectionIntent,
  TaskEvent,
  TimeLogEvent,
  TimeRange,
  WheelDelta,
  WheelGesture,
  WheelInput,
} from "./types";

const MILLISECONDS_PER_MINUTE = 60_000;

// The view last picked, or the default when none was kept (or what was kept is no longer a view).
export const readStoredView = (): CalendarView => {
  const stored = readStorage(VIEW_STORAGE_KEY);
  const defaultView = window.matchMedia(PHONE_LAYOUT_QUERY).matches ? DEFAULT_PHONE_VIEW : DEFAULT_VIEW;

  return VIEW_OPTIONS.find(({ value }) => value === stored)?.value ?? defaultView;
};

// The multi-day view's day count last picked, or the default when none was kept (or it's no longer offered).
export const readStoredDayCount = (): number => {
  const stored = Number(readStorage(DAY_COUNT_STORAGE_KEY));

  return MULTI_DAY_COUNT_OPTIONS.find((count) => count === stored) ?? DEFAULT_MULTI_DAY_COUNT;
};

// `dayCount` days from the chosen one.
export const getMultiDayRange = (date: Date, dayCount: number): TimeRange => {
  const start = startOfDay(date);

  return { start, end: addDays(start, dayCount) };
};

// react-big-calendar's date handling, with weeks starting on `weekStartsOn`. Its week and month views, and the days
// it pages by, all follow this.
export const getLocalizer = (weekStartsOn: WeekStartsOn) =>
  dateFnsLocalizer({
    format,
    parse,
    startOfWeek: (date: Date) => startOfWeek(date, { weekStartsOn }),
    getDay,
    locales: { "en-US": enUS },
  });

// How react-big-calendar writes its dates and times: the way the rest of the app does.
export const getFormats = (timeFormat: TimeFormat, isPhone = false): Formats => ({
  timeGutterFormat: (date: Date) => formatTime(date, timeFormat),
  eventTimeRangeFormat: ({ start, end }: DateRange) => formatTimeRange(start, end, timeFormat),
  eventTimeRangeStartFormat: ({ start }: DateRange) => `${formatTime(start, timeFormat)} –`,
  eventTimeRangeEndFormat: ({ end }: DateRange) => `– ${formatTime(end, timeFormat)}`,
  selectRangeFormat: ({ start, end }: DateRange) => formatTimeRange(start, end, timeFormat),
  // "Mon 23", or "M 23" where the columns are narrow.
  dayFormat: isPhone ? "EEEEE d" : "EEE d",
  dayHeaderFormat: formatLongDate,
  dayRangeHeaderFormat: ({ start, end }: DateRange) => formatDayRange(start, end),
});

// The days a view shows, as a half-open range: what the Calendar asks the API for. `dayCount` is how many days the
// multi-day view shows, and `weekStartsOn` the day the week and month views' weeks start on.
export const getVisibleRange = (
  view: CalendarView,
  date: Date,
  dayCount = DEFAULT_MULTI_DAY_COUNT,
  weekStartsOn = DEFAULT_WEEK_STARTS_ON,
): TimeRange => {
  const weekOptions = { weekStartsOn };

  switch (view) {
    case CALENDAR_VIEWS.DAY:
      return { start: startOfDay(date), end: addDays(startOfDay(date), 1) };
    case CALENDAR_VIEWS.MULTI_DAY:
      return getMultiDayRange(date, dayCount);
    case CALENDAR_VIEWS.WEEK: {
      const start = startOfWeek(date, weekOptions);

      return { start, end: addDays(start, 7) };
    }
    case CALENDAR_VIEWS.MONTH:
      return {
        start: startOfWeek(startOfMonth(date), weekOptions),
        end: addDays(startOfDay(endOfWeek(endOfMonth(date), weekOptions)), 1),
      };
    default:
      return {
        start: addYears(startOfYear(date), -YEAR_VIEW_BUFFER_YEARS),
        end: addYears(startOfYear(date), YEAR_VIEW_BUFFER_YEARS + 1),
      };
  }
};

// The date a view lands on a page (`step` of 1 or -1) away, as its Previous and Next buttons go.
export const shiftDate = (
  view: CalendarView,
  date: Date,
  step: number,
  dayCount = DEFAULT_MULTI_DAY_COUNT,
) => {
  switch (view) {
    case CALENDAR_VIEWS.DAY:
      return addDays(date, step);
    case CALENDAR_VIEWS.MULTI_DAY:
      return addDays(date, step * dayCount);
    case CALENDAR_VIEWS.WEEK:
      return addWeeks(date, step);
    case CALENDAR_VIEWS.MONTH:
      return addMonths(date, step);
    default:
      return addYears(date, step);
  }
};

// A wheel event's movement in pixels. Shift turns a mouse wheel sideways, where the browser doesn't already.
export const toWheelDelta = ({ deltaX, deltaY, deltaMode, shiftKey }: WheelInput): WheelDelta => {
  const pixels = WHEEL_DELTA_MODE_PIXELS.at(deltaMode) ?? 1;
  const [x, y] = shiftKey && deltaX === 0 ? [deltaY, 0] : [deltaX, deltaY];

  return { x: x * pixels, y: y * pixels };
};

// How far a wheel movement pages the calendar (negative is back), or 0 when it's the grid's to scroll. Sideways
// movement pages every view; the month view pages up and down too. (The year view scrolls up and down on its own.)
export const getPagingDistance = (view: CalendarView, { x, y }: WheelDelta) => {
  if (Math.abs(x) > Math.abs(y)) return x;

  return view === CALENDAR_VIEWS.MONTH ? y : 0;
};

// A trackpad's momentum only slows down; a finger swiping again speeds the events back up.
const isNewSwipe = ({ hasTurned, peak, slowest }: WheelGesture, speed: number) =>
  hasTurned &&
  slowest < peak &&
  speed >= WHEEL_NEW_SWIPE_MIN_SPEED &&
  speed >= slowest * WHEEL_NEW_SWIPE_RATIO;

// Adds a wheel event to the swipe so far, and says which page it turns to (0 for none). A swipe turns one page at
// most; the rest of it is ignored, until a pause or a new swipe.
export const stepWheelGesture = (
  view: CalendarView,
  gesture: WheelGesture,
  event: WheelInput,
): { gesture: WheelGesture; step: number } => {
  const delta = toWheelDelta(event);
  const speed = Math.max(Math.abs(delta.x), Math.abs(delta.y));
  const isPaused = event.timeStamp - gesture.lastWheelAt > WHEEL_GESTURE_GAP;
  const current = isPaused || isNewSwipe(gesture, speed) ? INITIAL_WHEEL_GESTURE : gesture;
  const lastWheelAt = event.timeStamp;

  if (current.hasTurned) {
    const isFading = speed < current.peak;

    return {
      gesture: {
        ...current,
        lastWheelAt,
        peak: Math.max(current.peak, speed),
        slowest: isFading ? Math.min(current.slowest, speed) : current.slowest,
      },
      step: 0,
    };
  }

  const distance = current.distance + getPagingDistance(view, delta);
  const step = Math.abs(distance) >= WHEEL_PAGE_DISTANCE ? Math.sign(distance) : 0;

  return { gesture: { ...current, distance, lastWheelAt, hasTurned: step !== 0, peak: speed }, step };
};

// The start of the quarter hour now falls in: a click in that slot still counts as now.
export const getCurrentSlotStart = (now: number) => {
  const minutes = Math.floor(now / MILLISECONDS_PER_MINUTE);

  return new Date((minutes - (minutes % SLOT_MINUTES)) * MILLISECONDS_PER_MINUTE);
};

export const getLogWindowStart = (now: number) => subHours(now, TIME_LOG_WINDOW_HOURS);

export const isWithinLogWindow = ({ start, end }: TimeRange, now: number) =>
  start >= getLogWindowStart(now) && end <= new Date(now) && start < end;

// The last day an all-day event covers, from its exclusive end.
const getLastDay = (end: Date) => startOfDay(subMilliseconds(end, 1));

export const toTaskTimes = ({
  isAllDay,
  isDuration,
  startsAt,
  endsAt,
  estimatedMinutes,
}: Task): EventTimes => {
  const start = parseISO(startsAt ?? "");
  if (isAllDay) {
    const lastDay = isDuration && endsAt ? parseISO(endsAt) : start;

    return { start: startOfDay(start), end: addDays(startOfDay(lastDay), 1), allDay: true };
  }

  const end =
    isDuration && endsAt ? parseISO(endsAt) : addMinutes(start, estimatedMinutes ?? DEFAULT_TASK_MINUTES);

  return { start, end, allDay: false };
};

const toTaskEvent = (task: Task): TaskEvent => ({
  ...toTaskTimes(task),
  id: task.id,
  kind: EVENT_KINDS.TASK,
  title: task.title,
  isEditable: true,
  ...(task.recurrenceRule && task.startsAt && { occurrenceStart: task.startsAt }),
  task,
});

// The task as it would be at a later occurrence: its start there, and its end as far after it as now.
const toOccurrence = (task: Task, start: Date): Task => {
  const shift = start.getTime() - parseISO(task.startsAt ?? "").getTime();

  return {
    ...task,
    startsAt: start.toISOString(),
    endsAt: task.endsAt && new Date(parseISO(task.endsAt).getTime() + shift).toISOString(),
  };
};

// A repeating task's later occurrences in `range` (the one due now is the task itself). They open the task like it,
// but can't be dragged: moving the task moves only the one due now. Looks a day further back, so an occurrence that
// started before the range and runs into it is drawn too.
const toOccurrenceEvents = (task: Task, range: TimeRange): TaskEvent[] => {
  const { recurrenceRule, recurrenceAnchorAt, startsAt, skippedOccurrences } = task;
  if (!recurrenceRule || !recurrenceAnchorAt || !startsAt) return [];

  const series = {
    rule: recurrenceRule,
    anchor: parseISO(recurrenceAnchorAt),
    skipped: skippedOccurrences.map((skipped) => parseISO(skipped)),
  };
  const current = parseISO(startsAt);

  return getOccurrences(series, max([current, subDays(range.start, 1)]), range.end)
    .filter((start) => start > current)
    .map((start) => {
      const occurrence = toOccurrence(task, start);

      return {
        ...toTaskEvent(occurrence),
        id: `${task.id}:${occurrence.startsAt}`,
        isEditable: false,
      };
    });
};

// A running session reaches up to now. Only a manual log inside the last 24 hours can be moved: a timer or stopwatch
// log records time the app measured.
const toTimeLogEvent = (timeLog: TimeLog, now: number): TimeLogEvent => {
  const start = parseISO(timeLog.startedAt);
  const end = timeLog.completedAt ? parseISO(timeLog.completedAt) : new Date(now);

  return {
    id: timeLog.id,
    kind: EVENT_KINDS.TIME_LOG,
    title: timeLog.title ?? timeLog.taskTitle ?? timeLog.routineTitle ?? "Untitled session",
    start,
    end,
    allDay: false,
    isEditable: timeLog.mode === "manual" && isWithinLogWindow({ start, end }, now),
    timeLog,
  };
};

// Drawn time logs first, so tasks sit on top where they overlap. A repeating task is drawn at each of its occurrences
// in `range`. `movedTimes` holds where events were just dragged, so they stay put until the refetched data agrees.
export const toCalendarEvents = (
  { tasks, timeLogs }: { tasks: Task[]; timeLogs: TimeLog[] },
  now: number,
  movedTimes: Record<string, EventTimes>,
  range?: TimeRange,
): CalendarEvent[] => {
  const scheduledTasks = tasks.filter(({ startsAt }) => !!startsAt);

  return [
    ...timeLogs.map((timeLog) => toTimeLogEvent(timeLog, now)),
    ...scheduledTasks.map(toTaskEvent),
    ...(range ? scheduledTasks.flatMap((task) => toOccurrenceEvents(task, range)) : []),
  ].map((event) => ({ ...event, ...movedTimes[event.id] }));
};

const toPercent = (part: number, whole: number) => (part / whole) * 100;

// The breaks taken in a time log, placed inside it on the time grid. A break still open reaches up to the log's end
// (now, for a running session). A log that crosses midnight is split across two columns, which the event's renderer
// can't tell apart, so it shows none.
export const getBreakBands = ({ start, end, timeLog }: TimeLogEvent): BreakBand[] => {
  const span = end.getTime() - start.getTime();
  if (span <= 0 || !isSameDay(start, subMilliseconds(end, 1))) return [];

  return timeLog.breaks.flatMap(({ id, intention, startedAt, endsAt, endedAt }) => {
    const breakStart = max([parseISO(startedAt), start]).getTime();
    const breakEnd = min([endedAt ? parseISO(endedAt) : end, end]).getTime();
    const length = breakEnd - breakStart;
    if (length <= 0) return [];

    const overrun = breakEnd - Math.max(parseISO(endsAt).getTime(), breakStart);

    return [
      {
        id,
        intention,
        minutes: Math.max(Math.round(length / MILLISECONDS_PER_MINUTE), 1),
        top: toPercent(breakStart - start.getTime(), span),
        height: toPercent(length, span),
        overrunShare: toPercent(Math.max(overrun, 0), length),
      },
    ];
  });
};

const isMidnight = (date: Date) => date.getTime() === startOfDay(date).getTime();

// Whole days, as the month view and the all-day row select them.
export const isAllDayRange = ({ start, end }: TimeRange) =>
  isMidnight(start) && isMidnight(end) && start < end;

const toAllDaySchedule = (start: Date, end: Date): Schedule => {
  const lastDay = getLastDay(end);
  const isDuration = !isSameDay(start, lastDay);

  return {
    isAllDay: true,
    isDuration,
    startsAt: startOfDay(start).toISOString(),
    endsAt: isDuration ? lastDay.toISOString() : null,
  };
};

// A click on a future slot makes a task at that time; dragging across slots makes one for that span. In the past, the
// same gestures log time, as far back as 24 hours. Past whole days take nothing.
export const getSelectionIntent = (range: TimeRange, isClick: boolean, now: number): SelectionIntent => {
  const { start, end } = range;
  if (isAllDayRange(range)) {
    if (start < startOfDay(now)) return { kind: "none" };

    return { kind: "task", schedule: toAllDaySchedule(start, end) };
  }

  if (start >= getCurrentSlotStart(now)) {
    const startsAt = start.toISOString();
    const schedule = isClick
      ? { isAllDay: false, isDuration: false, startsAt, endsAt: null }
      : { isAllDay: false, isDuration: true, startsAt, endsAt: end.toISOString() };

    return { kind: "task", schedule };
  }

  const logRange = { start, end: min([end, new Date(now)]) };
  if (start < getLogWindowStart(now)) return { kind: "none", error: SELECTION_ERRORS.TOO_FAR_BACK };

  return { kind: "timeLog", range: logRange };
};

// The schedule a dragged or resized task saves. Resizing on the time grid makes it a duration; moving keeps what it was.
export const getMovedTaskSchedule = (
  { isDuration }: Task,
  { start, end, allDay }: EventTimes,
  isResize: boolean,
): SchedulePayload => {
  if (allDay) return toAllDaySchedule(start, max([end, addDays(start, 1)]));

  const hasEnd = isDuration || isResize;

  return {
    isAllDay: false,
    isDuration: hasEnd,
    startsAt: start.toISOString(),
    endsAt: hasEnd ? end.toISOString() : null,
  };
};

// Why a drag can't land where it was dropped, or null when it can.
export const getMoveError = (event: CalendarEvent, times: EventTimes, isResize: boolean, now: number) => {
  if (event.kind === EVENT_KINDS.TIME_LOG) {
    if (times.allDay) return MOVE_ERRORS.TIME_LOG_ALL_DAY;

    return isWithinLogWindow(times, now) ? null : MOVE_ERRORS.TIME_LOG_OUTSIDE_WINDOW;
  }

  const earliest = getEarliestTaskStart(times.allDay, now);
  const isStartAllowed = times.start >= earliest;
  if (!isResize) return isStartAllowed ? null : MOVE_ERRORS.TASK_IN_PAST;

  // An overdue task can still be stretched at its end, as long as it then ends in the future. Stretching its start
  // follows the same rule as a move.
  if (times.end <= new Date(now)) return MOVE_ERRORS.TASK_IN_PAST;

  const isStartMoved = times.start.getTime() !== event.start.getTime();

  return isStartMoved && !isStartAllowed ? MOVE_ERRORS.TASK_IN_PAST : null;
};

const toRect = (left: number, top: number, width = 0, height = 0): AnchorRect => ({
  left,
  top,
  width,
  height,
});

// A drag-selection gives its bounds (in page coordinates) and a click the point; the popover opens beside either.
export const toAnchorRect = (
  box?: { clientX: number; clientY: number },
  bounds?: { left: number; top: number; right: number; bottom: number },
): AnchorRect => {
  if (bounds) {
    const { left, top, right, bottom } = bounds;

    return toRect(left - window.scrollX, top - window.scrollY, right - left, bottom - top);
  }

  return toRect(box?.clientX ?? 0, box?.clientY ?? 0);
};

// A clicked event: the point of a mouse click, since an event can span the whole column; the event itself when it was
// picked with the keyboard.
export const eventToAnchorRect = ({
  nativeEvent,
  currentTarget,
}: SyntheticEvent<HTMLElement>): AnchorRect => {
  if (nativeEvent instanceof MouseEvent && nativeEvent.detail > 0)
    return toRect(nativeEvent.clientX, nativeEvent.clientY);

  const { left, top, width, height } = currentTarget.getBoundingClientRect();

  return toRect(left, top, width, height);
};

// react-big-calendar's addons are CommonJS. Under Node's ESM rules (package.json has "type": "module") the production
// build hands over the whole `exports` object as the default import, while the dev server and Vitest unwrap
// `exports.default`. This accepts either.
export const unwrapDefault = <T>(module: T | { default: T }): T =>
  typeof module === "object" && module !== null && "default" in module ? module.default : (module as T);

// Each area's CSS colour, by its id.
export const toLifeAreaColors = (lifeAreas: LifeArea[]) =>
  new Map(lifeAreas.map(({ id, color }) => [id, getLifeAreaColor(color)]));

// An event's class names, and its area's colour (a task's own area, or a time log's task's) when it's in one.
export const getEventProps = (event: CalendarEvent, lifeAreaColors: Map<string, string>) => {
  const isTask = event.kind === EVENT_KINDS.TASK;
  const lifeAreaId = isTask ? event.task.lifeAreaId : event.timeLog.lifeAreaId;
  const color = lifeAreaId ? lifeAreaColors.get(lifeAreaId) : undefined;
  const isShort = differenceInMinutes(event.end, event.start) < SHORT_EVENT_MINUTES;
  const kindClassName = isTask ? EVENT_CLASS_NAMES.TASK : EVENT_CLASS_NAMES.TIME_LOG;
  const className = isShort ? `${kindClassName} ${EVENT_CLASS_NAMES.SHORT}` : kindClassName;

  if (!color) return { className };

  return {
    className: `${className} ${EVENT_CLASS_NAMES.LIFE_AREA}`,
    style: { "--area-color": color } as CSSProperties,
  };
};
