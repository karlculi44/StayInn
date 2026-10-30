import type { NextFunction, Request, Response } from "express";
import type {
  AdminAvailabilityQuery,
  AvailabilityQuery,
  RoomCalendarAvailabilityQuery,
} from "../schemas/room.schema.js";
import { AppError } from "../utils/AppError.js";
import { prisma } from "../lib/prisma.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { getStringParam } from "../utils/getParam.js";

export const getRooms = asyncHandler(async (req: Request, res: Response) => {
  const rooms = await prisma.room.findMany({
    where: {
      status: "AVAILABLE",
    },
    include: {
      roomType: true,
    },
  });

  res.json(rooms);
});

export const getAllRoomsForAdmin = asyncHandler(
  async (_req: Request, res: Response) => {
    const rooms = await prisma.room.findMany({
      include: {
        roomType: true,
      },
    });

    res.json(rooms);
  },
);

export const getAdminRoomById = asyncHandler(
  async (req: Request, res: Response) => {
    const id = getStringParam(req.params.id, "room ID");
    const room = await prisma.room.findUnique({
      where: { id },
      include: { roomType: true },
    });

    if (!room) {
      throw new AppError("Room not found", 404);
    }

    res.json(room);
  },
);

export const getRoomById = asyncHandler(async (req: Request, res: Response) => {
  const id = getStringParam(req.params.id, "room ID");

  const room = await prisma.room.findFirst({
    where: {
      id,
      status: "AVAILABLE",
    },
    include: {
      roomType: true,
    },
  });

  if (!room) {
    throw new AppError("Room not found", 404);
  }

  res.json(room);
});

export const createRoom = asyncHandler(async (req: Request, res: Response) => {
  const { roomNumber, roomTypeId } = req.body;

  const roomType = await prisma.roomType.findUnique({
    where: {
      id: roomTypeId,
    },
  });

  if (!roomType) {
    throw new AppError("Room type not found", 404);
  }

  const existingRoom = await prisma.room.findUnique({
    where: {
      roomNumber,
    },
  });

  if (existingRoom) {
    throw new AppError("Room number already exists", 409);
  }

  const room = await prisma.room.create({
    data: {
      roomNumber,
      roomTypeId,
    },
    include: {
      roomType: true,
    },
  });

  res.status(201).json(room);
});

export const updateRoom = asyncHandler(async (req: Request, res: Response) => {
  const id = getStringParam(req.params.id, "room ID");

  const { roomNumber, roomTypeId } = req.body;

  const room = await prisma.room.findUnique({
    where: { id },
  });

  if (!room) {
    throw new AppError("Room not found", 404);
  }

  if (roomTypeId) {
    const roomType = await prisma.roomType.findUnique({
      where: { id: roomTypeId },
    });

    if (!roomType) {
      throw new AppError("Room type not found", 404);
    }
  }

  if (roomNumber) {
    const existingRoom = await prisma.room.findUnique({
      where: { roomNumber },
    });

    if (existingRoom && existingRoom.id !== id) {
      throw new AppError("Room number already exists", 409);
    }
  }

  const updatedRoom = await prisma.room.update({
    where: { id },
    data: {
      roomNumber,
      roomTypeId,
    },
    include: {
      roomType: true,
    },
  });

  res.json(updatedRoom);
});

export const updateRoomStatus = asyncHandler(
  async (req: Request, res: Response) => {
    const id = getStringParam(req.params.id, "room ID");
    const { status, reason } = req.body;
    const adminId = req.user?.userId;

    if (!adminId) {
      throw new AppError("Authentication required", 401);
    }

    const updatedRoom = await prisma.$transaction(async (tx) => {
      // Lock the room so booking creation and status changes
      // can coordinate on the same database row.
      const lockedRooms = await tx.$queryRaw<{ id: string }[]>`
        SELECT "id"
        FROM "Room"
        WHERE "id" = ${id}
        FOR UPDATE
      `;

      if (lockedRooms.length === 0) {
        throw new AppError("Room not found", 404);
      }

      const room = await tx.room.findUnique({
        where: { id },
      });

      if (!room) {
        throw new AppError("Room not found", 404);
      }

      // A no-op should not require a reason or create history.
      if (room.status === status) {
        return tx.room.findUniqueOrThrow({
          where: { id },
          include: { roomType: true },
        });
      }

      if (status !== "AVAILABLE" && !reason) {
        throw new AppError("A reason is required for this room status", 400);
      }

      if (status !== "AVAILABLE") {
        const conflictingReservation = await tx.reservation.findFirst({
          where: {
            roomId: id,
            status: {
              in: ["PENDING", "CONFIRMED"],
            },
            checkOut: {
              gt: new Date(),
            },
          },
          select: {
            id: true,
          },
        });

        if (conflictingReservation) {
          throw new AppError(
            "This room has an active or upcoming reservation and cannot be marked unavailable",
            409,
          );
        }
      }

      const updated = await tx.room.update({
        where: { id },
        data: { status },
        include: { roomType: true },
      });

      await tx.roomStatusHistory.create({
        data: {
          roomId: id,
          adminId,
          previousStatus: room.status,
          newStatus: status,
          reason: reason ?? "Room restored to available status",
        },
      });

      return updated;
    });

    res.json(updatedRoom);
  },
);

