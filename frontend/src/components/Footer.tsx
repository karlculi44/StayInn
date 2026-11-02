import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";

export default function Footer() {
  const { user, isLoading, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    try {
      await logout();
      navigate("/");
    } catch {
      // The auth provider already shows the error toast.
    }
  }

  return (
    <footer className="stayinn-gradient-panel relative isolate overflow-hidden text-white">
      <div className="pointer-events-none absolute -right-24 -top-40 -z-10 size-120 rounded-full bg-cyan-300/10 blur-3xl" />
      <div className="mx-auto grid max-w-360 gap-12 px-5 py-14 sm:px-8 md:grid-cols-[1.4fr_0.7fr_0.8fr] lg:px-12 lg:py-20">
        <div>
          <Link
            to="/"
            className="font-display text-3xl tracking-tight"
            aria-label="StayInn home"
          >
            stay<span className="text-gold">inn</span>
          </Link>
          <p className="mt-4 max-w-sm text-sm leading-7 text-white/70">
            Thoughtfully designed stays for people who value time well spent.
          </p>
          <Link
            to="/rooms"
            className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-white hover:text-gold"
          >
            Find your room <span aria-hidden="true">↗</span>
          </Link>
        </div>
        <nav aria-label="Footer navigation">
          <p className="mb-5 text-xs font-bold uppercase tracking-[0.2em] text-gold">
            Explore
          </p>
          <div className="grid gap-3 text-sm text-white/75">
            <Link to="/rooms" className="w-fit hover:text-white">
              Our rooms
            </Link>
            <Link to="/about" className="w-fit hover:text-white">
              About StayInn
            </Link>
            {!isLoading &&
              (user ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-fit text-left hover:text-white"
                >
                  Logout
                </button>
              ) : (
                <Link to="/login" className="w-fit hover:text-white">
                  Sign in
                </Link>
              ))}
            <Link to="/register" className="w-fit hover:text-white">
              Create account
            </Link>
          </div>
        </nav>
        <div>
          <p className="mb-5 text-xs font-bold uppercase tracking-[0.2em] text-gold">
            Contact
          </p>
          <div className="grid gap-3 text-sm leading-6 text-white/75">
            <a
              href="mailto:hello@stayinn.com"
              className="w-fit hover:text-white"
            >
              hello@stayinn.com
            </a>
            <a href="tel:+15550142024" className="w-fit hover:text-white">
              +1 (555) 014-2024
            </a>
          </div>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-360 flex-col gap-2 px-5 py-5 text-xs text-white/50 sm:px-8 md:flex-row md:items-center md:justify-between lg:px-12">
          <span>© 2025 StayInn. Made for slow mornings.</span>
          <Link to="/" className="w-fit hover:text-white/80">
            Your stay, considered.
          </Link>
        </div>
      </div>
    </footer>
  );
}
