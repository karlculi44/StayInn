export type RoomAvailabilityCalendar = {
  room: {
    roomNumber: string;
    roomType: string;
  };
  occupiedDates: Array<{
    start: string;
    end: string;
  }>;
};
