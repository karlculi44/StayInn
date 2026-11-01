import { api } from "./api";
import type { RoomListing } from "../types";
import type { RoomAvailabilityCalendar } from "../types/room-availability";

export const getRooms = async () => {
  const response = await api.get<RoomListing[]>("/rooms");

  // A misconfigured API URL can return an HTML string; fail instead of crashing the UI.
  if (!Array.isArray(response.data)) {
    throw new Error("Unexpected response from /rooms");
  }

  return response.data;
};

export const getAllRoomsForAdmin = async () => {
  const response = await api.get<RoomListing[]>("/rooms/admin");

  return response.data;
};

export const getAdminRoom = async (id: string): Promise<RoomListing> => {
  const response = await api.get<RoomListing>(`/rooms/admin/${id}`);

  return response.data;
};

export const getRoom = async (id: string): Promise<RoomListing> => {
  const response = await api.get<RoomListing>(`/rooms/${id}`);

  return response.data;
};

export const getRoomAvailabilityCalendar = async (
  roomId: string,
  start: string,
  end: string,
): Promise<RoomAvailabilityCalendar> => {
  const response = await api.get<RoomAvailabilityCalendar>(
    `/rooms/${roomId}/availability-calendar`,
    { params: { start, end } },
  );

  return response.data;
};

export const getAvailableRooms = async (
  checkIn: string,
  checkOut: string,
  excludeReservationId?: string,
) => {
  const response = await api.get<RoomListing[]>(
    excludeReservationId ? "/rooms/availability/admin" : "/rooms/availability",
    {
    params: {
      checkIn,
      checkOut,
      ...(excludeReservationId ? { excludeReservationId } : {}),
    },
    },
  );

  return response.data;
};

export const createRoom = async (roomNumber: string, roomTypeId: string) => {
  const response = await api.post("/rooms", {
    roomNumber,
    roomTypeId,
  });

  return response.data;
};

export const updateRoom = async (
  id: string,
  data: {
    roomNumber?: string;
    roomTypeId?: string;
    status?: string;
  },
) => {
  const response = await api.patch(`/rooms/${id}`, data);

  return response.data;
};

export const updateRoomStatus = async (
  id: string,
  status: "AVAILABLE" | "MAINTENANCE" | "INACTIVE",
  reason?: string,
) => {
  const response = await api.patch(`/rooms/${id}/status`, {
    status,
    ...(reason ? { reason } : {}),
  });

  return response.data;
};

export const deleteRoom = async (id: string) => {
  await api.delete(`/rooms/${id}`);
};
