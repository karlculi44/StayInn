import SidebarNavGroups from "./SidebarNavGroups";
import { adminNavigationItems } from "./adminNavigation";

type AdminNavIconName = (typeof adminNavigationItems)[number]["icon"];

export function AdminNavIcon({ name }: { name: AdminNavIconName }) {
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
      {name === "notifications" && (
        <>
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
          <path d="M10 21h4" />
        </>
      )}
      {name === "rooms" && (
        <>
          <path d="M3 18v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5" />
          <path d="M3 16h18M5 11V7a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v4" />
          <path d="M12 11V9a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v2M3 18v2m18-2v2" />
        </>
      )}
      {name === "roomStatusHistory" && (
        <>
          <path d="M3 12a9 9 0 1 0 2.6-6.4L3 8" />
          <path d="M3 3v5h5m4-1v5l3 2" />
        </>
      )}
      {name === "roomTypes" && (
        <>
          <path d="M3 21V8l9-5 9 5v13" />
          <path d="M9 21v-8h6v8M7 9h.01M12 9h.01M17 9h.01" />
        </>
      )}
      {name === "reservations" && (
        <>
          <rect x="5" y="4" width="14" height="17" rx="2" />
          <path d="M9 4V3h6v1m-7 6h8m-8 4h8m-8 4h5" />
        </>
      )}
      {name === "calendar" && (
        <>
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M16 3v4M8 3v4M3 10h18" />
        </>
      )}
      {name === "users" && (
        <>
          <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <circle cx="10" cy="7" r="4" />
          <path d="M20 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" />
        </>
      )}
    </svg>
  );
}

export default function AdminSidebar() {
  const groups = Array.from(
    new Set(adminNavigationItems.map((item) => item.category)),
  ).map((label) => ({
    label,
    items: adminNavigationItems
      .filter((item) => item.category === label)
      .map((item) => ({
        ...item,
        end: item.to === "/admin",
        icon: <AdminNavIcon name={item.icon} />,
      })),
  }));

  return (
    <aside className="dashboard-sidebar hidden w-full shrink-0 border-b border-black/5 p-4 md:block lg:fixed lg:inset-y-0 lg:left-0 lg:top-20 lg:z-20 lg:flex lg:h-[calc(100vh-80px)] lg:w-64 lg:flex-col lg:overflow-y-auto lg:border-b-0 lg:border-r lg:p-5">
      <div className="dashboard-sidebar-heading mb-5 flex items-center gap-3 px-2 py-2">
        <span className="dashboard-sidebar-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none">
            <path d="M4 20V8l8-4 8 4v12M8 20v-6h8v6M8 9h.01M12 9h.01M16 9h.01" />
          </svg>
        </span>
        <span>
          <span className="block text-sm font-semibold text-ink">
            Management
          </span>
          <span className="mt-0.5 block text-[0.65rem] font-medium uppercase tracking-[0.16em] text-muted">
            StayInn dashboard
          </span>
        </span>
      </div>
      <SidebarNavGroups groups={groups} ariaLabel="Admin management" />
      <div className="sidebar-architecture" aria-hidden="true">
        <svg viewBox="0 0 256 170" fill="none" preserveAspectRatio="xMidYMax slice">
          <defs>
            <pattern id="city-grid-a" width="6" height="7" patternUnits="userSpaceOnUse">
              <path d="M0 .5h6M3 0v7" />
            </pattern>
            <pattern id="city-grid-b" width="5" height="5" patternUnits="userSpaceOnUse">
              <path d="M0 .5h5" />
            </pattern>
            <pattern id="city-grid-c" width="4" height="6" patternUnits="userSpaceOnUse">
              <path d="M.5 0v6" />
            </pattern>
          </defs>
          <g className="city-layer city-far">
            <path className="city-body" d="M6 160V82h26v78M32 160V96h18v64M70 160V70l14-10 14 10v90M196 160V86h22v74M218 160V70h18v90M236 160V100h16v60" />
            <path d="M12 82v-10M19 82V68M77 62V50M84 60V44M89 62V52M222 70V58M228 70V62" />
            <path d="M6 90h26M6 104h26M6 118h26M70 84h28M70 98h28M70 112h28M196 100h22M218 84h18M218 100h18" />
          </g>
          <g className="city-layer city-mid">
            <path className="city-body" d="M40 160V60h30v100Z" />
            <path d="M40 72h30M40 160V60l5-6h20l5 6M55 54V30M55 30l-2 8M55 30l2 8M47 60v100M63 60v100" />
            <rect className="city-windows" x="49" y="76" width="12" height="78" fill="url(#city-grid-b)" stroke="none" />
            <path className="city-body" d="M96 160V44l22-14 22 14v116Z" />
            <path d="M96 44h44M96 66h44M96 90h44M118 30V8M118 8l-3 14M118 8l3 14M106 44v116M130 44v116" />
            <rect className="city-windows" x="100" y="48" width="36" height="108" fill="url(#city-grid-a)" stroke="none" />
            <path className="city-body" d="M146 160V76h14V58h18v18h8v84Z" />
            <path d="M146 76h14M160 58h18M160 76h26M168 58V44M152 160V76M180 160V76" />
            <rect className="city-windows" x="154" y="82" width="26" height="72" fill="url(#city-grid-c)" stroke="none" />
            <path className="city-body" d="M186 160V92l16-10h16v78Z" />
            <path d="M186 92h32M202 82v78M194 160V92M210 160V82" />
          </g>
          <g className="city-layer city-front">
            <path className="city-body" d="M0 160v-34h22v34M22 160v-24h30v24" />
            <path d="M0 134h22M0 142h22M0 150h22M22 144h30M22 152h30M30 160v-24M40 160v-24" />
            <path className="city-body" d="M72 160v-46c0-6 4-10 10-10h14c6 0 10 4 10 10v46Z" />
            <path d="M72 120h34M72 132h34M72 144h34M89 104v56M80 104v56M98 104v56" />
            <path className="city-body" d="M122 160v-38h30v38M164 160v-30l14-8h22v38M206 160v-34h22v34M228 160v-22h28v22" />
            <path d="M122 132h30M122 144h30M137 122v38M164 142h36M164 152h36M182 122v38M206 138h22M206 150h22M217 126v34M228 148h28M242 138v22" />
          </g>
          <path className="city-ground" d="M0 160h256" />
        </svg>
      </div>
    </aside>
  );
}
