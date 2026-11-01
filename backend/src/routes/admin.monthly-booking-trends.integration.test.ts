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

describe("Monthly booking trends", () => {
  beforeAll(async () => {
    const admin = await prisma.user.create({
      data: {
        firstName: "Trends",
        lastName: "Admin",
        email: `trends-admin-${randomUUID()}@example.com`,
        password: "test-password-hash",
        role: "ADMIN",
      },
    });
    adminId = admin.id;

    const guest = await prisma.user.create({
      data: {
        firstName: "Trends",
        lastName: "Guest",
        email: `trends-guest-${randomUUID()}@example.com`,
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
        name: `Trends Test ${randomUUID()}`,
        description: "Temporary room type for monthly booking trends tests",
        capacity: 2,
        pricePerNight: "100.00",
      },
    });
    roomTypeId = roomType.id;

    const room = await prisma.room.create({
      data: {
        roomNumber: `TR-${randomUUID()}`,
        roomTypeId,
      },
    });
    roomId = room.id;
  });

  afterAll(async () => {
    if (adminId || guestId) {
      await prisma.reservation.deleteMany({
        where: { userId: { in: [adminId, guestId].filter(Boolean) } },
      });
    }

    if (roomId) {
      await prisma.room.deleteMany({ where: { id: roomId } });
    }

    if (roomTypeId) {
      await prisma.roomType.deleteMany({ where: { id: roomTypeId } });
    }

    if (adminId || guestId) {
      await prisma.user.deleteMany({
        where: { id: { in: [adminId, guestId].filter(Boolean) } },
      });
    }

    await prisma.$disconnect();
  });

  const getTrends = (query: string) =>
    request(app)
      .get(`/api/admin/dashboard/monthly-booking-trends${query}`)
      .set("Cookie", `accessToken=${adminToken}`);

  it("defaults to the last 30 days with daily buckets in Asia/Manila", async () => {
    const response = await getTrends("");
    expect(response.status).toBe(200);
    expect(response.body.range).toBe("30d");
    expect(response.body.timeZone).toBe("Asia/Manila");
    expect(response.body.granularity).toBe("day");
    expect(response.body.data).toHaveLength(30);
    expect(response.body.data[0].period).toBe(response.body.startDate);
    expect(response.body.data[29].period).toBe(response.body.endDate);
  });

  it("supports presets with the expected granularity", async () => {
    const expected = {
      "7d": { granularity: "day", length: 7 },
      "30d": { granularity: "day", length: 30 },
      "90d": { granularity: "week" },
      "6m": { granularity: "week" },
      "12m": { granularity: "month" },
    } as const;

    for (const [range, spec] of Object.entries(expected)) {
      const response = await getTrends(`?range=${range}`);
      expect(response.status).toBe(200);
      expect(response.body.granularity).toBe(spec.granularity);
      if ("length" in spec) {
        expect(response.body.data).toHaveLength(spec.length);
      }
      expect(
        response.body.data.every(
          (entry: { reservationCount: number }) =>
            Number.isInteger(entry.reservationCount) &&
            entry.reservationCount >= 0,
        ),
      ).toBe(true);
    }
  });

  it("buckets custom historical ranges by Manila time using createdAt, including zero periods", async () => {
    // 2024-03-10T17:00Z is 2024-03-11 01:00 in Manila (UTC+8).
    const createdAt = new Date("2024-03-10T17:00:00.000Z");
    const query = "?range=custom&startDate=2024-03-09&endDate=2024-03-13";
    const before = await getTrends(query);
    expect(before.status).toBe(200);

    await prisma.reservation.create({
      data: {
        referenceId: `TRENDS-${randomUUID()}`,
        checkIn: new Date("2099-01-10T00:00:00.000Z"),
        checkOut: new Date("2099-01-12T00:00:00.000Z"),
        guests: 1,
        totalAmount: "100.00",
        status: "CANCELLED",
        userId: guestId,
        roomId,
        createdAt,
      },
    });

    const after = await getTrends(query);
    expect(after.status).toBe(200);
    expect(after.body.granularity).toBe("day");
    expect(
      after.body.data.map((entry: { period: string }) => entry.period),
    ).toEqual([
      "2024-03-09",
      "2024-03-10",
      "2024-03-11",
      "2024-03-12",
      "2024-03-13",
    ]);

    const count = (body: typeof after.body, day: string) =>
      body.data.find((entry: { period: string }) => entry.period === day)
        .reservationCount;
    expect(count(after.body, "2024-03-11")).toBe(
      count(before.body, "2024-03-11") + 1,
    );
    expect(count(after.body, "2024-03-10")).toBe(
      count(before.body, "2024-03-10"),
    );
  });

  it("uses monthly buckets for custom ranges longer than six months", async () => {
    const response = await getTrends(
      "?range=custom&startDate=2024-01-15&endDate=2024-12-31",
    );
    expect(response.status).toBe(200);
    expect(response.body.granularity).toBe("month");
    expect(response.body.data).toHaveLength(12);
    expect(response.body.data[0].period).toBe("2024-01-15");
    expect(response.body.data[0].periodEnd).toBe("2024-01-31");
  });

  it("rejects invalid, future, reversed, and over-12-month ranges", async () => {
    const tomorrow = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    const invalidQueries = [
      "?range=bogus",
      "?range=custom",
      "?range=custom&startDate=2024-02-30&endDate=2024-03-01",
      "?range=custom&startDate=2024-03-02&endDate=2024-03-01",
      `?range=custom&startDate=2024-03-01&endDate=${tomorrow}`,
      "?range=custom&startDate=2023-01-01&endDate=2024-01-01",
    ];

    for (const query of invalidQueries) {
      const response = await getTrends(query);
      expect(response.status, query).toBe(400);
    }

    const maxRange = await getTrends(
      "?range=custom&startDate=2023-01-02&endDate=2024-01-01",
    );
    expect(maxRange.status).toBe(200);
  });

  it("requires administrator authorization", async () => {
    const unauthenticatedResponse = await request(app).get(
      "/api/admin/dashboard/monthly-booking-trends",
    );
    expect(unauthenticatedResponse.status).toBe(401);

    const guestResponse = await request(app)
      .get("/api/admin/dashboard/monthly-booking-trends")
      .set("Cookie", `accessToken=${guestToken}`);
    expect(guestResponse.status).toBe(403);
  });
});
