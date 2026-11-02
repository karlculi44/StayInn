import { Link } from "react-router-dom";
import { ButtonLink } from "../../components/ui/Button";
import { rooms } from "../shared";

const principles = [
  {
    number: "01",
    title: "Comfort without the fuss",
    description:
      "A calm, welcoming place to settle in, with the essentials thoughtfully taken care of.",
  },
  {
    number: "02",
    title: "Thoughtful details",
    description:
      "From a good night's rest to an easy arrival, the small things help make a stay feel right.",
  },
  {
    number: "03",
    title: "A stay your way",
    description:
      "Find a room that suits your trip and enjoy the freedom to make the stay your own.",
  },
];

export default function About() {
  return (
    <div className="overflow-hidden">
      <section className="relative isolate min-h-144 overflow-hidden sm:min-h-176">
        <img
          src={rooms[0].image}
          alt="StayInn room interior"
          fetchPriority="high"
          className="absolute inset-0 -z-20 h-full w-full object-cover"
        />
        <div className="absolute inset-0 -z-10 bg-linear-to-r from-[#10121b]/85 via-[#10121b]/55 to-[#10121b]/10" />
        <div className="mx-auto flex min-h-144 max-w-360 items-end px-5 pb-14 pt-28 sm:min-h-176 sm:px-8 sm:pb-20 lg:px-12">
          <div className="editorial-reveal max-w-3xl text-white">
            <p className="flex items-center gap-3 text-xs font-bold uppercase tracking-[0.24em] text-white/75">
              <span className="h-px w-9 bg-gold" />
              The StayInn story
            </p>
            <h1 className="mt-6 font-display text-5xl leading-[0.98] sm:text-7xl lg:text-8xl">
              A more thoughtful
              <span className="block text-white/75">way to stay.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-white/80 sm:text-lg sm:leading-8">
              A warm welcome, a restful room, and details that make it easy to
              feel at home.
            </p>
            <Link
              to="/rooms"
              className="mt-8 inline-flex items-center gap-3 rounded-full border border-white/50 px-5 py-3 text-sm font-semibold text-white backdrop-blur transition hover:border-white hover:bg-white hover:text-sage"
            >
              Find your room <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>
        <span className="absolute bottom-6 right-6 hidden text-xs font-medium uppercase tracking-[0.2em] text-white/70 sm:block lg:right-12">
          Comfort · Thoughtfulness · Welcome
        </span>
      </section>

      <section className="mx-auto grid max-w-360 gap-10 px-5 py-20 sm:px-8 md:grid-cols-[0.8fr_1.2fr] md:gap-16 lg:px-12 lg:py-28">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-gold">
            Our approach
          </p>
          <h2 className="mt-4 max-w-md font-display text-4xl leading-tight text-ink sm:text-5xl">
            Make room for a better stay.
          </h2>
        </div>
        <div className="max-w-2xl space-y-5 text-base leading-8 text-muted">
          <p>
            Whether you are visiting for a quick city break or taking time to
            recharge, your stay should feel simple from the moment you arrive.
            Our rooms are designed for comfort, and our team is here to help
            make the practical parts of travel feel easy.
          </p>
          <p>
            We keep our focus on warm hospitality and the thoughtful
            essentials—so you can spend less time figuring things out and more
            time enjoying your stay.
          </p>
          <p className="border-l-2 border-sage pl-5 font-display text-2xl leading-snug text-ink sm:text-3xl">
            “A good stay is made of the things that matter.”
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-360 px-5 pb-20 sm:px-8 lg:px-12 lg:pb-28">
        <div className="grid gap-6 md:grid-cols-[1.15fr_0.85fr] md:items-stretch">
          <div className="relative min-h-100 overflow-hidden rounded-4xl sm:min-h-136">
            <img
              src={rooms[1].image}
              alt="StayInn guest room"
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-linear-to-t from-[#10121b]/70 via-transparent to-transparent" />
            <p className="absolute bottom-6 left-6 max-w-sm font-display text-3xl text-white sm:bottom-8 sm:left-8 sm:text-4xl">
              A place to pause, settle in, and feel at home.
            </p>
          </div>
          <div className="stayinn-gradient-tint flex flex-col justify-between rounded-4xl p-7 sm:p-10">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-gold">
                What matters to us
              </p>
              <h2 className="mt-4 font-display text-3xl leading-tight text-ink sm:text-4xl">
                Hospitality in the details.
              </h2>
            </div>
            <div className="mt-8 divide-y divide-black/10 dark:divide-white/10">
              {principles.map((principle) => (
                <article
                  key={principle.number}
                  className="grid grid-cols-[2.5rem_1fr] gap-4 py-5 first:pt-0 last:pb-0"
                >
                  <p className="font-display text-xl text-sage">
                    {principle.number}
                  </p>
                  <div>
                    <h3 className="font-semibold text-ink">
                      {principle.title}
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-muted">
                      {principle.description}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-360 gap-10 px-5 pb-20 sm:px-8 md:grid-cols-[0.9fr_1.1fr] md:items-center lg:px-12 lg:pb-28">
        <div className="order-2 max-w-xl md:order-1">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-gold">
            Your time, your way
          </p>
          <h2 className="mt-4 font-display text-4xl leading-tight text-ink sm:text-5xl">
            Find a space that feels like yours.
          </h2>
          <p className="mt-5 text-base leading-7 text-muted">
            From a restful room to an easy arrival, we focus on the thoughtful
            essentials that let you make the most of your stay.
          </p>
          <ButtonLink to="/rooms" variant="secondary" className="mt-7 gap-2">
            Explore the rooms <span aria-hidden="true">↗</span>
          </ButtonLink>
        </div>
        <div className="relative order-1 min-h-88 sm:min-h-120 md:order-2">
          <img
            src={rooms[2].image}
            alt="StayInn room interior details"
            loading="lazy"
            decoding="async"
            className="absolute inset-y-0 right-0 h-full w-[88%] rounded-4xl object-cover"
          />
          <div className="editorial-glass absolute bottom-5 left-0 max-w-56 rounded-2xl p-5 sm:bottom-8 sm:max-w-64 sm:p-6">
            <p className="font-display text-2xl text-ink">
              Thoughtfully yours.
            </p>
            <p className="mt-2 text-sm leading-6 text-muted">
              A comfortable place to settle in, at your own pace.
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-360 px-5 pb-20 sm:px-8 lg:px-12 lg:pb-28">
        <div className="stayinn-gradient-panel relative isolate overflow-hidden rounded-4xl px-6 py-12 text-white sm:px-12 sm:py-16 lg:px-16">
          <div className="pointer-events-none absolute -right-20 -top-32 -z-10 size-96 rounded-full bg-cyan-300/10 blur-3xl" />
          <div className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-gold">
                Your stay starts here
              </p>
              <h2 className="mt-3 font-display text-4xl leading-tight sm:text-5xl">
                Find your place at StayInn.
              </h2>
              <p className="mt-4 max-w-lg text-base leading-7 text-white/75">
                Explore our rooms and find the right space for your visit.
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
