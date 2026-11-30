import { createContext } from "react";

export type User = {
  id: string;
  firstName: string;
  middleName: string | null;
  lastName: string;
  birthdate: string | null;
  age: number | null;
  phoneCountryCode: string | null;
  phoneNumber: string | null;
  email: string;
  profilePictureUrl: string | null;
  role: "GUEST" | "ADMIN" | "SUPERADMIN";
  createdAt: string;
};

type AuthContextValue = {
  user: User | null;
  isLoading: boolean;
  setUser: (user: User | null) => void;
  login: (user: User) => void;
  logout: () => Promise<void>;
};

export const AuthContext = createContext<AuthContextValue | undefined>(
  undefined,
);
