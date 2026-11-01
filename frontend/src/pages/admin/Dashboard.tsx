import { useEffect, useState } from "react";
import {
  getDashboardStats,
  getMonthlyBookingTrends,
  type BookingTrendGranularity,
  type BookingTrendRange,
  type BookingTrendsResponse,
  type DashboardStats,
  type MonthlyBookingTrend,
} from "../../services/dashboard.service";
import { ErrorState } from "../../components/ui/States";
import AdminDashboardOverview from "../../components/AdminDashboardOverview";
import { adminRaisedSage } from "../../components/ui/adminButtonStyles";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type TooltipSnapshot = { name: string | number | undefined; count: number };

const TREND_RANGE_OPTIONS: { value: BookingTrendRange; label: string }[] = [
  { value: "7d", label: "Last 7 Days" },
  { value: "30d", label: "Last 30 Days" },
  { value: "90d", label: "Last 90 Days" },
  { value: "6m", label: "Last 6 Months" },
  { value: "12m", label: "Last 12 Months" },
  { value: "custom", label: "Custom Range" },
];

const TREND_TIME_ZONE = "Asia/Manila";

const getManilaToday = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: TREND_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

// Earliest allowed start for a given end date: the day after the same date 12 months earlier.
const getEarliestStart = (endDate: string) => {
  const [year, month, day] = endDate.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year - 1, month, 0)).getUTCDate();
  const date = new Date(
    Date.UTC(year - 1, month - 1, Math.min(day, lastDay) + 1),
  );
  return date.toISOString().slice(0, 10);
};

