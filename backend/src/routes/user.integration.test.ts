import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { prisma } from "../lib/prisma.js";
import request from "supertest";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import app from "../app.js";
import { generateReservationReferenceId } from "../utils/reservationReference.js";
import {
  removeProfilePicture,
  storeProfilePicture,
} from "../services/profilePicture.js";
import hashToken from "../utils/hashToken.js";
import { calculateAge, parseDateOnly } from "../utils/age.js";

const createdUserIds: string[] = [];
const createdReservationIds: string[] = [];
const createdRoomStatusHistoryIds: string[] = [];
const storedPictureKeys = new Set<string>();
const pngImage = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/J1sAAAAASUVORK5CYII=",
  "base64",
);

let testRoomTypeId = "";
let testRoomId = "";
let testAdminId = "";
let testSuperadminId = "";
let accessToken = "";
let superadminToken = "";

const createTestUser = async (role: "GUEST" | "ADMIN" | "SUPERADMIN" = "GUEST") => {
  const user = await prisma.user.create({
    data: {
      firstName: "Test",
      lastName: "User",
      email: `test-${randomUUID()}@example.com`,
      password: "test-password",
      role,
    },
  });

  createdUserIds.push(user.id);

  return user;
};

const createTestReservation = async (
  userId: string,
  status: "PENDING" | "CONFIRMED" | "CANCELLED" | "COMPLETED",
) => {
  const checkIn = new Date();
  checkIn.setDate(checkIn.getDate() + 10 + createdReservationIds.length * 3);
  const checkOut = new Date(checkIn);
  checkOut.setDate(checkOut.getDate() + 1);

  const reservation = await prisma.reservation.create({
    data: {
      referenceId: generateReservationReferenceId(),
      checkIn,
      checkOut,
      guests: 1,
      totalAmount: "100.00",
      userId,
      roomId: testRoomId,
      status,
    },
  });

  createdReservationIds.push(reservation.id);
  return reservation;
};

