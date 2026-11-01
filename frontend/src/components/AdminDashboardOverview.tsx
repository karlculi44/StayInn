import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ReservationStatus from "./ui/ReservationStatus";
import { ErrorState } from "./ui/States";
import {
  getDashboardOverview,
  type DashboardOverview,
  type OverviewReservation,
} from "../services/dashboard.service";

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

const formatSubmitted = (value: string) =>
  new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

const guestName = (user: { firstName: string; lastName: string } | null) =>
  user ? `${user.firstName} ${user.lastName}` : "Deleted guest";

function Skeleton() {
  return (
    <div className="animate-pulse space-y-3" aria-busy="true">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="h-12 rounded-lg bg-sage/15" />
      ))}
    </div>
  );
}

function Section({
  title,
  subtitle,
  action,
  isLoading,
  error,
  onRetry,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  isLoading: boolean;
  error: string;
  onRetry: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-2xl bg-white p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl">{title}</h2>
          {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className="mt-4">
        {isLoading ? (
          <Skeleton />
        ) : error ? (
          <div className="space-y-2">
            <ErrorState message={error} />
            <button
              type="button"
              onClick={onRetry}
              className="text-sm font-semibold text-sage"
            >
              Try again
            </button>
          </div>
        ) : (
          children
        )}
      </div>
    </section>
  );
}

function Empty({ message }: { message: string }) {
  return (
    <p className="rounded-xl border border-dashed border-sage/30 p-5 text-center text-sm text-muted">
      {message}
    </p>
  );
}

const rowClass =
  "block rounded-xl border border-sage/20 p-3 transition hover:border-sage";

function ReservationRow({
  reservation,
  showStatus,
}: {
  reservation: OverviewReservation;
  showStatus: boolean;
}) {
  return (
    <Link to={`/admin/reservations/${reservation.id}`} className={rowClass}>
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 truncate text-sm font-semibold">
          {reservation.referenceId} · {guestName(reservation.user)}
        </p>
        {showStatus && <ReservationStatus status={reservation.status} />}
      </div>
      <p className="mt-1 text-xs text-muted">
        Room {reservation.room.roomNumber} · {reservation.room.roomType.name}
      </p>
      <p className="mt-1 text-xs text-muted">
        {formatDate(reservation.checkIn)} – {formatDate(reservation.checkOut)}
      </p>
    </Link>
  );
}

export default function AdminDashboardOverview() {
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const result = await getDashboardOverview();
        if (!cancelled) {
          setData(result);
        }
      } catch {
        if (!cancelled) {
          setError("Unable to load this section.");
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const retry = useCallback(() => {
    setError("");
    setIsLoading(true);
    setReloadKey((key) => key + 1);
  }, []);

  const shared = { isLoading, error, onRetry: retry };

  const pendingItems = data
    ? [
        ...data.pendingReservations.map((r) => ({
          key: `res-${r.id}`,
          reservationId: r.id,
          reference: r.referenceId,
          guest: guestName(r.user),
          label: "Pending reservation",
          submittedAt: r.createdAt,
        })),
        ...data.pendingRequests.map((r) => ({
          key: `req-${r.id}`,
          reservationId: r.reservation.id,
          reference: r.reservation.referenceId,
          guest: guestName(r.guest),
          label: r.type === "EDIT" ? "Edit request" : "Cancellation request",
          submittedAt: r.createdAt,
        })),
      ].sort(
        (a, b) =>
          new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime(),
      )
    : [];
  const pendingTotal = data
    ? data.pendingReservationCount + data.pendingRequestCount
    : 0;

  return (
    <div className="mt-6 space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Section
          title="Recent Reservations"
          subtitle="Latest 5 created"
          action={
            <Link
              to="/admin/reservations"
              className="text-sm font-semibold text-sage"
            >
              View All
            </Link>
          }
          {...shared}
        >
          {data && data.recentReservations.length === 0 ? (
            <Empty message="No reservations yet." />
          ) : (
            <div className="space-y-2">
              {data?.recentReservations.map((r) => (
                <ReservationRow key={r.id} reservation={r} showStatus />
              ))}
            </div>
          )}
        </Section>

        <Section
          title="Upcoming Check-ins"
          subtitle="Next confirmed arrivals"
          {...shared}
        >
          {data && data.upcomingCheckIns.length === 0 ? (
            <Empty message="No upcoming confirmed check-ins." />
          ) : (
            <div className="space-y-2">
              {data?.upcomingCheckIns.map((r) => (
                <ReservationRow key={r.id} reservation={r} showStatus={false} />
              ))}
            </div>
          )}
        </Section>
      </div>

      <Section
        title="Pending Reservations & Requests"
        subtitle={
          data
            ? `${pendingTotal} awaiting review${
                pendingItems.length < pendingTotal
                  ? ` · showing oldest ${pendingItems.length}`
                  : ""
              }`
            : undefined
        }
        {...shared}
      >
        {data && pendingItems.length === 0 ? (
          <Empty message="Nothing needs your attention right now." />
        ) : (
          <div className="grid gap-2 md:grid-cols-2">
            {pendingItems.map((item) => (
              <Link
                key={item.key}
                to={`/admin/reservations/${item.reservationId}`}
                className={rowClass}
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 truncate text-sm font-semibold">
                    {item.reference} · {item.guest}
                  </p>
                  <span className="shrink-0 rounded-full bg-yellow-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-yellow-700">
                    {item.label}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted">
                  Submitted {formatSubmitted(item.submittedAt)}
                </p>
              </Link>
            ))}
          </div>
        )}
      </Section>
    </div>
  );
}