export const deleteRoom = asyncHandler(async (req: Request, res: Response) => {
  const id = getStringParam(req.params.id, "room ID");

  const room = await prisma.room.findUnique({
    where: { id },
  });

  if (!room) {
    throw new AppError("Room not found", 404);
  }

  await prisma.room.delete({
    where: { id },
  });

  res.status(204).send();
});

export const getAvailableRooms = async (req: Request, res: Response) => {
  const { checkIn, checkOut } = req.validated as AvailabilityQuery;

  const rooms = await prisma.room.findMany({
    where: {
      status: "AVAILABLE",
      reservations: {
        none: {
          status: {
            not: "CANCELLED",
          },
          checkIn: {
            lt: new Date(checkOut),
          },
          checkOut: {
            gt: new Date(checkIn),
          },
        },
      },
    },
    include: {
      roomType: true,
    },
  });

  res.json(rooms);
};

export const getAvailableRoomsForAdmin = asyncHandler(
  async (req: Request, res: Response) => {
    const { checkIn, checkOut, excludeReservationId } =
      req.validated as AdminAvailabilityQuery;
    const reservation = await prisma.reservation.findUnique({
      where: { id: excludeReservationId },
      select: { status: true },
    });

    if (!reservation) {
      throw new AppError("Reservation not found", 404);
    }

    if (reservation.status !== "PENDING" && reservation.status !== "CONFIRMED") {
      throw new AppError(
        "Only pending or confirmed reservations can be edited",
        400,
      );
    }

    const rooms = await prisma.room.findMany({
      where: {
        status: "AVAILABLE",
        reservations: {
          none: {
            id: { not: excludeReservationId },
            status: { not: "CANCELLED" },
            checkIn: { lt: checkOut },
            checkOut: { gt: checkIn },
          },
        },
      },
      include: { roomType: true },
    });

    res.json(rooms);
  },
);

export const getRoomAvailabilityCalendar = asyncHandler(
  async (req: Request, res: Response) => {
    const id = getStringParam(req.params.id, "room ID");
    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        id,
      )
    ) {
      throw new AppError("Invalid room ID", 400);
    }

    const { start, end } =
      req.validated as RoomCalendarAvailabilityQuery;
    const room = await prisma.room.findFirst({
      where: { id, status: "AVAILABLE" },
      select: {
        roomNumber: true,
        roomType: { select: { name: true } },
      },
    });

    if (!room) {
      throw new AppError("Room not found", 404);
    }

    const startDate = new Date(`${start}T00:00:00.000Z`);
    const endDate = new Date(`${end}T00:00:00.000Z`);
    const firstOccupiedDay = new Date(startDate);
    firstOccupiedDay.setUTCDate(firstOccupiedDay.getUTCDate() + 1);
    const reservations = await prisma.reservation.findMany({
      where: {
        roomId: id,
        status: { in: ["PENDING", "CONFIRMED"] },
        checkIn: { lt: endDate },
        checkOut: { gte: firstOccupiedDay },
      },
      select: { checkIn: true, checkOut: true },
      orderBy: { checkIn: "asc" },
    });

    res.json({
      room: {
        roomNumber: room.roomNumber,
        roomType: room.roomType.name,
      },
      occupiedDates: reservations.map((reservation) => ({
        start: reservation.checkIn.toISOString().slice(0, 10),
        end: reservation.checkOut.toISOString().slice(0, 10),
      })),
    });
  },
);
