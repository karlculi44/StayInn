import { useState, type ReactNode } from "react";
import { Link, matchPath, useLocation } from "react-router-dom";

type SidebarNavItem = {
  label: string;
  to: string;
  end?: boolean;
  icon?: ReactNode;
  alternatePattern?: string;
};

type SidebarNavGroup = { label: string; items: SidebarNavItem[] };

function isItemActive(item: SidebarNavItem, pathname: string) {
  return Boolean(
    matchPath({ path: item.to, end: item.end ?? false }, pathname) ||
      (item.alternatePattern && matchPath(item.alternatePattern, pathname)),
  );
}

export default function SidebarNavGroups({
  groups,
  ariaLabel,
}: {
  groups: SidebarNavGroup[];
  ariaLabel: string;
}) {
  const { pathname } = useLocation();
  const [expanded, setExpanded] = useState<{
    pathname: string;
    groups: Record<string, boolean>;
  }>({ pathname, groups: {} });

  return (
    <nav aria-label={ariaLabel} className="dashboard-sidebar-nav grid gap-2">
      {groups.map((group) => {
        const active = group.items.some((item) => isItemActive(item, pathname));
        const override =
          expanded.pathname === pathname
            ? expanded.groups[group.label]
            : undefined;
        const open = override ?? active;
        const groupId = `sidebar-group-${group.label
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")}`;

        return (
          <section key={group.label}>
            <button
              type="button"
              aria-expanded={open}
              aria-controls={groupId}
              onClick={() =>
                setExpanded({
                  pathname,
                  groups: {
                    ...(expanded.pathname === pathname ? expanded.groups : {}),
                    [group.label]: !open,
                  },
                })
              }
              className="dashboard-sidebar-group flex min-h-10 w-full items-center justify-between rounded-xl px-3 text-left text-[0.68rem] font-bold uppercase tracking-[0.14em] text-muted hover:bg-cream/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage"
            >
              {group.label}
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className={`size-4 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
            <div
              id={groupId}
              className={`nav-group-collapse ${open ? "is-open" : ""}`}
              inert={!open}
            >
              <div className="min-h-0 overflow-hidden">
                <div className="dashboard-sidebar-items grid gap-1 pb-2 pl-2">
                  {group.items.map((item) => {
                    const selected = isItemActive(item, pathname);
                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        aria-current={selected ? "page" : undefined}
                        className={`dashboard-sidebar-link flex min-h-10 items-center rounded-xl px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage ${selected ? "bg-sage font-bold text-white" : "text-muted hover:bg-cream hover:text-ink"}`}
                      >
                        {item.icon}
                        {item.label}
                        {selected && (
                          <span aria-hidden="true" className="ml-auto">
                            •
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        );
      })}
    </nav>
  );
}
