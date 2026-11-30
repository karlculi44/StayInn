import type { Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { asyncHandler } from "../utils/asyncHandler.js";
import { prisma } from "../lib/prisma.js";
import { getStringParam } from "../utils/getParam.js";
import { AppError } from "../utils/AppError.js";
import { hashPassword } from "../utils/password.js";
import { calculateAge } from "../utils/age.js";
import type { z } from "zod";
import type { updateUserSchema } from "../schemas/user.schema.js";
import {
  getProfilePictureUrl,
  removeProfilePicture,
  readProfilePicture,
} from "../services/profilePicture.js";

const managedUserSelect = {
  id: true,
  firstName: true,
  middleName: true,
  lastName: true,
  birthdate: true,
  age: true,
  phoneCountryCode: true,
  phoneNumber: true,
  email: true,
  role: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

export const getUsers = asyncHandler(async (req: Request, res: Response) => {
  const users = await prisma.user.findMany({
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      profilePicture: true,
      role: true,
      createdAt: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  res.json(
    users.map(({ profilePicture, ...user }) => ({
      ...user,
      profilePictureUrl: profilePicture
        ? `/api/users/${encodeURIComponent(user.id)}/profile-picture?v=${encodeURIComponent(profilePicture)}`
        : null,
    })),
  );
});

export const getGuestUsers = asyncHandler(
  async (_req: Request, res: Response) => {
    const users = await prisma.user.findMany({
      where: { role: "GUEST" },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        profilePicture: true,
        role: true,
        createdAt: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    res.json(
      users.map(({ profilePicture, ...user }) => ({
        ...user,
        profilePictureUrl: profilePicture
          ? `/api/users/${encodeURIComponent(user.id)}/profile-picture?v=${encodeURIComponent(profilePicture)}`
          : null,
      })),
    );
  },
);

export const createUser = asyncHandler(async (req: Request, res: Response) => {
  const { firstName, lastName, email, password, role } = req.body;

  if (role === "ADMIN" && req.user?.role !== "SUPERADMIN") {
    throw new AppError("Only superadmins can create admins", 403);
  }

  const existingUser = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existingUser) {
    throw new AppError("Email unavailable", 409);
  }

  const hashedPassword = await hashPassword(password);

  try {
    const user = await prisma.user.create({
      data: {
        firstName,
        lastName,
        email,
        password: hashedPassword,
        role,
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        profilePicture: true,
        role: true,
        createdAt: true,
      },
    });

    const { profilePicture, ...createdUser } = user;
    res.status(201).json({
      ...createdUser,
      profilePictureUrl: getProfilePictureUrl(profilePicture),
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new AppError("Email unavailable", 409);
    }

    throw error;
  }
});

export const getUserProfilePicture = asyncHandler(
  async (req: Request, res: Response) => {
    const id = getStringParam(req.params.id, "user ID");
    const user = await prisma.user.findUnique({
      where: { id },
      select: { profilePicture: true },
    });

    if (!user?.profilePicture) {
      throw new AppError("Profile picture not found", 404);
    }

    const { image, contentType } = await readProfilePicture(
      user.profilePicture,
    );

    res
      .status(200)
      .type(contentType)
      .set("Cache-Control", "private, max-age=31536000, immutable")
      .set("Cross-Origin-Resource-Policy", "cross-origin")
      .set("X-Content-Type-Options", "nosniff")
      .send(image);
  },
);

export const getUserById = asyncHandler(async (req: Request, res: Response) => {
  const id = getStringParam(req.params.id, "user ID");

  const user = await prisma.user.findUnique({
    where: {
      id,
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      role: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  if (!user) {
    throw new AppError("User not found", 404);
  }

  res.json(user);
});

export const getUserForEdit = asyncHandler(async (req: Request, res: Response) => {
  const id = getStringParam(req.params.id, "user ID");
  const user = await prisma.user.findUnique({
    where: { id },
    select: managedUserSelect,
  });
  if (!user) {
    throw new AppError("User not found", 404);
  }
  if (req.user?.role !== "SUPERADMIN" && user.role !== "GUEST") {
    throw new AppError("You cannot edit this user", 403);
  }
  res.json(user);
});

export const updateUser = asyncHandler(async (req: Request, res: Response) => {
  const id = getStringParam(req.params.id, "user ID");
  const { firstName, middleName, lastName, birthdate, phoneNumber, email, role, password } =
    req.body as z.output<typeof updateUserSchema>;
  const hashedPassword = password ? await hashPassword(password) : undefined;

  try {
    const updatedUser = await prisma.$transaction(async (tx) => {
      const users = await tx.$queryRaw<{ role: string }[]>`
        SELECT "role" FROM "User" WHERE "id" = ${id} FOR UPDATE
      `;
      const user = users[0];
      if (!user) {
        throw new AppError("User not found", 404);
      }
      if (req.user?.role !== "SUPERADMIN" && user.role !== "GUEST") {
        throw new AppError("You cannot edit this user", 403);
      }
      if (role !== undefined) {
        if (req.user?.role !== "SUPERADMIN") {
          throw new AppError("Only superadmins can change user roles", 403);
        }
        if (req.user.userId === id || user.role === "SUPERADMIN") {
          throw new AppError("Cannot change a superadmin's role", 403);
        }
      }

      const result = await tx.user.update({
        where: { id },
        data: {
          ...(firstName !== undefined ? { firstName } : {}),
          ...(middleName !== undefined ? { middleName } : {}),
          ...(lastName !== undefined ? { lastName } : {}),
          ...(birthdate !== undefined ? { birthdate, age: calculateAge(birthdate) } : {}),
          ...(phoneNumber !== undefined
            ? { phoneCountryCode: phoneNumber.countryCode, phoneNumber: phoneNumber.e164 }
            : {}),
          ...(email !== undefined ? { email } : {}),
          ...(role !== undefined ? { role } : {}),
          ...(hashedPassword !== undefined ? { password: hashedPassword } : {}),
        },
        select: managedUserSelect,
      });
      if (hashedPassword !== undefined) {
        await tx.refreshToken.deleteMany({ where: { userId: id } });
      }
      return result;
    });
    res.json(updatedUser);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new AppError("Email unavailable", 409);
    }
    throw error;
  }
});

export const updateUserRole = asyncHandler(
  async (req: Request, res: Response) => {
    const id = getStringParam(req.params.id, "user ID");

    if (req.user?.userId === id) {
      throw new AppError("You cannot change your own role", 403);
    }

    if (req.user?.role !== "SUPERADMIN") {
      throw new AppError("Only superadmins can change user roles", 403);
    }

    const { role } = req.body;

    const user = await prisma.user.findUnique({
      where: {
        id,
      },
    });

    if (!user) {
      throw new AppError("User not found", 404);
    }

    if (user.role === "SUPERADMIN") {
      throw new AppError("Cannot change a superadmin's role", 403);
    }

    const updatedUser = await prisma.user.update({
      where: {
        id,
      },
      data: {
        role,
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        role: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    res.json(updatedUser);
  },
);

export const deleteUser = asyncHandler(async (req: Request, res: Response) => {
  const id = getStringParam(req.params.id, "user ID");

  if (req.user?.userId === id) {
    throw new AppError("You cannot delete your own account", 403);
  }

  const { profilePicture } = await prisma.$transaction(async (tx) => {
    // This lock serializes deletion with reservation inserts referencing this user.
    const lockedUsers = await tx.$queryRaw<{ id: string; role: string }[]>`
      SELECT "id", "role"
      FROM "User"
      WHERE "id" = ${id}
      FOR UPDATE
    `;

    const lockedUser = lockedUsers[0];
    if (!lockedUser) {
      throw new AppError("User not found", 404);
    }

    if (
      lockedUser.role === "SUPERADMIN" ||
      (lockedUser.role === "ADMIN" && req.user?.role !== "SUPERADMIN")
    ) {
      throw new AppError("You cannot delete this user", 403);
    }

    const activeReservation = await tx.reservation.findFirst({
      where: {
        userId: id,
        status: { in: ["PENDING", "CONFIRMED"] },
      },
      select: { id: true },
    });

    if (activeReservation) {
      throw new AppError(
        "Resolve pending or confirmed reservations before deleting this user",
        409,
      );
    }

    return tx.user.delete({
      where: { id },
      select: { profilePicture: true },
    });
  });

  if (profilePicture) {
    try {
      await removeProfilePicture(profilePicture);
    } catch (error: unknown) {
      console.error("Unable to remove deleted user's profile picture:", error);
    }
  }

  res.status(204).send();
});
