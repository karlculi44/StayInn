import { afterAll, afterEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import request from "supertest";
import app from "../app.js";
import { env } from "../config/runtime.js";
import { prisma } from "../lib/prisma.js";
import { calculateAge, parseDateOnly } from "../utils/age.js";

const createdUserIds: string[] = [];

async function createTestUser() {
  const user = await prisma.user.create({
    data: {
      firstName: "Profile",
      lastName: "Test",
      email: `profile-${randomUUID()}@example.com`,
      password: await bcrypt.hash("profile-test-password", 10),
    },
  });

  createdUserIds.push(user.id);
  return user;
}

function accessCookie(userId: string) {
  const token = jwt.sign(
    { userId, role: "GUEST" },
    env.JWT_ACCESS_TOKEN_SECRET,
    { expiresIn: "5m" },
  );

  return `accessToken=${token}`;
}

describe("Authenticated profile updates", () => {
  afterEach(async () => {
    if (createdUserIds.length === 0) return;

    await prisma.user.deleteMany({
      where: { id: { in: createdUserIds } },
    });
    createdUserIds.length = 0;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("updates personal details and recalculates age for the authenticated user", async () => {
    const user = await createTestUser();
    const email = `updated-${randomUUID()}@example.com`;
    const birthdate = "1995-04-10";

    const response = await request(app)
      .patch("/api/auth/me")
      .set("Origin", env.FRONTEND_URL)
      .set("Cookie", accessCookie(user.id))
      .send({
        firstName: "Updated",
        middleName: "Middle",
        lastName: "Profile",
        birthdate,
        phoneNumber: "+63 917 123 4567",
        email: ` ${email} `,
      });

    expect(response.status).toBe(200);
    const expectedAge = calculateAge(parseDateOnly(birthdate)!);
    expect(response.body).toMatchObject({
      id: user.id,
      firstName: "Updated",
      middleName: "Middle",
      lastName: "Profile",
      phoneCountryCode: "+63",
      phoneNumber: "+639171234567",
      age: expectedAge,
      email,
    });
    expect(response.body.birthdate).toContain("1995-04-10");
  });

  it("rejects an email address already used by another account", async () => {
    const user = await createTestUser();
    const existingUser = await createTestUser();

    const response = await request(app)
      .patch("/api/auth/me")
      .set("Origin", env.FRONTEND_URL)
      .set("Cookie", accessCookie(user.id))
      .send({ email: existingUser.email });

    expect(response.status).toBe(409);
    expect(response.body.message).toBe("Email unavailable");

    const unchangedUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { email: true },
    });
    expect(unchangedUser?.email).toBe(user.email);
  });

  it("rejects an invalid email address", async () => {
    const user = await createTestUser();

    const response = await request(app)
      .patch("/api/auth/me")
      .set("Origin", env.FRONTEND_URL)
      .set("Cookie", accessCookie(user.id))
      .send({ email: "not-an-email" });

    expect(response.status).toBe(400);
  });

  it("rejects invalid or underage birthdates", async () => {
    const user = await createTestUser();

    const invalidBirthdateResponse = await request(app)
      .patch("/api/auth/me")
      .set("Origin", env.FRONTEND_URL)
      .set("Cookie", accessCookie(user.id))
      .send({ birthdate: "not-a-date" });
    expect(invalidBirthdateResponse.status).toBe(400);

    const futureBirthdateResponse = await request(app)
      .patch("/api/auth/me")
      .set("Origin", env.FRONTEND_URL)
      .set("Cookie", accessCookie(user.id))
      .send({ birthdate: "2999-01-01" });
    expect(futureBirthdateResponse.status).toBe(400);

    const underageBirthdateResponse = await request(app)
      .patch("/api/auth/me")
      .set("Origin", env.FRONTEND_URL)
      .set("Cookie", accessCookie(user.id))
      .send({ birthdate: "2020-01-01" });
    expect(underageBirthdateResponse.status).toBe(400);
  });

  it("ignores age values supplied by the client", async () => {
    const user = await createTestUser();

    const response = await request(app)
      .patch("/api/auth/me")
      .set("Origin", env.FRONTEND_URL)
      .set("Cookie", accessCookie(user.id))
      .send({ age: 99 });

    expect(response.status).toBe(200);
    expect(response.body.age).toBeNull();
  });
});
