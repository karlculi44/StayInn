import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { calculateAge, parseDateOnly } from "../utils/age.js";
import { registerSchema, updateProfileSchema } from "./auth.schema.js";

const NOW = new Date("2026-06-15T12:00:00.000Z");

describe("calculateAge", () => {
  const age = (birthdate: string) =>
    calculateAge(parseDateOnly(birthdate)!, NOW);

  it("counts the year when the birthday has already occurred", () => {
    expect(age("2000-06-14")).toBe(26);
    expect(age("2000-06-15")).toBe(26);
  });

  it("does not count the year when the birthday has not occurred yet", () => {
    expect(age("2000-06-16")).toBe(25);
    expect(age("2000-12-31")).toBe(25);
  });

  it("handles leap-day birthdays", () => {
    expect(calculateAge(parseDateOnly("2000-02-29")!, NOW)).toBe(26);
    expect(
      calculateAge(parseDateOnly("2000-02-29")!, new Date("2027-02-28T00:00:00Z")),
    ).toBe(26);
  });
});

describe("parseDateOnly", () => {
  it("rejects malformed and impossible dates", () => {
    expect(parseDateOnly("2000-02-30")).toBeNull();
    expect(parseDateOnly("2001-02-29")).toBeNull();
    expect(parseDateOnly("2000-13-01")).toBeNull();
    expect(parseDateOnly("06/15/2000")).toBeNull();
    expect(parseDateOnly("")).toBeNull();
  });
});

describe("registerSchema", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  describe("updateProfileSchema", () => {
    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(NOW);
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("accepts middle name updates, validates birthdate age limits, and normalizes phone", () => {
      const result = updateProfileSchema.safeParse({
        middleName: "  Grace ",
        birthdate: "1995-04-10",
        phoneNumber: "+63 917 123 4567",
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.middleName).toBe("Grace");
        expect(result.data.birthdate).toBeInstanceOf(Date);
        expect(result.data.phoneNumber).toEqual({
          e164: "+639171234567",
          countryCode: "+63",
        });
      }
    });

    it("allows clearing a middle name with blank input", () => {
      const result = updateProfileSchema.safeParse({ middleName: "   " });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.middleName).toBeNull();
      }
    });

    it("rejects invalid, future, and underage birthdates", () => {
      expect(updateProfileSchema.safeParse({ birthdate: "not-a-date" }).success).toBe(
        false,
      );
      expect(updateProfileSchema.safeParse({ birthdate: "2030-01-01" }).success).toBe(
        false,
      );
      expect(updateProfileSchema.safeParse({ birthdate: "2015-01-01" }).success).toBe(
        false,
      );
    });

    it("rejects invalid phone numbers", () => {
      expect(updateProfileSchema.safeParse({ phoneNumber: "9171234567" }).success).toBe(
        false,
      );
    });

    it("ignores age values supplied by the client", () => {
      const result = updateProfileSchema.safeParse({ age: 99 });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).not.toHaveProperty("age");
      }
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const validRegistration = {
    firstName: "Ada",
    lastName: "Lovelace",
    birthdate: "1990-01-15",
    phoneNumber: "+639171234567",
    email: "ada@example.com",
    password: "secure-password",
  };

  const parse = (overrides: Record<string, unknown> = {}) =>
    registerSchema.safeParse({ ...validRegistration, ...overrides });

  it("accepts a valid registration with no middle name", () => {
    const result = parse();

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.middleName).toBeUndefined();
      expect(result.data.birthdate).toBeInstanceOf(Date);
    }
  });

  it("trims names and treats a blank middle name as omitted", () => {
    const result = parse({ firstName: " Ada ", middleName: "   " });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.firstName).toBe("Ada");
      expect(result.data.middleName).toBeUndefined();
    }
  });

  it("accepts a user who turns 18 today", () => {
    expect(parse({ birthdate: "2008-06-15" }).success).toBe(true);
  });

  it("rejects a user who turns 18 tomorrow", () => {
    expect(parse({ birthdate: "2008-06-16" }).success).toBe(false);
  });

  it("rejects a user under 18", () => {
    expect(parse({ birthdate: "2015-01-01" }).success).toBe(false);
  });

  it("rejects future and invalid birthdates", () => {
    expect(parse({ birthdate: "2030-01-01" }).success).toBe(false);
    expect(parse({ birthdate: "2000-02-30" }).success).toBe(false);
    expect(parse({ birthdate: "not-a-date" }).success).toBe(false);
    expect(parse({ birthdate: undefined }).success).toBe(false);
  });

  it("requires names and a valid E.164 phone number", () => {
    expect(parse({ firstName: " " }).success).toBe(false);
    expect(parse({ lastName: "" }).success).toBe(false);
    expect(parse({ phoneNumber: "" }).success).toBe(false);
    expect(parse({ phoneNumber: undefined }).success).toBe(false);
    expect(parse({ phoneNumber: "9171234567" }).success).toBe(false);
    expect(parse({ phoneNumber: "+63123" }).success).toBe(false);
    expect(parse({ phoneNumber: "+63abc1234567" }).success).toBe(false);
  });

  it("normalizes the phone number to E.164 and derives the country code", () => {
    const result = parse({ phoneNumber: "+63 917 123 4567" });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.phoneNumber).toEqual({
        e164: "+639171234567",
        countryCode: "+63",
      });
    }
  });

  it("ignores age and role supplied by the client", () => {
    const result = parse({ age: 99, role: "ADMIN" });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).not.toHaveProperty("age");
      expect(result.data).not.toHaveProperty("role");
    }
  });
});
