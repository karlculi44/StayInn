import type { ReservationStatus } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { createNotification } from "./notificationCreation.js";

const AUTO_STATUS_BATCH_SIZE = 100;

const AUTO_TRANSITIONS = {
  PENDING: "CANCELLED",
  CONFIRMED: "COMPLETED",
} as const satisfies Partial<Record<ReservationStatus, ReservationStatus>>;

type AutoStatusResult = { cancelled: number; completed: number; failed: number };

let isRunning = false;

const processReservation = async (
  reservationId: string,
  now: Date,
): Promise<"CANCELLED" | "COMPLETED" | null> =>
  prisma.$transaction(async (tx) => {
    // SKIP LOCKED lets overlapping runs (or other instances) pass over rows already being handled.
    const locked = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id"
      FROM "Reservation"
      WHERE "id" = ${reservationId}
        AND "status" IN ('PENDING', 'CONFIRMED')
        AND "checkOut" <= ${now}
      FOR UPDATE SKIP LOCKED
    `;

    if (locked.length === 0) {
      return null;
    }

    const reservation = await tx.reservation.findUnique({
      where: { id: reservationId },
    });

    if (
      !reservation ||
      reservation.checkOut > now ||
      (reservation.status !== "PENDING" && reservation.status !== "CONFIRMED")
    ) {
      return null;
    }

    const newStatus = AUTO_TRANSITIONS[reservation.status];

    await tx.reservation.update({
      where: { id: reservation.id },
      data: { status: newStatus },
    });

    const cancelled = newStatus === "CANCELLED";

    await tx.reservationHistory.create({
      data: {
        reservationId: reservation.id,
        actorId: null,
        action: newStatus,
        description: cancelled
          ? "Your reservation was automatically cancelled because the check-out date passed without confirmation."
          : "Your stay was automatically marked as completed after the check-out date passed.",
        oldValues: { status: reservation.status },
        newValues: { status: newStatus },
        visibility: "GUEST_VISIBLE",
      },
    });

    if (reservation.userId) {
      await createNotification(tx, {
        type: "RESERVATION_STATUS_UPDATED",
        title: cancelled
          ? "Reservation automatically cancelled"
          : "Reservation automatically completed",
        message: cancelled
          ? `Your reservation ${reservation.referenceId} was automatically cancelled because it was not confirmed before the check-out date.`
          : `Your reservation ${reservation.referenceId} was automatically marked as completed.`,
        referenceId: reservation.id,
        referenceType: "RESERVATION",
        recipientIds: [reservation.userId],
      });
    }

    return newStatus;
  });

export const processExpiredReservations = async (
  now: Date = new Date(),
): Promise<AutoStatusResult> => {
  const result: AutoStatusResult = { cancelled: 0, completed: 0, failed: 0 };

  if (isRunning) {
    return result;
  }

  isRunning = true;

  try {
    let cursor: string | undefined;

    for (;;) {
      const batch = await prisma.reservation.findMany({
        where: {
          status: { in: ["PENDING", "CONFIRMED"] },
          checkOut: { lte: now },
        },
        select: { id: true },
        orderBy: { id: "asc" },
        take: AUTO_STATUS_BATCH_SIZE,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      });

      if (batch.length === 0) {
        break;
      }

      for (const { id } of batch) {
        try {
          const outcome = await processReservation(id, now);
          if (outcome === "CANCELLED") result.cancelled += 1;
          if (outcome === "COMPLETED") result.completed += 1;
        } catch (error) {
          result.failed += 1;
          console.error(`Auto status update failed for reservation ${id}:`, error);
        }
      }

      if (batch.length < AUTO_STATUS_BATCH_SIZE) {
        break;
      }

      cursor = batch[batch.length - 1]!.id;
    }
  } finally {
    isRunning = false;
  }

  if (result.cancelled || result.completed || result.failed) {
    console.log(
      `Auto reservation status update: ${result.cancelled} cancelled, ${result.completed} completed, ${result.failed} failed`,
    );
  }

  return result;
};
