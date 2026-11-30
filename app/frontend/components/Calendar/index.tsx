import "react-big-calendar/lib/css/react-big-calendar.css";
import "react-big-calendar/lib/addons/dragAndDrop/styles.css";
import "@/styles/calendar.css";

import { type SyntheticEvent, useCallback, useMemo, useRef, useState } from "react";

import { startOfDay, subHours } from "date-fns";
import type { Components, SlotInfo, ToolbarProps, View, ViewsProps } from "react-big-calendar";
import { toast } from "sonner";

import { DEFAULT_WEEK_STARTS_ON, PHONE_LAYOUT_QUERY } from "@/constants";
import { useCalendarEvents } from "@/hooks/reactQuery/useCalendarEventsApi";
import { useAllLifeAreas } from "@/hooks/reactQuery/useLifeAreasApi";
import { useUserPreference } from "@/hooks/reactQuery/useUserPreferencesApi";
import useCurrentTime from "@/hooks/useCurrentTime";
import useDatePreferences from "@/hooks/useDatePreferences";
import useMediaQuery from "@/hooks/useMediaQuery";
import { writeStorage } from "@/utils/storage";

import {
  CALENDAR_VIEWS,
  DAY_COUNT_STORAGE_KEY,
  EVENT_KINDS,
  NOW_REFRESH_INTERVAL,
  SCROLL_BACK_HOURS,
  SLOT_CLASS_NAMES,
  SLOT_MINUTES,
  SLOTS_PER_HOUR,
  VIEW_STORAGE_KEY,
} from "./constants";
import DragAndDropCalendar from "./DragAndDropCalendar";
import EventTitle from "./EventTitle";
import MultiDayView from "./MultiDayView";
import EditTaskPopover from "./TaskPopover/Edit";
import NewTaskPopover from "./TaskPopover/New";
import TimeGridEvent from "./TimeGridEvent";
import TimeLogPopover from "./TimeLogPopover";
import ShowTimeLogPopover from "./TimeLogPopover/Show";
import Toolbar from "./Toolbar";
import type { CalendarEvent, CalendarView, PopoverState } from "./types";
import useEventMoves from "./useEventMoves";
import useWheelPaging from "./useWheelPaging";
import {
  eventToAnchorRect,
  getCurrentSlotStart,
  getEventProps,
  getFormats,
  getLocalizer,
  getLogWindowStart,
  getSelectionIntent,
  getVisibleRange,
  readStoredDayCount,
  readStoredView,
  shiftDate,
  toAnchorRect,
  toCalendarEvents,
  toLifeAreaColors,
} from "./utils";
import YearView from "./YearView";

// react-big-calendar's own views, plus a few days at a time and a whole year.
const VIEWS = {
  [CALENDAR_VIEWS.DAY]: true,
  [CALENDAR_VIEWS.MULTI_DAY]: MultiDayView,
  [CALENDAR_VIEWS.WEEK]: true,
  [CALENDAR_VIEWS.MONTH]: true,
  [CALENDAR_VIEWS.YEAR]: YearView,
} as unknown as ViewsProps<CalendarEvent>;

