import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import request from "supertest";
import jwt from "jsonwebtoken";
import app from "../app.js";
import { env } from "../config/runtime.js";
import { prisma } from "../lib/prisma.js";

let adminId = "";
let guestId = "";
let roomTypeId = "";
let roomId = "";
let adminToken = "";
let guestToken = "";
let pastReservationId = "";
let futureReservationId = "";
let requestId = "";

const DAY = 24 * 60 * 60 * 1000;

describe("Admin dashboard overview", () => {
  beforeAll(async () => {
    const admin = await prisma.user.create({
      data: {
        firstName: "Overview",
        lastName: "Admin",
        email: `overview-admin-${randomUUID()}@example.com`,
        password: "test-password-hash",
        role: "ADMIN",
      },
    });
    adminId = admin.id;
    const guest = await prisma.user.create({
      data: {
        firstName: "Overview",
        lastName: "Guest",
        email: `overview-guest-${randomUUID()}@example.com`,
        password: "test-password-hash",
        role: "GUEST",
      },
    });
    guestId = guest.id;

    adminToken = jwt.sign(
      { userId: adminId, role: "ADMIN" },
      env.JWT_ACCESS_TOKEN_SECRET,
      { expiresIn: "5m" },
    );
    guestToken = jwt.sign(
      { userId: guestId, role: "GUEST" },
      env.JWT_ACCESS_TOKEN_SECRET,
      { expiresIn: "5m" },
    );

    const roomType = await prisma.roomType.create({
      data: {
        name: `Overview Test ${randomUUID()}`,
        description: "Temporary room type for dashboard overview tests",
        capacity: 2,
        pricePerNight: "100.00",
      },
    });
    roomTypeId = roomType.id;
    const room = await prisma.room.create({
      data: { roomNumber: `OV-${randomUUID()}`, roomTypeId },
    });
    roomId = room.id;

    const now = Date.now();
    const past = await prisma.reservation.create({
      data: {
        referenceId: `OV-${randomUUID()}`,
        checkIn: new Date(now - 10 * DAY),
        checkOut: new Date(now - 8 * DAY),
        guests: 1,
        totalAmount: "200.00",
        status: "CONFIRMED",
        userId: guestId,
        roomId,
      },
    });
    pastReservationId = past.id;
    const future = await prisma.reservation.create({
      data: {
        referenceId: `OV-${randomUUID()}`,
        checkIn: new Date(now + 400 * DAY),
        checkOut: new Date(now + 402 * DAY),
        guests: 1,
        totalAmount: "200.00",
        status: "CONFIRMED",
        userId: guestId,
        roomId,
      },
    });
    futureReservationId = future.id;

    const pendingRequest = await prisma.reservationRequest.create({
      data: {
        reservationId: futureReservationId,
        guestId,
        type: "CANCELLATION",
        reason: "Overview test",
        originalValues: {},
      },
    });
    requestId = pendingRequest.id;
  });

  afterAll(async () => {
    await prisma.reservationRequest.deleteMany({ where: { guestId } });
    await prisma.reservation.deleteMany({ where: { userId: guestId } });
    await prisma.room.deleteMany({ where: { id: roomId } });
    await prisma.roomType.deleteMany({ where: { id: roomTypeId } });
    await prisma.user.deleteMany({ where: { id: { in: [adminId, guestId] } } });
    await prisma.$disconnect();
  });

  it("rejects unauthenticated and guest access", async () => {
    const anonymous = await request(app).get("/api/admin/dashboard/overview");
    expect(anonymous.status).toBe(401);

    const guest = await request(app)
      .get("/api/admin/dashboard/overview")
      .set("Cookie", `accessToken=${guestToken}`);
    expect(guest.status).toBe(403);
  });

  it("returns recent, pending and upcoming data for admins", async () => {
    const response = await request(app)
      .get("/api/admin/dashboard/overview")
      .set("Cookie", `accessToken=${adminToken}`);
    expect(response.status).toBe(200);

    const body = response.body;
    expect(body.recentReservations.length).toBeLessThanOrEqual(5);
    const created = body.recentReservations.map((r: { createdAt: string }) =>
      new Date(r.createdAt).getTime(),
    );
    expect([...created].sort((a, b) => b - a)).toEqual(created);

    expect(
      body.pendingRequests.some((r: { id: string }) => r.id === requestId),
    ).toBe(true);
    expect(body.pendingRequestCount).toBeGreaterThanOrEqual(1);

    const upcomingIds = body.upcomingCheckIns.map((r: { id: string }) => r.id);
    expect(upcomingIds).not.toContain(pastReservationId);
    const checkIns = body.upcomingCheckIns.map(
      (r: { checkIn: string; status: string }) => {
        expect(r.status).toBe("CONFIRMED");
        return new Date(r.checkIn).getTime();
      },
    );
    expect([...checkIns].sort((a, b) => a - b)).toEqual(checkIns);
  });
});