const formatDay = (date: string, withYear = false) =>
  new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    ...(withYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00.000Z`));

const formatTrendLabel = (
  trend: MonthlyBookingTrend,
  granularity: BookingTrendGranularity,
) => {
  if (granularity === "month") {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      year: "2-digit",
      timeZone: "UTC",
    }).format(new Date(`${trend.period}T00:00:00.000Z`));
  }

  return formatDay(trend.period);
};

const formatTrendTooltipLabel = (trend: MonthlyBookingTrend) =>
  trend.period === trend.periodEnd
    ? formatDay(trend.period, true)
    : `${formatDay(trend.period, true)} \u2013 ${formatDay(trend.periodEnd, true)}`;

    // Remembers the last hovered segment so its content stays rendered while fading out.
function ReservationTooltip({
  active,
  name,
  count,
  total,
}: {
  active: boolean;
  name: string | number | undefined;
  count: number | null;
  total: number;
}) {
  const [last, setLast] = useState<TooltipSnapshot | null>(null);
  const isVisible = active && count !== null;

  if (isVisible && (!last || last.name !== name || last.count !== count)) {
    setLast({ name, count });
  }

  const shown = isVisible ? { name, count } : last;

  if (!shown) {
    return null;
  }

  const percentage =
    total > 0 ? ((shown.count / total) * 100).toFixed(1) : "0.0";

  return (
    <div
      className="chart-tooltip-fade rounded-lg border border-sage/20 bg-white px-3 py-2 text-sm shadow-lg"
      style={{ opacity: isVisible ? 1 : 0 }}
    >
      <p className="font-semibold text-ink">{shown.name}</p>
      <p className="text-muted">
        {shown.count} {shown.count === 1 ? "reservation" : "reservations"} (
        {percentage}%)
      </p>
    </div>
  );
}

export default function AdminPage({ title = "Overview" }: { title?: string }) {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [trendResult, setTrendResult] = useState<BookingTrendsResponse | null>(
    null,
  );
  const [isMonthlyTrendsLoading, setIsMonthlyTrendsLoading] = useState(true);
  const [monthlyTrendsError, setMonthlyTrendsError] = useState("");
  const [trendRange, setTrendRange] = useState<BookingTrendRange>("30d");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [customApplied, setCustomApplied] = useState<{
    startDate: string;
    endDate: string;
  } | null>(null);
  const [customError, setCustomError] = useState("");
  const today = getManilaToday();
  const monthlyTrends = trendResult?.data ?? [];
  const [trendReloadKey, setTrendReloadKey] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchInitialStats = async () => {
      try {
        const data = await getDashboardStats();
        setStats(data);
      } catch {
        setError("Unable to load dashboard statistics.");
      } finally {
        setIsLoading(false);
      }
    };

    void fetchInitialStats();
  }, []);

  useEffect(() => {
    let cancelled = false;

    if (trendRange === "custom" && !customApplied) {
      return;
    }

    const loadMonthlyTrends = async () => {
      try {
        const data = await getMonthlyBookingTrends(
          trendRange,
          customApplied ?? undefined,
        );
        if (!cancelled) {
          setTrendResult(data);
        }
      } catch {
        if (!cancelled) {
          setMonthlyTrendsError("Unable to load booking trends.");
        }
      } finally {
        if (!cancelled) {
          setIsMonthlyTrendsLoading(false);
        }
      }
    };

    void loadMonthlyTrends();

    return () => {
      cancelled = true;
    };
  }, [trendRange, customApplied, trendReloadKey]);

  const changeTrendRange = (value: BookingTrendRange) => {
    setMonthlyTrendsError("");
    setCustomError("");
    if (value !== "custom") {
      setIsMonthlyTrendsLoading(true);
    }
    setTrendRange(value);
  };

  const applyCustomRange = () => {
    if (!customStart || !customEnd) {
      setCustomError("Select both a start and an end date.");
    } else if (customStart > customEnd) {
      setCustomError("Start date must not be after the end date.");
    } else if (customEnd > today) {
      setCustomError("Dates cannot be in the future.");
    } else if (customStart < getEarliestStart(customEnd)) {
      setCustomError("Date range cannot exceed 12 months.");
    } else {
      setCustomError("");
      setMonthlyTrendsError("");
      setIsMonthlyTrendsLoading(true);
      setCustomApplied({ startDate: customStart, endDate: customEnd });
    }
  };

  const refreshMonthlyTrends = () => {
    setMonthlyTrendsError("");
    setIsMonthlyTrendsLoading(true);
    setTrendReloadKey((key) => key + 1);
  };

  const refreshStats = async () => {
    setError("");
    if (stats === null) {
      setIsLoading(true);
    } else {
      setIsRefreshing(true);
    }

    try {
      const data = await getDashboardStats();
      setStats(data);
    } catch {
      setError("Unable to load dashboard statistics.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  const reservationStatusData = stats
    ? [
        {
          status: "PENDING",
          name: "Pending",
          count: stats.pendingReservations,
          color: "#D6A84F",
        },
        {
          status: "CONFIRMED",
          name: "Confirmed",
          count: stats.confirmedReservations,
          color: "#547A67",
        },
        {
          status: "CANCELLED",
          name: "Cancelled",
          count: stats.cancelledReservations,
          color: "#C7685A",
        },
        {
          status: "COMPLETED",
          name: "Completed",
          count: stats.completedReservations,
          color: "#7E8FA6",
        },
      ]
    : [];

  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">
        Admin workspace
      </p>

      <h1 className="mt-2 font-display text-4xl">{title}</h1>

      {isLoading && (
        <p className="mt-8 text-sm text-muted">Loading dashboard...</p>
      )}

      {error && (
        <div className="mt-8">
          <ErrorState message={error} />
          {!stats && (
            <button
              className={`mt-3 rounded-lg px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${adminRaisedSage}`}
              disabled={isLoading || isRefreshing}
              onClick={refreshStats}
              type="button"
            >
              Try again
            </button>
          )}
        </div>
      )}

      {!isLoading && stats && (
        <>
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl bg-white p-6">
              <p className="text-sm text-muted">Total reservations</p>

              <p className="mt-3 font-display text-4xl">
                {stats.totalReservations}
              </p>
            </div>

            <div className="rounded-2xl bg-white p-6">
              <p className="text-sm text-muted">Available rooms</p>

              <p className="mt-3 font-display text-4xl">
                {stats.availableRooms}
              </p>
            </div>

            <div className="rounded-2xl bg-white p-6">
              <p className="text-sm text-muted">Total rooms</p>

              <p className="mt-3 font-display text-4xl">{stats.totalRooms}</p>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="min-w-0 rounded-2xl bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl">
                    Reservation Status Distribution
                  </h2>
                  <p className="mt-1 text-sm text-muted">
                    {stats.totalReservations} total reservations
                  </p>
                </div>

                <button
                  className={`rounded-lg px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${adminRaisedSage}`}
                  disabled={isRefreshing || isLoading}
                  onClick={refreshStats}
                  type="button"
                >
                  {isRefreshing ? "Refreshing..." : "Refresh"}
                </button>
              </div>

              <div className="relative mt-4 h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={reservationStatusData}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="45%"
                      innerRadius={54}
                      outerRadius={92}
                      paddingAngle={2}
                    >
                      {reservationStatusData.map((entry) => (
                        <Cell key={entry.status} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      isAnimationActive={false}
                      allowEscapeViewBox={{ x: false, y: false }}
                      offset={12}
                      // Recharts hides the wrapper instantly when inactive; keep it
                      // visible so the content can fade out via opacity instead.
                      wrapperStyle={{
                        transition: "none",
                        visibility: "visible",
                        zIndex: 10,
                      }}
                      content={({ active, payload }) => (
                        <ReservationTooltip
                          active={Boolean(active)}
                          name={payload?.[0]?.name}
                          count={
                            payload?.[0] ? Number(payload[0].value ?? 0) : null
                          }
                          total={stats.totalReservations}
                        />
                      )}
                    />
                    <Legend
                      align="center"
                      formatter={(value) => {
                        const item = reservationStatusData.find(
                          (status) => status.name === value,
                        );

                        return (
                          <span className="text-xs text-muted">
                            {value}: {item?.count ?? 0}
                          </span>
                        );
                      }}
                      verticalAlign="bottom"
                      wrapperStyle={{ paddingTop: "12px" }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                {stats.totalReservations === 0 && (
                  <p className="pointer-events-none absolute inset-x-0 top-[38%] text-center text-sm text-muted">
                    No reservations yet
                  </p>
                )}
              </div>
            </section>

            <section className="min-w-0 rounded-2xl bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl">Booking Trends</h2>
                  <p className="mt-1 text-sm text-muted">
                    Reservations created per{" "}
                    {trendResult?.granularity ?? "day"}
                    {trendResult &&
                    !(trendRange === "custom" && !customApplied)
                      ? ` · ${formatDay(trendResult.startDate, true)} \u2013 ${formatDay(trendResult.endDate, true)} (Philippine Time)`
                      : " · Philippine Time"}
                  </p>
                </div>
                <div className="flex flex-wrap items-end gap-2">
                  <Select
                    value={trendRange}
                    onValueChange={(value) =>
                      changeTrendRange(value as BookingTrendRange)
                    }
                  >
                    <SelectTrigger
                      aria-label="Booking trend date range"
                      className="w-44"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TREND_RANGE_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {trendRange === "custom" && (
                <div className="mt-4">
                  <div className="flex flex-wrap items-end gap-3">
                    <div>
                      <label
                        htmlFor="trend-start-date"
                        className="text-xs font-medium text-muted"
                      >
                        Start date
                      </label>
                      <input
                        id="trend-start-date"
                        type="date"
                        max={customEnd || today}
                        min={customEnd ? getEarliestStart(customEnd) : undefined}
                        value={customStart}
                        onChange={(event) => setCustomStart(event.target.value)}
                        className="mt-1 block rounded-xl border px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="trend-end-date"
                        className="text-xs font-medium text-muted"
                      >
                        End date
                      </label>
                      <input
                        id="trend-end-date"
                        type="date"
                        max={today}
                        min={customStart || undefined}
                        value={customEnd}
                        onChange={(event) => setCustomEnd(event.target.value)}
                        className="mt-1 block rounded-xl border px-3 py-2 text-sm"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={applyCustomRange}
                      className={`rounded-lg px-4 py-2 text-sm font-semibold ${adminRaisedSage}`}
                    >
                      Apply
                    </button>
                  </div>
                  {customError && (
                    <p role="alert" className="mt-2 text-sm text-red-700">
                      {customError}
                    </p>
                  )}
                  <p className="mt-2 text-xs text-muted">
                    Up to 12 months, no future dates.
                  </p>
                </div>
              )}

              <div className="relative mt-4 h-80 w-full">
                {trendRange === "custom" && !customApplied ? (
                  <p className="flex h-full items-center justify-center text-sm text-muted">
                    Choose a start and end date, then apply.
                  </p>
                ) : isMonthlyTrendsLoading ? (
                  <p className="flex h-full items-center justify-center text-sm text-muted">
                    Loading booking trends...
                  </p>
                ) : monthlyTrendsError ? (
                  <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
                    <p role="alert" className="text-sm text-red-700">
                      {monthlyTrendsError}
                    </p>
                    <button
                      type="button"
                      onClick={refreshMonthlyTrends}
                      className={`rounded-lg px-4 py-2 text-sm font-semibold ${adminRaisedSage}`}
                    >
                      Try again
                    </button>
                  </div>
                ) : (
                  <>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={monthlyTrends}
                        margin={{ top: 12, right: 8, left: -16, bottom: 16 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke="var(--app-chart-grid)"
                        />
                        <XAxis
                          dataKey="period"
                          tickFormatter={(period: string) => {
                            const trend = monthlyTrends.find(
                              (entry) => entry.period === period,
                            );
                            return trend && trendResult
                              ? formatTrendLabel(trend, trendResult.granularity)
                              : period;
                          }}
                          angle={-45}
                          textAnchor="end"
                          interval="preserveStartEnd"
                          minTickGap={8}
                          height={56}
                          tick={{
                            fill: "var(--app-chart-muted)",
                            fontSize: 11,
                          }}
                          axisLine={{ stroke: "var(--app-chart-grid)" }}
                          tickLine={false}
                        />
                        <YAxis
                          allowDecimals={false}
                          width={36}
                          tick={{
                            fill: "var(--app-chart-muted)",
                            fontSize: 12,
                          }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          labelFormatter={(label) => {
                            const trend = monthlyTrends.find(
                              (entry) => entry.period === label,
                            );
                            return trend
                              ? formatTrendTooltipLabel(trend)
                              : String(label);
                          }}
                          formatter={(value) => [
                            `${value} ${Number(value) === 1 ? "reservation" : "reservations"}`,
                            "Created",
                          ]}
                          contentStyle={{
                            borderRadius: 8,
                            borderColor: "var(--app-border)",
                            backgroundColor: "var(--app-surface)",
                            boxShadow: "0 4px 12px rgb(0 0 0 / 0.1)",
                          }}
                          labelStyle={{
                            color: "var(--app-ink)",
                            fontWeight: 600,
                          }}
                          itemStyle={{ color: "var(--app-muted)" }}
                        />
                        <Bar
                          dataKey="reservationCount"
                          name="Reservations"
                          fill="var(--app-chart-bar)"
                          radius={[5, 5, 0, 0]}
                          maxBarSize={36}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                    {monthlyTrends.length === 0 ||
                    monthlyTrends.every(
                      (entry) => entry.reservationCount === 0,
                    ) ? (
                      <p className="pointer-events-none absolute inset-x-0 top-[42%] text-center text-sm text-muted">
                        No booking activity in this period
                      </p>
                    ) : null}
                  </>
                )}
              </div>
            </section>
          </div>

          <AdminDashboardOverview />
        </>
      )}
    </div>
  );
}
