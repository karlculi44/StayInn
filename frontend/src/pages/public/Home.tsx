import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "../../components/ui/Button";
import { ButtonLink } from "../../components/ui/Button";
import { EmptyState, ErrorState, Loading } from "../../components/ui/States";
import { getRooms } from "../../services/room.service";
import type { RoomListing } from "../../types";
import { formatCurrency } from "../../utils/format";
import { getRoomTypeImage } from "../../utils/room-image";
import { rooms } from "../shared";

function RoomShowcaseCard({
  room,
  featured = false,
}: {
  room: RoomListing;
  featured?: boolean;
}) {
  const [hasImageError, setHasImageError] = useState(false);
  const image = getRoomTypeImage(room.roomType.name, room.roomType.image);

  return (
    <article
      className={`group relative isolate overflow-hidden rounded-3xl bg-white ${featured ? "min-h-112 md:min-h-144" : "min-h-92 md:min-h-108"}`}
    >
      {!hasImageError ? (
        <img
          src={image}
          alt={room.roomType.name}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 -z-20 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
          onError={() => setHasImageError(true)}
        />
      ) : (
        <div
          role="img"
          aria-label={`${room.roomType.name} image unavailable`}
          className="absolute inset-0 -z-20 bg-linear-to-br from-sage/15 via-(--app-sage-tint) to-cyan-500/10"
        />
      )}
      <div className="absolute inset-0 -z-10 bg-linear-to-t from-[#10121b]/90 via-[#10121b]/15 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-6 text-white sm:p-8">
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/70">
              Room {room.roomNumber}
            </p>
            <h3 className="mt-2 font-display text-3xl sm:text-4xl">
              {room.roomType.name}
            </h3>
            <p className="mt-2 max-w-md text-sm leading-6 text-white/75">
              {room.roomType.description}
            </p>
          </div>
          <Link
            to={`/rooms/${room.id}`}
            aria-label={`View ${room.roomType.name}, room ${room.roomNumber}`}
            className="grid size-12 shrink-0 place-items-center rounded-full border border-white/40 bg-white/10 text-lg backdrop-blur transition group-hover:bg-white group-hover:text-sage"
          >
            <span aria-hidden="true">↗</span>
          </Link>
        </div>
        <div className="mt-5 flex items-center justify-between border-t border-white/25 pt-4 text-sm">
          <span className="text-white/75">
            Up to {room.roomType.capacity} guests
          </span>
          <span className="font-semibold">
            {formatCurrency(Number(room.roomType.pricePerNight))}
            <span className="font-normal text-white/70"> / night</span>
          </span>
        </div>
      </div>
      {featured && (
        <span className="absolute left-6 top-6 rounded-full border border-white/35 bg-black/15 px-3 py-1.5 text-xs font-medium text-white backdrop-blur sm:left-8 sm:top-8">
          A closer look at StayInn
        </span>
      )}
    </article>
  );
}

