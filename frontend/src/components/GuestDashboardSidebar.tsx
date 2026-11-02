import SidebarNavGroups from "./SidebarNavGroups";
import { guestNavigationItems } from "./guestNavigation";

export function GuestNavIcon({ name }: { name: (typeof guestNavigationItems)[number]["icon"] }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="mr-2 inline size-4 shrink-0 align-[-3px]"
    >
      {name === "overview" && (
        <>
          <rect x="3" y="3" width="8" height="8" rx="1.5" />
          <rect x="13" y="3" width="8" height="5" rx="1.5" />
          <rect x="13" y="10" width="8" height="11" rx="1.5" />
          <rect x="3" y="13" width="8" height="8" rx="1.5" />
        </>
      )}
      {name === "reservations" && (
        <>
          <rect x="5" y="4" width="14" height="17" rx="2" />
          <path d="M9 4V3h6v1m-7 6h8m-8 4h8m-8 4h5" />
        </>
      )}
      {name === "notifications" && (
        <>
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
          <path d="M10 21h4" />
        </>
      )}
      {name === "profile" && (
        <>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21a8 8 0 0 1 16 0" />
        </>
      )}
    </svg>
  );
}

export default function GuestDashboardSidebar() {
  const guestItems = guestNavigationItems.map((item) => ({
    ...item,
    icon: <GuestNavIcon name={item.icon} />,
    alternatePattern:
      item.to === "/dashboard/reservations" ? "/reservations/:id" : undefined,
  }));
  const groups = [
    {
      label: "My Stay",
      items: guestItems.filter((item) => item.to !== "/dashboard/profile"),
    },
    {
      label: "Account",
      items: guestItems.filter((item) => item.to === "/dashboard/profile"),
    },
  ];

  return (
    <aside className="dashboard-sidebar guest-dashboard-sidebar hidden w-full shrink-0 rounded-2xl p-3 md:sticky md:top-24 md:block md:self-start">
      <SidebarNavGroups groups={groups} ariaLabel="Guest dashboard" />
    </aside>
  );
}
