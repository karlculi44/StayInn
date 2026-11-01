import { Link } from "react-router-dom";
import { ButtonLink } from "./ui/Button";
import { ErrorState } from "./ui/States";
import ReservationStatus from "./ui/ReservationStatus";
import type { Reservation } from "../types/reservation";

type Props = {
  reservations: Reservation[];
  isLoading: boolean;
  error: string;
  onRetry: () => void;
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

const getNights = (checkIn: string, checkOut: string) =>
  Math.max(
    1,
    Math.round(
      (new Date(checkOut).getTime() - new Date(checkIn).getTime()) / MS_PER_DAY,
    ),
  );

function getUpcomingReservation(reservations: Reservation[]) {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  return reservations
    .filter(
      (r) =>
        r.status === "CONFIRMED" &&
        new Date(r.checkIn).getTime() >= startOfToday.getTime(),
    )
    .sort(
      (a, b) => new Date(a.checkIn).getTime() - new Date(b.checkIn).getTime(),
    )[0];
}

function getRecentReservations(reservations: Reservation[]) {
  return [...reservations]
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )
    .slice(0, 3);
}

function Skeleton({ rows }: { rows: number }) {
  return (
    <div className="animate-pulse space-y-3" aria-busy="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-5 rounded bg-sage/15" />
      ))}
    </div>
  );
}

function CardShell({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl bg-white p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-2xl">{title}</h2>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function CardError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="space-y-3">
      <ErrorState message={message} />
      <button
        type="button"
        onClick={onRetry}
        className="text-sm font-semibold text-sage"
      >
        Try again
      </button>
    </div>
  );
}

export default function DashboardReservationOverview({
  reservations,
  isLoading,
  error,
  onRetry,
}: Props) {
  const upcoming = getUpcomingReservation(reservations);
  const recent = getRecentReservations(reservations);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <CardShell title="Upcoming Reservation">
        {isLoading && <Skeleton rows={5} />}
        {!isLoading && error && <CardError message={error} onRetry={onRetry} />}
        {!isLoading && !error && !upcoming && (
          <div className="rounded-xl border border-dashed border-sage/30 p-6 text-center">
            <p className="font-display text-xl">No upcoming stays</p>
            <p className="mt-2 text-sm text-muted">
              You have no confirmed reservations coming up. Ready for your next
              getaway?
            </p>
            <div className="mt-4">
              <ButtonLink to="/rooms" variant="secondary">
                Browse Rooms
              </ButtonLink>
            </div>
          </div>
        )}
        {!isLoading && !error && upcoming && (
          <div>
            <ReservationStatus status={upcoming.status} />
            <h3 className="mt-2 font-display text-2xl">
              {upcoming.room.roomType.name} · Room {upcoming.room.roomNumber}
            </h3>
            <dl className="mt-3 space-y-1 text-sm text-muted">
              <div>
                Check-in:{" "}
                <span className="font-semibold text-ink">
                  {formatDate(upcoming.checkIn)}
                </span>
              </div>
              <div>
                Check-out:{" "}
                <span className="font-semibold text-ink">
                  {formatDate(upcoming.checkOut)}
                </span>
              </div>
              <div>
                Nights:{" "}
                <span className="font-semibold text-ink">
                  {getNights(upcoming.checkIn, upcoming.checkOut)}
                </span>
              </div>
              <div>
                Reference:{" "}
                <span className="font-semibold text-ink">
                  {upcoming.referenceId}
                </span>
              </div>
            </dl>
            <Link
              to={`/reservations/${upcoming.id}`}
              className="mt-4 inline-block text-sm font-semibold text-sage"
            >
              View Reservation →
            </Link>
          </div>
        )}
      </CardShell>

      <CardShell
        title="Recent Reservations"
        action={
          <Link
            to="/dashboard/reservations"
            className="text-sm font-semibold text-sage"
          >
            View All
          </Link>
        }
      >
        {isLoading && <Skeleton rows={6} />}
        {!isLoading && error && <CardError message={error} onRetry={onRetry} />}
        {!isLoading && !error && recent.length === 0 && (
          <div className="rounded-xl border border-dashed border-sage/30 p-6 text-center">
            <p className="font-display text-xl">No reservations yet</p>
            <p className="mt-2 text-sm text-muted">
              Your reservations will appear here after you book a stay.
            </p>
          </div>
        )}
        {!isLoading && !error && recent.length > 0 && (
          <ul className="space-y-3">
            {recent.map((r) => (
              <li key={r.id}>
                <Link
                  to={`/reservations/${r.id}`}
                  className="block rounded-xl border border-sage/20 p-4 transition hover:border-sage"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-semibold">
                      {r.room.roomType.name} · Room {r.room.roomNumber}
                    </p>
                    <ReservationStatus status={r.status} />
                  </div>
                  <p className="mt-1 text-sm text-muted">
                    Ref: {r.referenceId}
                  </p>
                  <p className="mt-1 text-sm text-muted">
                    {formatDate(r.checkIn)} – {formatDate(r.checkOut)}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardShell>
    </div>
  );
}
