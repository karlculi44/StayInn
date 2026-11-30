import { Link, NavLink } from "react-router-dom";
import { ButtonLink } from "./ui/Button";
import { useAuth } from "../context/useAuth";
import MobileNavMenu from "./ui/MobileNavMenu";
import ProfileDropdown from "./ui/ProfileDropdown";
import LiveClock from "./LiveClock";
import ThemeToggle from "./ui/ThemeToggle";
import NotificationLink from "./ui/NotificationLink";
import { primaryNavigationItems } from "./primaryNavigation";
import PrimaryNavIcon from "./PrimaryNavIcon";
import { useUnreadNotificationCount } from "../hooks/useUnreadNotificationCount";
import { isAdminRole } from "../utils/roles";

export default function Navbar() {
  const { user, isLoading } = useAuth();
  const dashboardPath = isAdminRole(user?.role) ? "/admin" : "/dashboard";
  const links = [
    ...primaryNavigationItems,
    ...(user
      ? [{ label: "Dashboard", to: dashboardPath, icon: "dashboard" as const }]
      : []),
  ];
  const { unreadCount, refreshUnreadCount } = useUnreadNotificationCount();

  return (
    <header className="sticky top-0 z-30 h-20 border-b border-black/5 bg-cream">
      <div className="grid h-full w-full grid-cols-[1fr_auto] items-center px-4 sm:px-6 md:grid-cols-[1fr_auto_1fr] lg:px-8">
        <Link
          to="/"
          className="justify-self-start"
        >
          <img
            src="/favicon.svg"
            alt="StayInn"
            className="h-16 w-24 object-contain"
          />
        </Link>
        <nav className="hidden items-center justify-self-center gap-8 md:flex">
          {links.map((link) => (
            <NavLink
              key={link.label}
              to={link.to}
              className={({ isActive }) =>
                `flex items-center text-sm font-medium ${isActive ? "text-sage" : "text-muted hover:text-sage"}`
              }
            >
              <PrimaryNavIcon name={link.icon} />
              {link.label}
            </NavLink>
          ))}
        </nav>
        <div className="flex min-h-9 items-center justify-self-end gap-3 sm:min-w-52">
          {isAdminRole(user?.role) && (
            <div className="hidden lg:block">
              <LiveClock />
            </div>
          )}
          <div className="hidden md:block">
            <ThemeToggle />
          </div>
          {!isLoading &&
            (user ? (
              <>
                <div className="hidden md:block">
                  <NotificationLink
                    unreadCount={unreadCount}
                    onOpen={refreshUnreadCount}
                  />
                </div>
                <div className="hidden md:block">
                  <ProfileDropdown />
                </div>
              </>
            ) : (
              <>
                <NavLink
                  to="/login"
                  className="hidden text-sm font-semibold text-ink hover:text-sage md:block"
                >
                  Sign in
                </NavLink>
                <div className="cta-glow hidden md:block">
                  <ButtonLink to="/register" className="cta-3d px-4 py-2">
                    Book your stay
                  </ButtonLink>
                </div>
              </>
            ))}
          <MobileNavMenu />
        </div>
      </div>
    </header>
  );
}