describe("User management integration tests", () => {
  beforeAll(async () => {
    const secret = process.env.JWT_ACCESS_TOKEN_SECRET;

    if (!secret) {
      throw new Error("JWT_ACCESS_TOKEN_SECRET is not configured.");
    }

    const admin = await prisma.user.create({
      data: {
        firstName: "Integration",
        lastName: "Admin",
        email: `integration-admin-${randomUUID()}@example.com`,
        password: "test-password-hash",
        role: "ADMIN",
      },
    });
    testAdminId = admin.id;

    const superadmin = await prisma.user.create({
      data: {
        firstName: "Integration",
        lastName: "Superadmin",
        email: `integration-superadmin-${randomUUID()}@example.com`,
        password: "test-password-hash",
        role: "SUPERADMIN",
      },
    });
    testSuperadminId = superadmin.id;

    accessToken = jwt.sign(
      {
        userId: admin.id,
        role: "ADMIN",
      },
      secret,
      { expiresIn: "5m" },
    );
    superadminToken = jwt.sign(
      { userId: superadmin.id },
      secret,
      { expiresIn: "5m" },
    );

    const roomType = await prisma.roomType.create({
      data: {
        name: `Vitest Room Type ${randomUUID()}`,
        description: "Temporary room type for integration tests",
        capacity: 2,
        pricePerNight: "100.00",
      },
    });

    testRoomTypeId = roomType.id;

    const room = await prisma.room.create({
      data: {
        roomNumber: `TEST-${randomUUID()}`,
        roomTypeId: testRoomTypeId,
      },
    });

    testRoomId = room.id;
  });

  afterEach(async () => {
    for (const key of storedPictureKeys) {
      await removeProfilePicture(key);
    }
    storedPictureKeys.clear();

    if (createdReservationIds.length > 0) {
      await prisma.reservation.deleteMany({
        where: { id: { in: createdReservationIds } },
      });
      createdReservationIds.length = 0;
    }

    if (createdRoomStatusHistoryIds.length > 0) {
      await prisma.roomStatusHistory.deleteMany({
        where: { id: { in: createdRoomStatusHistoryIds } },
      });
      createdRoomStatusHistoryIds.length = 0;
    }

    if (createdUserIds.length > 0) {
      await prisma.reservation.deleteMany({
        where: {
          userId: { in: createdUserIds },
        },
      });

      await prisma.user.deleteMany({
        where: {
          id: { in: createdUserIds },
        },
      });

      createdUserIds.length = 0;
    }
  });

  afterAll(async () => {
    if (testRoomId) {
      await prisma.room.delete({
        where: { id: testRoomId },
      });
    }

    if (testRoomTypeId) {
      await prisma.roomType.delete({
        where: { id: testRoomTypeId },
      });
    }

    if (testAdminId) {
      await prisma.user.delete({
        where: { id: testAdminId },
      });
    }

    if (testSuperadminId) {
      await prisma.user.delete({ where: { id: testSuperadminId } });
    }

    await prisma.$disconnect();
  });

  it("allows only a superadmin to promote or demote users", async () => {
    const user = await createTestUser();

    const denied = await request(app)
      .patch(`/api/users/${user.id}/role`)
      .set("Cookie", `accessToken=${accessToken}`)
      .send({ role: "ADMIN" });
    expect(denied.status).toBe(403);
    expect((await prisma.user.findUnique({ where: { id: user.id } }))?.role).toBe("GUEST");

    const response = await request(app)
      .patch(`/api/users/${user.id}/role`)
      .set("Cookie", `accessToken=${superadminToken}`)
      .send({ role: "ADMIN" });

    expect(response.status).toBe(200);
    expect(response.body.role).toBe("ADMIN");

    const updatedUser = await prisma.user.findUnique({
      where: { id: user.id },
    });

    expect(updatedUser?.role).toBe("ADMIN");

    const demotion = await request(app)
      .patch(`/api/users/${user.id}/role`)
      .set("Cookie", `accessToken=${superadminToken}`)
      .send({ role: "GUEST" });
    expect(demotion.status).toBe(200);
    expect(demotion.body.role).toBe("GUEST");
  });

  it("prevents admins from creating admins, but allows superadmins", async () => {
    const data = {
      firstName: "Created",
      lastName: "Admin",
      email: `created-admin-${randomUUID()}@example.com`,
      password: "secure-password",
      role: "ADMIN",
    };
    const denied = await request(app)
      .post("/api/users")
      .set("Cookie", `accessToken=${accessToken}`)
      .send(data);
    expect(denied.status).toBe(403);
    expect(await prisma.user.findUnique({ where: { email: data.email } })).toBeNull();

    const created = await request(app)
      .post("/api/users")
      .set("Cookie", `accessToken=${superadminToken}`)
      .send(data);
    expect(created.status).toBe(201);
    expect(created.body.role).toBe("ADMIN");
    createdUserIds.push(created.body.id);
  });

  it("prevents admins from deleting admins while allowing superadmins", async () => {
    const admin = await createTestUser("ADMIN");
    const demotion = await request(app)
      .patch(`/api/users/${admin.id}/role`)
      .set("Cookie", `accessToken=${accessToken}`)
      .send({ role: "GUEST" });
    expect(demotion.status).toBe(403);
    expect((await prisma.user.findUnique({ where: { id: admin.id } }))?.role).toBe("ADMIN");

    const denied = await request(app)
      .delete(`/api/users/${admin.id}`)
      .set("Cookie", `accessToken=${accessToken}`);
    expect(denied.status).toBe(403);
    expect(await prisma.user.findUnique({ where: { id: admin.id } })).not.toBeNull();

    const deleted = await request(app)
      .delete(`/api/users/${admin.id}`)
      .set("Cookie", `accessToken=${superadminToken}`);
    expect(deleted.status).toBe(204);
    expect(await prisma.user.findUnique({ where: { id: admin.id } })).toBeNull();
  });

  it("protects superadmin accounts from deletion and role changes", async () => {
    const otherSuperadmin = await createTestUser("SUPERADMIN");
    for (const token of [accessToken, superadminToken]) {
      expect((await request(app)
        .delete(`/api/users/${otherSuperadmin.id}`)
        .set("Cookie", `accessToken=${token}`)).status).toBe(403);
      expect((await request(app)
        .patch(`/api/users/${otherSuperadmin.id}/role`)
        .set("Cookie", `accessToken=${token}`)
        .send({ role: "GUEST" })).status).toBe(403);
    }
    expect((await prisma.user.findUnique({ where: { id: otherSuperadmin.id } }))?.role).toBe("SUPERADMIN");
  });

  it("allows admins to edit guest profile details and reset passwords", async () => {
    const guest = await createTestUser();
    const otherGuest = await createTestUser();
    const tokenHash = `test-token-${randomUUID()}`;
    const otherTokenHash = `test-token-${randomUUID()}`;
    await prisma.refreshToken.createMany({
      data: [
        { tokenHash, userId: guest.id, expiresAt: new Date(Date.now() + 60_000) },
        { tokenHash: otherTokenHash, userId: otherGuest.id, expiresAt: new Date(Date.now() + 60_000) },
      ],
    });
    const email = `edited-${randomUUID()}@example.com`;
    const details = {
      firstName: " Updated ",
      middleName: " Middle ",
      lastName: " Guest ",
      birthdate: "1995-04-10",
      phoneNumber: "+63 917 123 4567",
      email: ` ${email} `,
      password: "replacement-password",
    };

    const response = await request(app)
      .patch(`/api/users/${guest.id}`)
      .set("Cookie", `accessToken=${accessToken}`)
      .send(details);
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      firstName: "Updated",
      middleName: "Middle",
      lastName: "Guest",
      email,
      phoneCountryCode: "+63",
      phoneNumber: "+639171234567",
      age: calculateAge(parseDateOnly(details.birthdate)!),
      role: "GUEST",
    });
    expect(response.body.birthdate).toContain(details.birthdate);
    expect(response.body).not.toHaveProperty("password");
    const saved = await prisma.user.findUniqueOrThrow({ where: { id: guest.id } });
    expect(await bcrypt.compare(details.password, saved.password)).toBe(true);
    expect(await prisma.refreshToken.findUnique({ where: { tokenHash } })).toBeNull();
    expect(await prisma.refreshToken.findUnique({ where: { tokenHash: otherTokenHash } })).not.toBeNull();

    const loaded = await request(app)
      .get(`/api/users/${guest.id}/edit`)
      .set("Cookie", `accessToken=${accessToken}`);
    expect(loaded.status).toBe(200);
    expect(loaded.body).toMatchObject({ firstName: "Updated", phoneNumber: "+639171234567" });
    expect(loaded.body).not.toHaveProperty("password");
  });

  it("prevents admins from editing or loading admin and superadmin details", async () => {
    for (const role of ["ADMIN", "SUPERADMIN"] as const) {
      const target = await createTestUser(role);
      const loaded = await request(app)
        .get(`/api/users/${target.id}/edit`)
        .set("Cookie", `accessToken=${accessToken}`);
      const edited = await request(app)
        .patch(`/api/users/${target.id}`)
        .set("Cookie", `accessToken=${accessToken}`)
        .send({ firstName: "Blocked", password: "replacement-password" });
      expect(loaded.status).toBe(403);
      expect(edited.status).toBe(403);
      expect(await prisma.user.findUnique({ where: { id: target.id } })).toMatchObject({
        firstName: target.firstName,
        password: target.password,
      });
    }
  });

  it("allows superadmins to edit every role while protecting superadmin roles", async () => {
    for (const role of ["GUEST", "ADMIN", "SUPERADMIN"] as const) {
      const target = await createTestUser(role);
      const response = await request(app)
        .patch(`/api/users/${target.id}`)
        .set("Cookie", `accessToken=${superadminToken}`)
        .send({ firstName: "Edited" });
      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ firstName: "Edited", role });
      if (role === "SUPERADMIN") {
        const denied = await request(app)
          .patch(`/api/users/${target.id}`)
          .set("Cookie", `accessToken=${superadminToken}`)
          .send({ role: "GUEST" });
        expect(denied.status).toBe(403);
      }
    }
    const ownEdit = await request(app)
      .patch(`/api/users/${testSuperadminId}`)
      .set("Cookie", `accessToken=${superadminToken}`)
      .send({ firstName: "Edited" });
    expect(ownEdit.status).toBe(200);
  });

  it("rejects unauthorized role changes and allows superadmin promotion", async () => {
    const guest = await createTestUser();
    const denied = await request(app)
      .patch(`/api/users/${guest.id}`)
      .set("Cookie", `accessToken=${accessToken}`)
      .send({ firstName: "Blocked", role: "ADMIN" });
    expect(denied.status).toBe(403);
    expect(await prisma.user.findUnique({ where: { id: guest.id } })).toMatchObject({
      firstName: guest.firstName,
      role: "GUEST",
    });
    const promoted = await request(app)
      .patch(`/api/users/${guest.id}`)
      .set("Cookie", `accessToken=${superadminToken}`)
      .send({ role: "ADMIN" });
    expect(promoted.status).toBe(200);
    expect(promoted.body.role).toBe("ADMIN");
  });

  it("preserves passwords and sessions when editing other details", async () => {
    const guest = await createTestUser();
    const tokenHash = `test-token-${randomUUID()}`;
    await prisma.refreshToken.create({
      data: { tokenHash, userId: guest.id, expiresAt: new Date(Date.now() + 60_000) },
    });
    const response = await request(app)
      .patch(`/api/users/${guest.id}`)
      .set("Cookie", `accessToken=${accessToken}`)
      .send({ firstName: "Updated" });
    expect(response.status).toBe(200);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: guest.id } })).password).toBe(guest.password);
    expect(await prisma.refreshToken.findUnique({ where: { tokenHash } })).not.toBeNull();
  });

  it("rejects guest and unauthenticated user edits", async () => {
    const guest = await createTestUser();
    const secret = process.env.JWT_ACCESS_TOKEN_SECRET;
    if (!secret) throw new Error("JWT_ACCESS_TOKEN_SECRET is not configured.");
    const token = jwt.sign({ userId: guest.id }, secret, { expiresIn: "5m" });
    expect((await request(app).patch(`/api/users/${guest.id}`).send({ firstName: "Blocked" })).status).toBe(401);
    expect((await request(app).patch(`/api/users/${guest.id}`).set("Cookie", `accessToken=${token}`).send({ firstName: "Blocked" })).status).toBe(403);
  });

  it("rejects invalid details and duplicate emails without changing the user or sessions", async () => {
    const guest = await createTestUser();
    const other = await createTestUser();
    const tokenHash = `test-token-${randomUUID()}`;
    await prisma.refreshToken.create({
      data: { tokenHash, userId: guest.id, expiresAt: new Date(Date.now() + 60_000) },
    });
    for (const invalid of [
      { birthdate: "2020-01-01" },
      { phoneNumber: "123" },
      { password: "short" },
    ]) {
      const response = await request(app)
        .patch(`/api/users/${guest.id}`)
        .set("Cookie", `accessToken=${accessToken}`)
        .send(invalid);
      expect(response.status).toBe(400);
    }
    const duplicate = await request(app)
      .patch(`/api/users/${guest.id}`)
      .set("Cookie", `accessToken=${accessToken}`)
      .send({ email: other.email, password: "replacement-password" });
    expect(duplicate.status).toBe(409);
    expect(await prisma.user.findUnique({ where: { id: guest.id } })).toMatchObject({
      email: guest.email,
      password: guest.password,
    });
    expect(await prisma.refreshToken.findUnique({ where: { tokenHash } })).not.toBeNull();
  });

  it("grants superadmins access to admin endpoints without guest access", async () => {
    expect((await request(app)
      .get("/api/users")
      .set("Cookie", `accessToken=${superadminToken}`)).status).toBe(200);
    expect((await request(app)
      .post("/api/reservations")
      .set("Cookie", `accessToken=${superadminToken}`)
      .send({})).status).toBe(403);
  });

  it("rejects user deletion by unauthenticated and non-admin callers", async () => {
    const user = await createTestUser();
    const unauthenticatedResponse = await request(app).delete(
      `/api/users/${user.id}`,
    );
    const secret = process.env.JWT_ACCESS_TOKEN_SECRET;
    if (!secret) {
      throw new Error("JWT_ACCESS_TOKEN_SECRET is not configured.");
    }
    const guestToken = jwt.sign(
      { userId: user.id, role: "GUEST" },
      secret,
      { expiresIn: "5m" },
    );
    const guestResponse = await request(app)
      .delete(`/api/users/${user.id}`)
      .set("Cookie", `accessToken=${guestToken}`);

    expect(unauthenticatedResponse.status).toBe(401);
    expect(guestResponse.status).toBe(403);
  });

  it("returns each user's profile picture and serves it only to admins", async () => {
    const user = await createTestUser();
    const initialListResponse = await request(app)
      .get("/api/users")
      .set("Cookie", `accessToken=${accessToken}`);

    expect(initialListResponse.status).toBe(200);
    expect(
      initialListResponse.body.find(
        (listedUser: { id: string }) => listedUser.id === user.id,
      ).profilePictureUrl,
    ).toBeNull();

    const pictureKey = await storeProfilePicture(pngImage, "png");
    storedPictureKeys.add(pictureKey);
    await prisma.user.update({
      where: { id: user.id },
      data: { profilePicture: pictureKey },
    });

    const listResponse = await request(app)
      .get("/api/users")
      .set("Cookie", `accessToken=${accessToken}`);
    const listedUser = listResponse.body.find(
      (entry: { id: string }) => entry.id === user.id,
    );

    expect(listResponse.status).toBe(200);
    expect(listedUser.profilePictureUrl).toBe(
      `/api/users/${user.id}/profile-picture?v=${encodeURIComponent(pictureKey)}`,
    );
    expect(listedUser).not.toHaveProperty("profilePicture");

    const pictureResponse = await request(app)
      .get(`/api/users/${user.id}/profile-picture`)
      .set("Cookie", `accessToken=${accessToken}`);
    expect(pictureResponse.status).toBe(200);
    expect(pictureResponse.headers["content-type"]).toContain("image/png");
    expect(pictureResponse.body).toEqual(pngImage);

    const unauthenticatedResponse = await request(app).get(
      `/api/users/${user.id}/profile-picture`,
    );
    expect(unauthenticatedResponse.status).toBe(401);

    const secret = process.env.JWT_ACCESS_TOKEN_SECRET;
    if (!secret) {
      throw new Error("JWT_ACCESS_TOKEN_SECRET is not configured.");
    }
    const guestToken = jwt.sign(
      { userId: user.id, role: "GUEST" },
      secret,
      { expiresIn: "5m" },
    );
    const guestResponse = await request(app)
      .get(`/api/users/${user.id}/profile-picture`)
      .set("Cookie", `accessToken=${guestToken}`);
    expect(guestResponse.status).toBe(403);
  });

  it("returns only guest accounts from the reservation guest-selection endpoint", async () => {
    const guest = await createTestUser();
    const admin = await createTestUser("ADMIN");

    const response = await request(app)
      .get("/api/users/guests")
      .set("Cookie", `accessToken=${accessToken}`);

    expect(response.status).toBe(200);
    expect(response.body).toContainEqual(
      expect.objectContaining({ id: guest.id, role: "GUEST" }),
    );
    expect(response.body).not.toContainEqual(
      expect.objectContaining({ id: admin.id }),
    );
    expect(
      response.body.every(
        (user: { role: string }) => user.role === "GUEST",
      ),
    ).toBe(true);
  });

  it("allows an admin to create a user with a hashed password and safe response", async () => {
    const password = "secure-create-password";
    const response = await request(app)
      .post("/api/users")
      .set("Cookie", `accessToken=${accessToken}`)
      .send({
        firstName: "Created",
        lastName: "User",
        email: `created-${randomUUID()}@example.com`,
        password,
        role: "GUEST",
      });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      firstName: "Created",
      lastName: "User",
      role: "GUEST",
    });
    expect(response.body).not.toHaveProperty("password");
    expect(response.body).not.toHaveProperty("passwordHash");
    createdUserIds.push(response.body.id);

    const createdUser = await prisma.user.findUnique({
      where: { id: response.body.id },
    });

    expect(createdUser).not.toBeNull();
    expect(createdUser?.password).not.toBe(password);
    expect(await bcrypt.compare(password, createdUser!.password)).toBe(true);
  });

  it("rejects creating a user with an already registered email", async () => {
    const existingUser = await createTestUser();
    const response = await request(app)
      .post("/api/users")
      .set("Cookie", `accessToken=${accessToken}`)
      .send({
        firstName: "Another",
        lastName: "User",
        email: existingUser.email,
        password: "secure-password",
        role: "GUEST",
      });

    expect(response.status).toBe(409);
    expect(response.body.message).toBe("Email unavailable");
  });

  it("rejects invalid create-user input", async () => {
    const response = await request(app)
      .post("/api/users")
      .set("Cookie", `accessToken=${accessToken}`)
      .send({
        firstName: "",
        lastName: "User",
        email: "invalid-email",
        password: "short",
        role: "SUPERADMIN",
      });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed");
  });

  it("rejects user creation by non-admin users", async () => {
    const guest = await createTestUser();
    const secret = process.env.JWT_ACCESS_TOKEN_SECRET;
    if (!secret) {
      throw new Error("JWT_ACCESS_TOKEN_SECRET is not configured.");
    }
    const guestToken = jwt.sign(
      { userId: guest.id, role: "GUEST" },
      secret,
      { expiresIn: "5m" },
    );

    const response = await request(app)
      .post("/api/users")
      .set("Cookie", `accessToken=${guestToken}`)
      .send({
        firstName: "Blocked",
        lastName: "User",
        email: `blocked-${randomUUID()}@example.com`,
        password: "secure-password",
        role: "GUEST",
      });

    expect(response.status).toBe(403);
  });

  it("allows deletion of a user without reservations", async () => {
    const user = await createTestUser();
    const secret = process.env.JWT_ACCESS_TOKEN_SECRET;
    if (!secret) {
      throw new Error("JWT_ACCESS_TOKEN_SECRET is not configured.");
    }
    const userAccessToken = jwt.sign(
      { userId: user.id, role: "GUEST" },
      secret,
      { expiresIn: "5m" },
    );
    const refreshToken = jwt.sign(
      { userId: user.id, jti: randomUUID() },
      process.env.JWT_REFRESH_TOKEN_SECRET as string,
      { expiresIn: "7d" },
    );
    const refreshTokenHash = hashToken(refreshToken);
    await prisma.refreshToken.create({
      data: {
        tokenHash: refreshTokenHash,
        userId: user.id,
        expiresAt: new Date(Date.now() + 60_000),
      },
    });

    const response = await request(app)
      .delete(`/api/users/${user.id}`)
      .set("Cookie", `accessToken=${accessToken}`);

    expect(response.status).toBe(204);

    const deletedUser = await prisma.user.findUnique({
      where: { id: user.id },
    });

    expect(deletedUser).toBeNull();
    expect(
      await prisma.refreshToken.findUnique({
        where: { tokenHash: refreshTokenHash },
      }),
    ).toBeNull();
    expect(
      (
        await request(app)
          .get("/api/auth/me")
          .set("Cookie", `accessToken=${userAccessToken}`)
      ).status,
    ).toBe(401);
    expect(
      (
        await request(app)
          .post("/api/auth/refresh")
          .set("Cookie", `refreshToken=${refreshToken}`)
      ).status,
    ).toBe(401);
  });

  it("preserves room status audit history while clearing the deleted admin reference", async () => {
    const user = await createTestUser();
    const history = await prisma.roomStatusHistory.create({
      data: {
        previousStatus: "AVAILABLE",
        newStatus: "MAINTENANCE",
        reason: "User deletion audit test",
        roomId: testRoomId,
        adminId: user.id,
      },
    });
    createdRoomStatusHistoryIds.push(history.id);

    const response = await request(app)
      .delete(`/api/users/${user.id}`)
      .set("Cookie", `accessToken=${accessToken}`);

    expect(response.status).toBe(204);
    expect(
      await prisma.roomStatusHistory.findUnique({
        where: { id: history.id },
      }),
    ).toMatchObject({
      id: history.id,
      reason: "User deletion audit test",
      adminId: null,
    });
  });

  it.each(["COMPLETED", "CANCELLED"] as const)(
    "deletes a user with only %s reservations and preserves history",
    async (status) => {
      const user = await createTestUser();
      const reservation = await createTestReservation(user.id, status);

      const response = await request(app)
        .delete(`/api/users/${user.id}`)
        .set("Cookie", `accessToken=${accessToken}`);

      expect(response.status).toBe(204);
      expect(
        await prisma.user.findUnique({ where: { id: user.id } }),
      ).toBeNull();

      const savedReservation = await prisma.reservation.findUnique({
        where: { id: reservation.id },
      });
      expect(savedReservation).toMatchObject({
        id: reservation.id,
        status,
        userId: null,
      });

      const adminReservationsResponse = await request(app)
        .get("/api/reservations/admin")
        .set("Cookie", `accessToken=${accessToken}`);
      expect(adminReservationsResponse.status).toBe(200);
      expect(
        adminReservationsResponse.body.find(
          (entry: { id: string }) => entry.id === reservation.id,
        ).user,
      ).toBeNull();
    },
  );

  it.each(["PENDING", "CONFIRMED"] as const)(
    "rejects deletion when the user has a %s reservation",
    async (status) => {
      const user = await createTestUser();
      const reservation = await createTestReservation(user.id, status);

      const response = await request(app)
        .delete(`/api/users/${user.id}`)
        .set("Cookie", `accessToken=${accessToken}`);

      expect(response.status).toBe(409);
      expect(response.body.message).toBe(
        "Resolve pending or confirmed reservations before deleting this user",
      );
      expect(
        await prisma.user.findUnique({ where: { id: user.id } }),
      ).not.toBeNull();
      expect(
        await prisma.reservation.findUnique({
          where: { id: reservation.id },
        }),
      ).not.toBeNull();
    },
  );

  it("rejects deletion when historical and active reservations are mixed", async () => {
    const user = await createTestUser();
    const completedReservation = await createTestReservation(
      user.id,
      "COMPLETED",
    );
    const pendingReservation = await createTestReservation(user.id, "PENDING");

    const response = await request(app)
      .delete(`/api/users/${user.id}`)
      .set("Cookie", `accessToken=${accessToken}`);

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(
      "Resolve pending or confirmed reservations before deleting this user",
    );
    expect(
      await prisma.user.findUnique({ where: { id: user.id } }),
    ).not.toBeNull();
    expect(
      await prisma.reservation.findMany({
        where: { id: { in: [completedReservation.id, pendingReservation.id] } },
      }),
    ).toHaveLength(2);
  });

  it("returns 404 when deleting a nonexistent user", async () => {
    const nonexistentUserId = randomUUID();

    const response = await request(app)
      .delete(`/api/users/${nonexistentUserId}`)
      .set("Cookie", `accessToken=${accessToken}`);

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("User not found");
  });
});
