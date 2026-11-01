import { api } from "./api";

export type DashboardStats = {
  totalUsers: number;
  totalRooms: number;
  availableRooms: number;
  totalReservations: number;
  pendingReservations: number;
  confirmedReservations: number;
  completedReservations: number;
  cancelledReservations: number;
};

export type MonthlyBookingTrend = {
  period: string;
  periodEnd: string;
  reservationCount: number;
};

export const getDashboardStats = async (): Promise<DashboardStats> => {
  const response = await api.get<DashboardStats>("/admin/dashboard");

  return response.data;
};

export type OverviewReservation = {
  id: string;
  referenceId: string;
  checkIn: string;
  checkOut: string;
  status: string;
  createdAt: string;
  user: { id: string; firstName: string; lastName: string } | null;
  room: { id: string; roomNumber: string; roomType: { name: string } };
};

export type OverviewPendingRequest = {
  id: string;
  type: "EDIT" | "CANCELLATION";
  createdAt: string;
  reservation: { id: string; referenceId: string };
  guest: { id: string; firstName: string; lastName: string } | null;
};

export type DashboardOverview = {
  recentReservations: OverviewReservation[];
  pendingReservations: OverviewReservation[];
  pendingReservationCount: number;
  pendingRequests: OverviewPendingRequest[];
  pendingRequestCount: number;
  upcomingCheckIns: OverviewReservation[];
};

export const getDashboardOverview = async (): Promise<DashboardOverview> => {
  const response = await api.get<DashboardOverview>("/admin/dashboard/overview");

  return response.data;
};

export type BookingTrendRange = "7d" | "30d" | "90d" | "6m" | "12m" | "custom";

export type BookingTrendGranularity = "day" | "week" | "month";

export type BookingTrendsResponse = {
  range: BookingTrendRange;
  timeZone: string;
  startDate: string;
  endDate: string;
  granularity: BookingTrendGranularity;
  data: MonthlyBookingTrend[];
};

export const getMonthlyBookingTrends = async (
  range: BookingTrendRange = "30d",
  customRange?: { startDate: string; endDate: string },
): Promise<BookingTrendsResponse> => {
  const response = await api.get<BookingTrendsResponse>(
    "/admin/dashboard/monthly-booking-trends",
    { params: range === "custom" ? { range, ...customRange } : { range } },
  );

  return response.data;
};