export default function Home() {
  const [featuredRooms, setFeaturedRooms] = useState<RoomListing[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [heroImage, setHeroImage] = useState(rooms[0].image);

  useEffect(() => {
    let isMounted = true;

    const fetchRooms = async () => {
      setIsLoading(true);
      setHasError(false);

      try {
        const data = await getRooms();
        if (isMounted) {
          setFeaturedRooms(data.slice(0, 3));
          if (data[0]) {
            setHeroImage(
              getRoomTypeImage(data[0].roomType.name, data[0].roomType.image),
            );
          }
        }
      } catch {
        if (isMounted) {
          setHasError(true);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    void fetchRooms();

    return () => {
      isMounted = false;
    };
  }, [retryCount]);

  return (
    <div className="overflow-hidden">
      <section className="relative mx-auto max-w-360 px-4 pb-14 pt-8 sm:px-6 lg:px-10 lg:pb-24 lg:pt-12">
        <div className="grid items-center gap-8 lg:grid-cols-[0.82fr_1.18fr] lg:gap-10">
          <div className="editorial-reveal relative z-10 py-8 lg:py-14">
            <p className="flex items-center gap-3 text-xs font-bold uppercase tracking-[0.24em] text-gold">
              <span className="h-px w-9 bg-gold" />
              StayInn · Your stay, considered
            </p>
            <h1 className="mt-7 max-w-2xl font-display text-5xl leading-[0.98] tracking-tight text-ink sm:text-6xl lg:text-7xl xl:text-8xl">
              Come for the room.
              <span className="stayinn-gradient-text mt-2 block">
                Stay for the feeling.
              </span>
            </h1>
            <p className="mt-7 max-w-md text-base leading-7 text-muted sm:text-lg sm:leading-8">
              A calm, comfortable place to settle in, with thoughtful details
              and a warm welcome every time you stay.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <ButtonLink to="/rooms" className="gap-2 px-6 py-3">
                Find your room <span aria-hidden="true">↗</span>
              </ButtonLink>
              <Link
                to="/about"
                className="rounded-full px-4 py-3 text-sm font-semibold text-ink hover:text-sage"
              >
                Get to know us
              </Link>
            </div>
            <div className="mt-12 flex items-center gap-4 border-t border-black/10 pt-5 dark:border-white/10">
              <div className="flex -space-x-3" aria-hidden="true">
                {[rooms[0].image, rooms[1].image, rooms[2].image].map(
                  (image, index) => (
                    <img
                      key={image}
                      src={image}
                      alt=""
                      className="size-10 rounded-full border-2 border-cream object-cover"
                      style={{ zIndex: 3 - index }}
                    />
                  ),
                )}
              </div>
              <p className="max-w-52 text-xs leading-5 text-muted">
                Thoughtful rooms, restful stays, and space to make it your own.
              </p>
            </div>
          </div>

          <div className="editorial-reveal relative min-h-100 sm:min-h-136 lg:min-h-168">
            <div className="absolute inset-0 overflow-hidden rounded-4xl sm:rounded-[2.5rem]">
              <img
                src={heroImage}
                alt="A StayInn guest room interior"
                fetchPriority="high"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-linear-to-t from-[#10121b]/45 via-transparent to-white/10" />
            </div>
            <div className="editorial-glass absolute -bottom-5 left-4 right-4 rounded-2xl p-4 sm:bottom-8 sm:-left-12 sm:right-auto sm:w-[18rem] sm:p-5">
              <p className="text-[0.65rem] font-bold uppercase tracking-[0.2em] text-gold">
                A little room to reset
              </p>
              <p className="mt-2 font-display text-2xl text-ink">
                Settle in, your way.
              </p>
              <Link
                to="/rooms"
                className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-sage hover:gap-3"
              >
                Explore the rooms <span aria-hidden="true">→</span>
              </Link>
            </div>
            <span className="absolute right-4 top-4 rounded-full border border-white/40 bg-black/15 px-4 py-2 text-xs font-medium text-white backdrop-blur sm:right-6 sm:top-6">
              Thoughtful stays at StayInn
            </span>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-360 px-4 py-20 sm:px-6 lg:px-10 lg:py-28">
        <div className="mb-10 flex flex-col justify-between gap-5 md:mb-14 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-gold">
              Find your place
            </p>
            <h2 className="mt-3 max-w-xl font-display text-4xl leading-tight text-ink sm:text-5xl">
              Rooms made for unwinding.
            </h2>
          </div>
          <Link
            to="/rooms"
            className="inline-flex items-center gap-2 text-sm font-semibold text-sage hover:gap-3"
          >
            Explore all rooms <span aria-hidden="true">→</span>
          </Link>
        </div>
        {isLoading && <Loading label="Finding your room..." />}
        {!isLoading && hasError && (
          <div className="space-y-4">
            <ErrorState message="We couldn't load rooms right now. Please try again." />
            <div className="text-center">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setRetryCount((count) => count + 1)}
              >
                Try again
              </Button>
            </div>
          </div>
        )}
        {!isLoading && !hasError && featuredRooms.length === 0 && (
          <EmptyState
            title="No rooms to display"
            message="Please check back later for room listings."
          />
        )}
        {!isLoading && !hasError && featuredRooms.length > 0 && (
          <div className="grid gap-5 md:grid-cols-2 md:items-start lg:grid-cols-[1.15fr_0.85fr]">
            <RoomShowcaseCard room={featuredRooms[0]} featured />
            <div className="grid gap-5 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-1">
              {featuredRooms.slice(1).map((room) => (
                <RoomShowcaseCard key={room.id} room={room} />
              ))}
            </div>
          </div>
        )}
      </section>

      <section className="stayinn-gradient-tint relative isolate overflow-hidden py-20 sm:py-24">
        <div className="pointer-events-none absolute -right-20 top-0 -z-10 size-80 rounded-full bg-sage/10 blur-3xl" />
        <div className="mx-auto max-w-360 px-4 sm:px-6 lg:px-10">
          <div className="grid gap-12 lg:grid-cols-[0.7fr_1.3fr] lg:items-start">
            <div className="max-w-md">
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-gold">
                The StayInn feeling
              </p>
              <h2 className="mt-4 font-display text-4xl leading-tight text-ink sm:text-5xl">
                The little things make a stay.
              </h2>
              <p className="mt-5 text-base leading-7 text-muted">
                We keep our focus on warm hospitality and the thoughtful
                essentials, so your stay feels simple from the moment you
                arrive.
              </p>
              <Link
                to="/about"
                className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-sage hover:gap-3"
              >
                More about StayInn <span aria-hidden="true">→</span>
              </Link>
            </div>
            <div className="grid divide-y divide-black/10 dark:divide-white/10 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              {[
                {
                  number: "01",
                  title: "Made for unwinding",
                  description:
                    "A calm, comfortable place with space to settle in and reset.",
                },
                {
                  number: "02",
                  title: "Thoughtful details",
                  description:
                    "The small things help make your stay feel a little easier.",
                },
                {
                  number: "03",
                  title: "Stay your way",
                  description:
                    "Find a room that suits your trip and make it your own.",
                },
              ].map((item) => (
                <article
                  key={item.number}
                  className="py-6 sm:px-6 sm:py-2 lg:px-8"
                >
                  <p className="font-display text-3xl text-sage">
                    {item.number}
                  </p>
                  <h3 className="mt-7 font-semibold text-ink">{item.title}</h3>
                  <p className="mt-3 text-sm leading-6 text-muted">
                    {item.description}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-360 gap-10 px-4 py-20 sm:px-6 md:grid-cols-[1.1fr_0.9fr] md:items-center lg:px-10 lg:py-28">
        <div className="relative min-h-88 sm:min-h-120">
          <img
            src={rooms[1].image}
            alt="StayInn room interior"
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-[86%] rounded-4xl object-cover"
          />
          <img
            src={rooms[2].image}
            alt="Interior details of a StayInn room"
            loading="lazy"
            decoding="async"
            className="absolute bottom-0 right-0 h-40 w-44 rounded-2xl border-4 border-cream object-cover shadow-xl sm:h-56 sm:w-64"
          />
          <span className="editorial-glass absolute left-5 top-5 rounded-full px-4 py-2 text-xs font-semibold text-ink">
            The StayInn story
          </span>
        </div>
        <div className="max-w-xl py-4 md:pl-8">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-gold">
            A more thoughtful way to stay
          </p>
          <h2 className="mt-4 font-display text-4xl leading-tight text-ink sm:text-5xl">
            A warm welcome, room to breathe.
          </h2>
          <p className="mt-6 text-base leading-7 text-muted">
            StayInn is a calm, comfortable place in the heart of the city. We
            believe a good stay is made of the things that matter: a warm
            welcome, a restful room, and details that make it easy to feel at
            home.
          </p>
          <ButtonLink to="/about" variant="secondary" className="mt-8 gap-2">
            Discover our story <span aria-hidden="true">↗</span>
          </ButtonLink>
        </div>
      </section>

      <section className="mx-auto max-w-360 px-4 pb-20 sm:px-6 lg:px-10 lg:pb-28">
        <div className="stayinn-gradient-panel relative isolate overflow-hidden rounded-4xl px-6 py-12 text-white sm:px-12 sm:py-16 lg:px-16">
          <div className="pointer-events-none absolute -right-16 -top-32 -z-10 size-96 rounded-full bg-cyan-300/10 blur-3xl" />
          <div className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-gold">
                Your next stay
              </p>
              <h2 className="mt-3 font-display text-4xl leading-tight sm:text-5xl">
                Make yourself at home.
              </h2>
              <p className="mt-4 max-w-lg text-base leading-7 text-white/75">
                Find a room that feels right and start planning your time at
                StayInn.
              </p>
            </div>
            <ButtonLink
              to="/rooms"
              variant="ghost"
              className="stayinn-gradient-light-action gap-2"
            >
              Explore rooms <span aria-hidden="true">↗</span>
            </ButtonLink>
          </div>
        </div>
      </section>
    </div>
  );
}
