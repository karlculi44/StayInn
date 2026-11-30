import { api } from "./api";
import type { User } from "../context/auth-context";

export type AdminUser = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  profilePictureUrl: string | null;
  role: "ADMIN" | "GUEST" | "SUPERADMIN";
  createdAt: string;
};

export type ManagedUser = Omit<User, "profilePictureUrl"> & {
  updatedAt: string;
};

export type UpdateManagedUser = {
  firstName: string;
  middleName: string;
  lastName: string;
  email: string;
  birthdate?: string;
  phoneNumber?: string;
  role?: "ADMIN" | "GUEST";
  password?: string;
};

export const createUser = async (data: {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  role: Exclude<AdminUser["role"], "SUPERADMIN">;
}): Promise<AdminUser> => {
  const response = await api.post<AdminUser>("/users", data);
  return response.data;
};

export const getUsers = async (): Promise<AdminUser[]> => {
  const response = await api.get<AdminUser[]>("/users");
  return response.data;
};

export const getGuestUsers = async (): Promise<AdminUser[]> => {
  const response = await api.get<AdminUser[]>("/users/guests");
  return response.data;
};

export const getUser = async (id: string) => {
  const response = await api.get(`/users/${id}`);
  return response.data;
};

export const getUserForEdit = async (id: string): Promise<ManagedUser> => {
  const response = await api.get<ManagedUser>(`/users/${id}/edit`);
  return response.data;
};

export const updateUser = async (
  id: string,
  data: UpdateManagedUser,
): Promise<ManagedUser> => {
  const response = await api.patch<ManagedUser>(`/users/${id}`, data);
  return response.data;
};

export const updateUserRole = async (id: string, role: Exclude<AdminUser["role"], "SUPERADMIN">) => {
  const response = await api.patch(`/users/${id}/role`, { role });
  return response.data;
};

export const deleteUser = async (id: string) => {
  await api.delete(`/users/${id}`);
};
