import { useMemo, useRef, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import interactionPlugin, {
  type DateClickArg,
} from "@fullcalendar/interaction";
import type {
  DatesSetArg,
  EventClickArg,
  EventInput,
} from "@fullcalendar/core";
import { getRoomAvailabilityCalendar } from "../../services/room.service";
import type { RoomAvailabilityCalendar } from "../../types/room-availability";
import { Button } from "./Button";
import { ErrorState, Loading } from "./States";

type Props = {
  roomId: string;
  roomNumber: string;
  roomType: string;
  onDateRangeSelected: (checkIn: string, checkOut: string) => void;
};

type VisibleRange = {
  start: string;
  end: string;
  key: string;
};

const getTodayDate = () => {
  const today = new Date();
  return new Date(today.getTime() - today.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10);
};

const formatDate = (value: string) =>
  new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00.000Z`));

export default function GuestRoomAvailabilityCalendar({
  roomId,
  roomNumber,
  roomType,
  onDateRangeSelected,
}: Props) {
  const [visibleRange, setVisibleRange] = useState<VisibleRange | null>(null);
  const [availabilityByRange, setAvailabilityByRange] = useState<
    Record<string, RoomAvailabilityCalendar>
  >({});
  const [loadingKey, setLoadingKey] = useState("");
  const [failedKey, setFailedKey] = useState("");
  const [selectionStart, setSelectionStart] = useState("");
  const [selectedRange, setSelectedRange] = useState<{
    start: string;
    end: string;
  } | null>(null);
  const [selectionMessage, setSelectionMessage] = useState(
    "Choose a check-in date, then a checkout date.",
  );
  const requestId = useRef(0);

  const loadRange = (range: VisibleRange) => {
    const currentRequestId = ++requestId.current;
    setLoadingKey(range.key);
    setFailedKey("");

    void getRoomAvailabilityCalendar(roomId, range.start, range.end)
      .then((data) => {
        setAvailabilityByRange((current) => ({
          ...current,
          [range.key]: data,
        }));
      })
      .catch(() => {
        if (currentRequestId === requestId.current) {
          setFailedKey(range.key);
        }
      })
      .finally(() => {
        if (currentRequestId === requestId.current) {
          setLoadingKey("");
        }
      });
  };

  const handleDatesSet = ({ startStr, endStr }: DatesSetArg) => {
    const start = startStr.slice(0, 10);
    const end = endStr.slice(0, 10);
    const range = { start, end, key: `${roomId}:${start}:${end}` };
    setVisibleRange(range);
    if (!availabilityByRange[range.key] && loadingKey !== range.key) {
      loadRange(range);
    }
  };

  const occupiedRanges = useMemo(
    () =>
      Object.values(availabilityByRange).flatMap(
        ({ occupiedDates }) => occupiedDates,
      ),
    [availabilityByRange],
  );
  const currentAvailability = visibleRange
    ? availabilityByRange[visibleRange.key]
    : undefined;
  const isLoading =
    visibleRange !== null && loadingKey === visibleRange.key;
  const loadError =
    visibleRange !== null && failedKey === visibleRange.key;

  const events = useMemo<EventInput[]>(() => {
    const occupiedEvents = (currentAvailability?.occupiedDates ?? []).map(
      ({ start, end }, index) => ({
        id: `occupied-${index}`,
        title: "Occupied",
        start,
        end,
        allDay: true,
        display: "block",
        backgroundColor: "var(--app-status-danger-bg)",
        borderColor: "var(--app-status-danger-text)",
        textColor: "var(--app-status-danger-text)",
      }),
    );

    if (!selectedRange) {
      return occupiedEvents;
    }

    return [
      ...occupiedEvents,
      {
        id: "selected-stay",
        title: "Your stay",
        start: selectedRange.start,
        end: selectedRange.end,
        allDay: true,
        display: "block",
        backgroundColor: "var(--app-sage-surface)",
        borderColor: "var(--app-sage-surface)",
        textColor: "#ffffff",
      },
    ];
  }, [currentAvailability, selectedRange]);

  const isOccupied = (date: string) =>
    occupiedRanges.some((range) => range.start <= date && date < range.end);

  const hasCoverage = (start: string, end: string) => {
    const cachedRanges = Object.keys(availabilityByRange)
      .filter((key) => key.startsWith(`${roomId}:`))
      .map((key) => {
        const [, rangeStart, rangeEnd] = key.split(":");
        return { start: rangeStart, end: rangeEnd };
      })
      .sort((first, second) => first.start.localeCompare(second.start));

    let coveredUntil = start;
    for (const range of cachedRanges) {
      if (range.start <= coveredUntil && range.end > coveredUntil) {
        coveredUntil = range.end;
        if (coveredUntil >= end) {
          return true;
        }
      }
    }
    return false;
  };

  const handleDateClick = ({ dateStr }: DateClickArg) => {
    if (isLoading || loadError) {
      setSelectionMessage("Wait for this month's availability to load first.");
      return;
    }

    const clickedDate = dateStr.slice(0, 10);
    if (clickedDate < getTodayDate()) {
      setSelectionMessage("Choose a check-in date that is today or later.");
      return;
    }

    if (!selectionStart || selectedRange) {
      if (isOccupied(clickedDate)) {
        setSelectionMessage(
          "That date is occupied. Choose another check-in date.",
        );
        return;
      }

      setSelectionStart(clickedDate);
      setSelectedRange(null);
      onDateRangeSelected("", "");
      setSelectionMessage(
        `Check-in: ${formatDate(clickedDate)}. Now choose your checkout date.`,
      );
      return;
    }

    if (clickedDate <= selectionStart) {
      if (isOccupied(clickedDate)) {
        setSelectionMessage(
          "That date is occupied. Choose another check-in date.",
        );
        return;
      }

      setSelectionStart(clickedDate);
      setSelectionMessage(
        `Check-in: ${formatDate(clickedDate)}. Now choose your checkout date.`,
      );
      return;
    }

    if (!hasCoverage(selectionStart, clickedDate)) {
      setSelectionMessage(
        "Navigate through the months between your dates to load their availability.",
      );
      return;
    }

    const overlaps = occupiedRanges.some(
      (range) => selectionStart < range.end && clickedDate > range.start,
    );
    if (overlaps) {
      setSelectionMessage(
        "Those dates include an occupied night. Choose another checkout date.",
      );
      return;
    }

    setSelectedRange({ start: selectionStart, end: clickedDate });
    onDateRangeSelected(selectionStart, clickedDate);
    setSelectionMessage(
      `Selected stay: ${formatDate(selectionStart)} to ${formatDate(clickedDate)}. Checkout is not an occupied night.`,
    );
  };

  const handleEventClick = ({ event }: EventClickArg) => {
    if (event.id.startsWith("occupied-")) {
      setSelectionMessage(
        "That date is occupied. Choose another check-in date or stay range.",
      );
    }
  };

  const clearSelection = () => {
    setSelectionStart("");
    setSelectedRange(null);
    onDateRangeSelected("", "");
    setSelectionMessage("Choose a check-in date, then a checkout date.");
  };

  return (
    <section
      id="room-availability-calendar"
      aria-labelledby="room-availability-title"
      className="scroll-mt-6 space-y-5 rounded-2xl bg-white p-5 sm:p-7"
    >
      <div>
        <h2
          id="room-availability-title"
          className="font-display text-2xl text-ink"
        >
          Check availability
        </h2>
        <p className="mt-1 text-sm text-muted">
          Room {roomNumber} · {roomType}. Select a check-in and checkout date;
          occupied nights are shown below.
        </p>
      </div>

      <div
        aria-label="Availability legend"
        className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink"
      >
        <span className="inline-flex items-center gap-2">
          <span
            aria-hidden="true"
            className="size-3 rounded-sm bg-red-100 ring-1 ring-red-700"
          />
          Occupied
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            aria-hidden="true"
            className="size-3 rounded-sm bg-sage"
          />
          Your selected stay
        </span>
        <span>Unmarked dates are available to request.</span>
      </div>

      <div className="stayinn-calendar min-h-96 overflow-x-auto">
        <FullCalendar
          plugins={[dayGridPlugin, interactionPlugin]}
          initialView="dayGridMonth"
          headerToolbar={{
            left: "prev,next today",
            center: "title",
            right: "",
          }}
          buttonText={{ today: "Today" }}
          datesSet={handleDatesSet}
          dateClick={handleDateClick}
          eventClick={handleEventClick}
          events={events}
          validRange={{ start: getTodayDate() }}
          height="auto"
          fixedWeekCount={false}
          dayMaxEventRows={2}
          dayHeaderFormat={{ weekday: "short" }}
          eventDisplay="block"
          eventOrder="start"
          handleWindowResize
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p
          aria-live="polite"
          className={`min-h-6 text-sm ${
            selectionMessage.startsWith("Those dates") ||
            selectionMessage.startsWith("That date") ||
            selectionMessage.startsWith("Navigate")
              ? "text-red-700"
              : "text-muted"
          }`}
        >
          {selectionMessage}
        </p>
        {(selectionStart || selectedRange) && (
          <div className="flex flex-wrap gap-2">
            {selectedRange && (
              <a
                href="#room-booking-form"
                className="inline-flex items-center justify-center rounded-full bg-sage px-5 py-2.5 text-sm font-semibold text-white hover:bg-sage-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage"
              >
                Continue to booking
              </a>
            )}
            <Button type="button" variant="secondary" onClick={clearSelection}>
              Clear selected dates
            </Button>
          </div>
        )}
      </div>

      {isLoading && <Loading label="Loading room availability..." />}
      {loadError && visibleRange && (
        <div className="space-y-3">
          <ErrorState message="Unable to load availability for this month." />
          <Button
            type="button"
            variant="secondary"
            onClick={() => loadRange(visibleRange)}
          >
            Try again
          </Button>
        </div>
      )}
      {!isLoading &&
        !loadError &&
        currentAvailability?.occupiedDates.length === 0 && (
          <p className="text-sm text-muted">
            No occupied dates in this month. Availability is confirmed again
            when you check your dates and submit your reservation.
          </p>
        )}
    </section>
  );
}
