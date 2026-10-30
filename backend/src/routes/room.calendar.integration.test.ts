import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import app from "../app.js";
import { prisma } from "../lib/prisma.js";
import { generateReservationReferenceId } from "../utils/reservationReference.js";

const dateOnly = (daysFromToday: number) => {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() + daysFromToday);
  return date.toISOString().slice(0, 10);
};

const atNoonUtc = (date: string) => new Date(`${date}T12:00:00.000Z`);

describe("GET /api/rooms/:id/availability-calendar", () => {
  let roomTypeId = "";
  let roomTypeName = "";
  let guestId = "";
  let roomIds: string[] = [];
  let reservationIds: string[] = [];
  let reservationReferenceIds: string[] = [];
  let availableRoomId = "";
  let maintenanceRoomId = "";
  let inactiveRoomId = "";
  let start = "";
  let end = "";

  beforeAll(async () => {
    start = dateOnly(45);
    end = dateOnly(75);

    roomTypeName = `Calendar Test ${randomUUID()}`;
    const roomType = await prisma.roomType.create({
      data: {
        name: roomTypeName,
        description: "Temporary room type for calendar tests",
        capacity: 2,
        pricePerNight: 100,
      },
    });
    roomTypeId = roomType.id;

    const guest = await prisma.user.create({
      data: {
        firstName: "Calendar",
        lastName: "Guest",
        email: `calendar-${randomUUID()}@example.com`,
        password: "test-password-hash",
      },
    });
    guestId = guest.id;

    const rooms = await Promise.all(
      [
        ["AVAILABLE", "AVAILABLE"],
        ["MAINTENANCE", "MAINTENANCE"],
        ["INACTIVE", "INACTIVE"],
      ].map(([label, status]) =>
        prisma.room.create({
          data: {
            roomNumber: `CT-${label}-${randomUUID().slice(0, 8)}`,
            roomTypeId,
            status: status as "AVAILABLE" | "MAINTENANCE" | "INACTIVE",
          },
        }),
      ),
    );
    [availableRoomId, maintenanceRoomId, inactiveRoomId] = rooms.map(
      ({ id }) => id,
    );
    roomIds = rooms.map(({ id }) => id);

    const bookings = [
      {
        status: "PENDING" as const,
        checkIn: dateOnly(47),
        checkOut: dateOnly(50),
      },
      {
        status: "CONFIRMED" as const,
        checkIn: dateOnly(52),
        checkOut: dateOnly(55),
      },
      {
        status: "CANCELLED" as const,
        checkIn: dateOnly(57),
        checkOut: dateOnly(59),
      },
      {
        status: "COMPLETED" as const,
        checkIn: dateOnly(61),
        checkOut: dateOnly(63),
      },
      {
        status: "CONFIRMED" as const,
        checkIn: dateOnly(43),
        checkOut: dateOnly(46),
      },
      {
        status: "CONFIRMED" as const,
        checkIn: dateOnly(74),
        checkOut: dateOnly(77),
      },
    ];
    const reservations = await Promise.all(
      bookings.map(({ status, checkIn, checkOut }) => {
        const referenceId = generateReservationReferenceId();
        return prisma.reservation.create({
          data: {
            referenceId,
            userId: guestId,
            roomId: availableRoomId,
            checkIn: atNoonUtc(checkIn),
            checkOut: atNoonUtc(checkOut),
            guests: 1,
            totalAmount: 100,
            status,
          },
        });
      }),
    );
    reservationIds = reservations.map(({ id }) => id);
    reservationReferenceIds = reservations.map(({ referenceId }) => referenceId);
  });

  afterAll(async () => {
    if (reservationIds.length) {
      await prisma.reservation.deleteMany({
        where: { id: { in: reservationIds } },
      });
    }
    if (roomIds.length) {
      await prisma.room.deleteMany({ where: { id: { in: roomIds } } });
    }
    if (guestId) {
      await prisma.user.delete({ where: { id: guestId } });
    }
    if (roomTypeId) {
      await prisma.roomType.delete({ where: { id: roomTypeId } });
    }
    await prisma.$disconnect();
  });

  const fetchCalendar = (roomId: string, rangeStart = start, rangeEnd = end) =>
    request(app)
      .get(`/api/rooms/${roomId}/availability-calendar`)
      .query({ start: rangeStart, end: rangeEnd });

  it("returns only public room details and blocking date ranges", async () => {
    const response = await fetchCalendar(availableRoomId);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      room: {
        roomNumber: expect.any(String),
        roomType: roomTypeName,
      },
      occupiedDates: [
        { start: dateOnly(43), end: dateOnly(46) },
        { start: dateOnly(47), end: dateOnly(50) },
        { start: dateOnly(52), end: dateOnly(55) },
        { start: dateOnly(74), end: dateOnly(77) },
      ],
    });

    const body = JSON.stringify(response.body);
    for (const secret of [
      guestId,
      ...reservationIds,
      ...reservationReferenceIds,
    ]) {
      expect(body).not.toContain(secret);
    }
    expect(response.body.occupiedDates[0]).not.toHaveProperty("id");
    expect(response.body.occupiedDates[0]).not.toHaveProperty("status");
    expect(response.body.occupiedDates[0]).not.toHaveProperty("totalAmount");
  });

  it("uses exclusive checkout dates and fetches only overlaps within the requested range", async () => {
    const response = await fetchCalendar(
      availableRoomId,
      dateOnly(50),
      dateOnly(74),
    );

    expect(response.status).toBe(200);
    expect(response.body.occupiedDates).toEqual([
      { start: dateOnly(52), end: dateOnly(55) },
    ]);

    const checkoutDay = await fetchCalendar(
      availableRoomId,
      dateOnly(50),
      dateOnly(52),
    );
    expect(checkoutDay.status).toBe(200);
    expect(checkoutDay.body.occupiedDates).toEqual([]);
  });

  it("returns an empty list when no blocking reservations overlap", async () => {
    const response = await fetchCalendar(
      availableRoomId,
      dateOnly(66),
      dateOnly(70),
    );

    expect(response.status).toBe(200);
    expect(response.body.occupiedDates).toEqual([]);
  });

  it("rechecks booking availability if the room is booked after the calendar loads", async () => {
    const checkIn = dateOnly(66);
    const checkOut = dateOnly(68);
    const calendar = await fetchCalendar(availableRoomId, checkIn, checkOut);

    expect(calendar.status).toBe(200);
    expect(calendar.body.occupiedDates).toEqual([]);

    const competingReservation = await prisma.reservation.create({
      data: {
        referenceId: generateReservationReferenceId(),
        userId: guestId,
        roomId: availableRoomId,
        checkIn: atNoonUtc(checkIn),
        checkOut: atNoonUtc(checkOut),
        guests: 1,
        totalAmount: 200,
        status: "CONFIRMED",
      },
    });
    reservationIds.push(competingReservation.id);
    reservationReferenceIds.push(competingReservation.referenceId);

    const token = jwt.sign(
      { userId: guestId, role: "GUEST" },
      process.env.JWT_ACCESS_TOKEN_SECRET as string,
      { expiresIn: "5m" },
    );
    const booking = await request(app)
      .post("/api/reservations")
      .set("Cookie", `accessToken=${token}`)
      .send({
        roomId: availableRoomId,
        checkIn: atNoonUtc(checkIn).toISOString(),
        checkOut: atNoonUtc(checkOut).toISOString(),
        guests: 1,
      });

    expect(booking.status).toBe(409);
    expect(booking.body.message).toBe(
      "Room is already booked for the selected dates",
    );
  });

  it.each([
    ["maintenance", () => maintenanceRoomId],
    ["inactive", () => inactiveRoomId],
  ])("does not expose %s rooms", async (_label, getRoomId) => {
    const response = await fetchCalendar(getRoomId());

    expect(response.status).toBe(404);
  });

  it("validates room IDs and calendar date ranges", async () => {
    const invalidRoomId = await fetchCalendar("not-a-uuid");
    expect(invalidRoomId.status).toBe(400);

    const invalidDate = await fetchCalendar(availableRoomId, "2026-02-30", end);
    expect(invalidDate.status).toBe(400);

    const invalidOrder = await fetchCalendar(availableRoomId, end, start);
    expect(invalidOrder.status).toBe(400);

    const tooWide = await fetchCalendar(
      availableRoomId,
      dateOnly(1),
      dateOnly(64),
    );
    expect(tooWide.status).toBe(400);
  });

  it("does not allow guests to access admin calendar data", async () => {
    const token = jwt.sign(
      { userId: guestId, role: "GUEST" },
      process.env.JWT_ACCESS_TOKEN_SECRET as string,
      { expiresIn: "5m" },
    );

    const response = await request(app)
      .get("/api/reservations/admin")
      .set("Cookie", `accessToken=${token}`);

    expect(response.status).toBe(403);
  });
});
