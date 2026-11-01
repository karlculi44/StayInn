import { useEffect, useState } from "react";

const TIME_ZONE = "Asia/Manila";

const timeFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  hour: "numeric",
  minute: "2-digit",
  second: "2-digit",
  hour12: true,
});

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
});

export default function LiveClock() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div
      aria-label="Current Philippine time"
      className="text-right leading-tight"
      role="timer"
    >
      <p className="text-sm font-semibold tabular-nums">
        {timeFormatter.format(now)}
      </p>
      <p className="text-xs text-muted">{dateFormatter.format(now)}</p>
    </div>
  );
}
