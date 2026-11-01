import type { Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { asyncHandler } from "../utils/asyncHandler.js";
import { prisma } from "../lib/prisma.js";

export const getRoomStatusHistory = asyncHandler(
  async (_req: Request, res: Response) => {
    const history = await prisma.roomStatusHistory.findMany({
      select: {
        id: true,
        previousStatus: true,
        newStatus: true,
        reason: true,
        createdAt: true,
        room: {
          select: {
            id: true,
            roomNumber: true,
          },
        },
        admin: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    res.json(history);
  },
);

export const getDashboardStats = asyncHandler(
  async (req: Request, res: Response) => {
    const [
      totalUsers,
      totalRooms,
      availableRooms,
      totalReservations,
      pendingReservations,
      confirmedReservations,
      completedReservations,
      cancelledReservations,
    ] = await Promise.all([
      prisma.user.count(),

      prisma.room.count(),

      prisma.room.count({
        where: {
          status: "AVAILABLE",
        },
      }),

      prisma.reservation.count(),

      prisma.reservation.count({
        where: {
          status: "PENDING",
        },
      }),

      prisma.reservation.count({
        where: {
          status: "CONFIRMED",
        },
      }),

      prisma.reservation.count({
        where: {
          status: "COMPLETED",
        },
      }),

      prisma.reservation.count({
        where: {
          status: "CANCELLED",
        },
      }),
    ]);

    res.json({
      totalUsers,
      totalRooms,
      availableRooms,
      totalReservations,
      pendingReservations,
      confirmedReservations,
      completedReservations,
      cancelledReservations,
    });
  },
);

const overviewReservationSelect = {
  id: true,
  referenceId: true,
  checkIn: true,
  checkOut: true,
  status: true,
  createdAt: true,
  user: { select: { id: true, firstName: true, lastName: true } },
  room: {
    select: {
      id: true,
      roomNumber: true,
      roomType: { select: { name: true } },
    },
  },
} satisfies Prisma.ReservationSelect;

const OVERVIEW_PENDING_LIMIT = 10;
const OVERVIEW_UPCOMING_LIMIT = 8;

export const getDashboardOverview = asyncHandler(
  async (_req: Request, res: Response) => {
    const startOfToday = new Date();
    startOfToday.setUTCHours(0, 0, 0, 0);

    const pendingRequestWhere = { status: "PENDING" } as const;

    const [
      recentReservations,
      pendingReservations,
      pendingReservationCount,
      pendingRequests,
      pendingRequestCount,
      upcomingCheckIns,
    ] = await Promise.all([
      prisma.reservation.findMany({
        select: overviewReservationSelect,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 5,
      }),
      prisma.reservation.findMany({
        where: { status: "PENDING" },
        select: overviewReservationSelect,
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        take: OVERVIEW_PENDING_LIMIT,
      }),
      prisma.reservation.count({ where: { status: "PENDING" } }),
      prisma.reservationRequest.findMany({
        where: pendingRequestWhere,
        select: {
          id: true,
          type: true,
          createdAt: true,
          reservation: { select: { id: true, referenceId: true } },
          guest: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        take: OVERVIEW_PENDING_LIMIT,
      }),
      prisma.reservationRequest.count({ where: pendingRequestWhere }),
      prisma.reservation.findMany({
        where: { status: "CONFIRMED", checkIn: { gte: startOfToday } },
        select: overviewReservationSelect,
        orderBy: [{ checkIn: "asc" }, { id: "asc" }],
        take: OVERVIEW_UPCOMING_LIMIT,
      }),
    ]);

    res.json({
      recentReservations,
      pendingReservations,
      pendingReservationCount,
      pendingRequests,
      pendingRequestCount,
      upcomingCheckIns,
    });
  },
);

const TREND_TIME_ZONE = "Asia/Manila";
const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DAILY_MAX_DAYS = 31;
const WEEKLY_MAX_DAYS = 186;

// Whitelisted SQL fragments only; never built from user input.
const TREND_GRANULARITIES = {
  day: { unit: "day", step: "1 day" },
  week: { unit: "week", step: "1 week" },
  month: { unit: "month", step: "1 month" },
} as const;

type TrendGranularity = keyof typeof TREND_GRANULARITIES;

const formatDateKey = (date: Date) => date.toISOString().slice(0, 10);

const parseDateKey = (value: string) => {
  if (!DATE_PATTERN.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || formatDateKey(date) !== value
    ? null
    : date;
};

const addDays = (date: Date, days: number) =>
  new Date(date.getTime() + days * DAY_MS);

// Calendar-month arithmetic that clamps to the end of shorter months.
const addMonths = (date: Date, months: number) => {
  const target = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1),
  );
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(date.getUTCDate(), lastDay));
  return target;
};

const getManilaToday = () =>
  parseDateKey(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: TREND_TIME_ZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date()),
  ) as Date;

const TREND_PRESETS = {
  "7d": (today: Date) => addDays(today, -6),
  "30d": (today: Date) => addDays(today, -29),
  "90d": (today: Date) => addDays(today, -89),
  "6m": (today: Date) => addDays(addMonths(today, -6), 1),
  "12m": (today: Date) => addDays(addMonths(today, -12), 1),
} as const;

export const getMonthlyBookingTrends = asyncHandler(
  async (req: Request, res: Response) => {
    const rangeParam =
      typeof req.query.range === "string" ? req.query.range : "30d";
    const today = getManilaToday();
    let start: Date;
    let end: Date;

    if (rangeParam === "custom") {
      const startParam = req.query.startDate;
      const endParam = req.query.endDate;
      const parsedStart =
        typeof startParam === "string" ? parseDateKey(startParam) : null;
      const parsedEnd =
        typeof endParam === "string" ? parseDateKey(endParam) : null;

      if (!parsedStart || !parsedEnd) {
        res
          .status(400)
          .json({ message: "startDate and endDate must be valid YYYY-MM-DD dates" });
        return;
      }
      if (parsedStart > parsedEnd) {
        res.status(400).json({ message: "startDate must not be after endDate" });
        return;
      }
      if (parsedEnd > today) {
        res.status(400).json({ message: "Dates cannot be in the future" });
        return;
      }
      if (parsedStart <= addMonths(parsedEnd, -12)) {
        res
          .status(400)
          .json({ message: "Date range cannot exceed 12 months" });
        return;
      }

      start = parsedStart;
      end = parsedEnd;
    } else if (Object.hasOwn(TREND_PRESETS, rangeParam)) {
      end = today;
      start = TREND_PRESETS[rangeParam as keyof typeof TREND_PRESETS](today);
    } else {
      res.status(400).json({ message: "Invalid range" });
      return;
    }

    const days = Math.round((end.getTime() - start.getTime()) / DAY_MS) + 1;
    const granularity: TrendGranularity =
      days <= DAILY_MAX_DAYS
        ? "day"
        : days <= WEEKLY_MAX_DAYS
          ? "week"
          : "month";
    const config = TREND_GRANULARITIES[granularity];
    const startKey = formatDateKey(start);
    const endKey = formatDateKey(end);

    // createdAt is stored as UTC; bucket and filter on Manila local time.
    const data = await prisma.$queryRaw<
      { period: string; periodEnd: string; reservationCount: number }[]
    >(Prisma.sql`
      WITH bounds AS (
        SELECT ${startKey}::timestamp AS range_start,
               ${endKey}::timestamp + INTERVAL '1 day' AS range_end
      ),
      buckets AS (
        SELECT
          GREATEST(bucket_start, range_start) AS bucket_start,
          LEAST(
            bucket_start + INTERVAL '${Prisma.raw(config.step)}',
            range_end
          ) AS bucket_end
        FROM bounds,
        generate_series(
          date_trunc('${Prisma.raw(config.unit)}', range_start),
          range_end - INTERVAL '1 day',
          INTERVAL '${Prisma.raw(config.step)}'
        ) AS bucket_start
      )
      SELECT
        to_char(buckets.bucket_start, 'YYYY-MM-DD') AS period,
        to_char(buckets.bucket_end - INTERVAL '1 day', 'YYYY-MM-DD') AS "periodEnd",
        COUNT(reservation.id)::int AS "reservationCount"
      FROM buckets
      LEFT JOIN "Reservation" AS reservation
        ON (reservation."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE ${TREND_TIME_ZONE}) >= buckets.bucket_start
        AND (reservation."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE ${TREND_TIME_ZONE}) < buckets.bucket_end
      GROUP BY buckets.bucket_start, buckets.bucket_end
      ORDER BY buckets.bucket_start
    `);

    res.json({
      range: rangeParam,
      timeZone: TREND_TIME_ZONE,
      startDate: startKey,
      endDate: endKey,
      granularity,
      data,
    });
  },
);