// Past time logs and upcoming tasks on one grid, in their area of life's colour. Clicking or dragging across empty time adds a task from now on, or
// logs time in the last 24 hours; tasks open for editing on click, time logs show their task read only (and can be
// deleted), and both move and resize by dragging. Scrolling sideways pages through dates, as does scrolling up and down
// in the month view. Weeks start on the day picked in Settings, so the grid waits for that before showing.
const Calendar = () => {
  const [view, setView] = useState<CalendarView>(readStoredView);
  const [date, setDate] = useState(() => new Date());
  const [dayCount, setDayCount] = useState<number>(readStoredDayCount);
  const [popover, setPopover] = useState<PopoverState | null>(null);
  const [scrollToTime] = useState(() => subHours(new Date(), SCROLL_BACK_HOURS));
  const calendarRef = useRef<HTMLDivElement>(null);
  const now = useCurrentTime(true, NOW_REFRESH_INTERVAL);
  const { data: preference, isPending: isPreferencePending } = useUserPreference();
  const weekStartsOn = preference?.weekStartsOn ?? DEFAULT_WEEK_STARTS_ON;
  const { timeFormat } = useDatePreferences();
  const isPhone = useMediaQuery(PHONE_LAYOUT_QUERY);
  const formats = useMemo(() => getFormats(timeFormat, isPhone), [timeFormat, isPhone]);
  const localizer = useMemo(() => getLocalizer(weekStartsOn), [weekStartsOn]);
  const range = useMemo(
    () => getVisibleRange(view, date, dayCount, weekStartsOn),
    [view, date, dayCount, weekStartsOn],
  );
  const params = useMemo(() => ({ from: range.start.toISOString(), to: range.end.toISOString() }), [range]);
  const { data: { tasks = [], timeLogs = [] } = {}, error } = useCalendarEvents(params, {
    enabled: !isPreferencePending,
  });
  const { data: lifeAreas } = useAllLifeAreas();
  const lifeAreaColors = useMemo(() => toLifeAreaColors(lifeAreas ?? []), [lifeAreas]);
  const { movedTimes, handleEventDrop, handleEventResize } = useEventMoves(view === CALENDAR_VIEWS.MONTH);
  const events = useMemo(
    () => toCalendarEvents({ tasks, timeLogs }, now, movedTimes, range),
    [tasks, timeLogs, now, movedTimes, range],
  );

  const handleDayCountChange = useCallback((nextDayCount: number) => {
    setDayCount(nextDayCount);
    writeStorage(DAY_COUNT_STORAGE_KEY, String(nextDayCount));
  }, []);

  // react-big-calendar only hands its toolbar its own props, so the day count goes in through a wrapper. The time grid
  // views draw a time log's breaks inside it; the month view keeps its one-line events. A repeating task's events show
  // a repeat icon.
  const components = useMemo(
    () =>
      ({
        toolbar: (toolbarProps: ToolbarProps<CalendarEvent>) => (
          <Toolbar {...toolbarProps} dayCount={dayCount} onDayCountChange={handleDayCountChange} />
        ),
        [CALENDAR_VIEWS.DAY]: { event: TimeGridEvent },
        [CALENDAR_VIEWS.MULTI_DAY]: { event: TimeGridEvent },
        [CALENDAR_VIEWS.WEEK]: { event: TimeGridEvent },
        [CALENDAR_VIEWS.MONTH]: { event: EventTitle },
      }) as Components<CalendarEvent>,
    [dayCount, handleDayCountChange],
  );

  // The view and day count are kept across reloads; the date always opens on today.
  const handleView = (nextView: View) => {
    setView(nextView as CalendarView);
    writeStorage(VIEW_STORAGE_KEY, nextView);
  };

  const handleWheelStep = (step: number) => setDate((current) => shiftDate(view, current, step, dayCount));
  useWheelPaging(calendarRef, view, handleWheelStep);

  const handleClosePopover = () => setPopover(null);

  const getAreaEventProps = (event: CalendarEvent) => getEventProps(event, lifeAreaColors);

  // The drag-and-drop addon still reports a click on an event as a slot click too, a moment after the event's own
  // click opened its popover. Popovers are modal, so a slot picked while one is open is never meant.
  const handleSelectSlot = ({ start, end, action, box, bounds }: SlotInfo) => {
    if (popover) return;

    const intent = getSelectionIntent({ start, end }, action !== "select", Date.now());
    const anchor = toAnchorRect(box, bounds);

    if (intent.kind === "task") setPopover({ kind: "newTask", anchor, schedule: intent.schedule });
    else if (intent.kind === "timeLog") setPopover({ kind: "newTimeLog", anchor, range: intent.range });
    else if (intent.error) toast.error(intent.error);
  };

  // A time log shows when it ran and its task read only, and can be deleted once finished.
  const handleSelectEvent = (event: CalendarEvent, domEvent: SyntheticEvent<HTMLElement>) => {
    const anchor = eventToAnchorRect(domEvent);
    if (event.kind === EVENT_KINDS.TASK) {
      setPopover({ kind: "editTask", anchor, task: event.task, occurrenceStart: event.occurrenceStart });
    } else setPopover({ kind: "showTimeLog", anchor, event });
  };

  // Past time is shaded, and time beyond the 24 hours that can be logged more so.
  const getSlotProps = (slot: Date) => {
    if (slot < getLogWindowStart(now)) return { className: SLOT_CLASS_NAMES.LOCKED };

    return slot < getCurrentSlotStart(now) ? { className: SLOT_CLASS_NAMES.PAST } : {};
  };

  const getDayProps = (day: Date) => (day < startOfDay(now) ? { className: SLOT_CLASS_NAMES.PAST } : {});

  return (
    <div className="flex flex-1 flex-col px-4 pb-4">
      <h1 className="sr-only">Calendar</h1>
      {error && (
        <p className="pb-3 text-sm text-destructive" role="alert">
          {error.message}
        </p>
      )}
      {/* The wrapper stays mounted while the preference loads, so useWheelPaging finds it on the first render. */}
      <div
        ref={calendarRef}
        className="calendar h-[calc(100svh-5rem)] min-h-[36rem] max-md:h-[calc(100svh-6rem)] max-md:min-h-[28rem]"
      >
        {!isPreferencePending && (
          <DragAndDropCalendar
            popup
            resizable
            selectable="ignoreEvents"
            components={components}
            culture="en-US"
            date={date}
            dayPropGetter={getDayProps}
            draggableAccessor="isEditable"
            eventPropGetter={getAreaEventProps}
            events={events}
            formats={formats}
            length={dayCount}
            localizer={localizer}
            resizableAccessor="isEditable"
            scrollToTime={scrollToTime}
            slotPropGetter={getSlotProps}
            step={SLOT_MINUTES}
            timeslots={SLOTS_PER_HOUR}
            tooltipAccessor="title"
            view={view as View}
            views={VIEWS}
            onEventDrop={handleEventDrop}
            onEventResize={handleEventResize}
            onNavigate={setDate}
            onSelectEvent={handleSelectEvent}
            onSelectSlot={handleSelectSlot}
            onView={handleView}
          />
        )}
      </div>
      {popover?.kind === "newTask" && (
        <NewTaskPopover anchor={popover.anchor} schedule={popover.schedule} onClose={handleClosePopover} />
      )}
      {popover?.kind === "editTask" && (
        <EditTaskPopover
          anchor={popover.anchor}
          occurrenceStart={popover.occurrenceStart}
          task={popover.task}
          onClose={handleClosePopover}
        />
      )}
      {popover?.kind === "showTimeLog" && (
        <ShowTimeLogPopover anchor={popover.anchor} event={popover.event} onClose={handleClosePopover} />
      )}
      {popover?.kind === "newTimeLog" && (
        <TimeLogPopover anchor={popover.anchor} range={popover.range} onClose={handleClosePopover} />
      )}
    </div>
  );
};

export default Calendar;
