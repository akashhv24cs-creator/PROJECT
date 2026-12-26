import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight, MapPin } from "lucide-react";
import { DESTINATIONS } from "../../data/destinations";
import "./Destinations.css";

const firstSix = ["coorg", "ooty", "chikmagalur", "wayanad", "goa", "hampi"];
const cards = [
  ...firstSix.map((id) => DESTINATIONS.find((place) => place.id === id)),
  ...DESTINATIONS.filter((place) => !firstSix.includes(place.id)),
]
  .filter(Boolean)
  .slice(0, 18);

const pins = ["chikmagalur", "ooty", "wayanad", "goa"];
const pageSize = 6;

export default function Destinations() {
  const [index, setIndex] = useState(0);
  const strip = useRef(null);
  const touchStart = useRef(null);
  const place = cards[index] || cards[0];
  const totalPages = Math.ceil(cards.length / pageSize);
  const activePage = Math.floor(index / pageSize);

  const prevIndex = (index - 1 + cards.length) % cards.length;
  const nextIndex = (index + 1) % cards.length;
  const mobileDeck = [
    { card: cards[prevIndex], slot: "prev", targetIndex: prevIndex },
    { card: cards[index], slot: "active", targetIndex: index },
    { card: cards[nextIndex], slot: "next", targetIndex: nextIndex },
  ];

  function handleMobileTouchStart(e) {
    touchStart.current = e.touches.length === 1 ? e.touches[0] : null;
  }

  function handleMobileTouchEnd(e) {
    const start = touchStart.current;
    touchStart.current = null;
    const end = e.changedTouches[0];
    if (!start || !end || end.identifier !== start.identifier) return;
    const dx = start.clientX - end.clientX;
    const dy = start.clientY - end.clientY;
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      select(index + Math.sign(dx));
    }
  }

  function select(next) {
    const selected = (next + cards.length) % cards.length;
    setIndex(selected);
    const row = strip.current;
    if (!row) return;
    const card = row.children[selected];
    if (card) {
      row.scrollTo({
        left: card.offsetLeft - (row.clientWidth - card.offsetWidth) / 2,
        behavior: "smooth",
      });
    }
  }

  function stepPage(delta) {
    const nextPage = (activePage + delta + totalPages) % totalPages;
    select(nextPage * pageSize);
  }

  const distanceText = place?.distance
    ? place.distance.split(" (")[0].trim()
    : "";

  return (
    <section id="destinations" aria-labelledby="popular-destinations" className="destination-map">
      {/* Subtle Topographic Contour Lines (Top-Left & Top-Right) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 320"
        preserveAspectRatio="none"
        className="destination-map__contours"
      >
        <g fill="none" stroke="currentColor" strokeWidth="1.2">
          <path d="M-40 40 C60 80, 110 20, 190 55 C260 85, 290 150, 380 120" />
          <path d="M-40 85 C75 120, 130 55, 215 95 C285 125, 315 195, 410 165" />
          <path d="M-40 135 C90 165, 150 95, 240 135 C310 165, 345 235, 440 205" />
          <path d="M-40 185 C105 210, 170 140, 265 180 C335 210, 370 275, 465 245" />
          <path d="M1480 45 C1370 80, 1315 25, 1235 60 C1165 90, 1135 155, 1045 125" />
          <path d="M1480 95 C1355 125, 1295 60, 1210 100 C1140 130, 1110 200, 1015 170" />
          <path d="M1480 145 C1340 170, 1275 100, 1185 140 C1115 170, 1080 240, 985 210" />
          <path d="M1480 195 C1325 215, 1255 145, 1160 185 C1090 215, 1055 280, 960 250" />
        </g>
      </svg>

      {/* Section Heading */}
      <header className="destination-map__heading">
        <h2 id="popular-destinations">
          Popular <em>Destinations</em>
        </h2>
        <p>Weekend escapes and scenic road trips from Bangalore.</p>
      </header>

      {/* Center Stage: Trapezoid Feature Card + Dotted Routes + Floating Pins */}
      <div className="destination-map__stage">
        {/* Dotted Curved Connectors with Orange Endpoint Dots */}
        <svg
          className="destination-map__route"
          viewBox="0 0 1120 420"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {/* Chikmagalur -> Top-Left Edge */}
          <path d="M 106 116 Q 112 162 174 166" />
          <circle cx="106" cy="116" r="3" className="destination-map__route-dot" />
          <circle cx="174" cy="166" r="2.5" className="destination-map__route-dot" />

          {/* Ooty -> Lower-Left Edge */}
          <path d="M 88 274 Q 108 242 152 248" />
          <circle cx="88" cy="274" r="3" className="destination-map__route-dot" />
          <circle cx="152" cy="248" r="2.5" className="destination-map__route-dot" />

          {/* Wayanad -> Top-Right Edge */}
          <path d="M 1014 128 Q 992 168 946 172" />
          <circle cx="1014" cy="128" r="3" className="destination-map__route-dot" />
          <circle cx="946" cy="172" r="2.5" className="destination-map__route-dot" />

          {/* Goa -> Lower-Right Edge */}
          <path d="M 1030 286 Q 1006 250 966 254" />
          <circle cx="1030" cy="286" r="3" className="destination-map__route-dot" />
          <circle cx="966" cy="254" r="2.5" className="destination-map__route-dot" />
        </svg>

        {/* Rounded Trapezoid Featured Card */}
        <article className="destination-map__feature">
          <svg width="0" height="0" className="destination-map__clip-defs" aria-hidden="true">
            <defs>
              <clipPath id="clean-trapezoid-clip" clipPathUnits="objectBoundingBox">
                <path d="M 0.088 0.005 Q 0.064 0.005 0.056 0.055 L 0.006 0.942 Q 0.001 0.995 0.028 0.995 L 0.972 0.995 Q 0.999 0.995 0.994 0.942 L 0.944 0.055 Q 0.936 0.005 0.912 0.005 Z" />
              </clipPath>
            </defs>
          </svg>

          <div
            className="destination-map__feature-bg"
            style={{
              backgroundImage: `url("${place.id === "coorg" ? "/hero-scenic-road.jpg" : place.image}")`,
            }}
          >
            <div className="destination-map__feature-scrim" aria-hidden="true" />
          </div>

          <svg
            aria-hidden="true"
            viewBox="0 0 1000 420"
            preserveAspectRatio="none"
            className="destination-map__feature-border"
          >
            <path d="M 88 2 Q 64 2 56 23 L 6 396 Q 1 418 28 418 L 972 418 Q 999 418 994 396 L 944 23 Q 936 2 912 2 Z" />
          </svg>

          <div className="destination-map__copy" aria-live="polite">
            <p className="destination-map__eyebrow">Featured destination</p>
            <h3>{place.name}</h3>
            {place.tagline && <p className="destination-map__subtitle">{place.tagline}</p>}
            <p className="destination-map__facts">
              <span>
                <MapPin size={15} />
                {distanceText}
              </span>
              <span className="destination-map__fact-sep" aria-hidden="true">|</span>
              <span>
                <CalendarDays size={15} />
                {place.duration}
              </span>
            </p>
            <Link className="destination-map__explore" to={`/destinations/${place.id}`}>
              Explore {place.name} <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </article>

        {/* 4 Floating Destination Pills */}
        <div className="destination-map__stops">
          {pins.map((id) => {
            const target = cards.findIndex((card) => card.id === id);
            if (target === -1) return null;
            return (
              <button
                type="button"
                key={id}
                className={`destination-map__pin destination-map__pin--${id}`}
                onClick={() => select(target)}
                aria-pressed={index === target}
              >
                <MapPin size={14} />
                {cards[target].name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Mobile-Only Tilted 3-Card Carousel (Desktop Untouched) */}
      <div
        className="destination-map__mobile-stage"
        onTouchStart={handleMobileTouchStart}
        onTouchEnd={handleMobileTouchEnd}
        onTouchCancel={() => { touchStart.current = null; }}
        aria-roledescription="carousel"
        aria-label="Featured destinations"
      >
        <div className="destination-map__mobile-track">
          {mobileDeck.map(({ card, slot, targetIndex }) => {
            if (!card) return null;
            const isActive = slot === "active";
            const cardDistance = card.distance ? card.distance.split(" (")[0].trim() : "";
            const bgUrl = card.id === "coorg" ? "/hero-scenic-road.jpg" : card.image;

            return (
              <article
                key={card.id}
                className={`destination-map__mobile-card destination-map__mobile-card--${slot}`}
                style={{ backgroundImage: `url("${bgUrl}")` }}
              >
                <div className="destination-map__mobile-scrim" aria-hidden="true" />
                {!isActive && (
                  <button
                    type="button"
                    className="absolute inset-0 z-10 focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-orange-500"
                    aria-label={`Show ${card.name}`}
                    onClick={() => {
                      select(targetIndex);
                      requestAnimationFrame(() => document.querySelector("#destinations .destination-map__mobile-explore")?.focus({ preventScroll: true }));
                    }}
                  />
                )}
                <div className="destination-map__mobile-copy" aria-hidden={!isActive}>
                  <p className="destination-map__mobile-eyebrow">Featured destination</p>
                  <h3>{card.name}</h3>
                  {card.tagline && <p className="destination-map__mobile-subtitle">{card.tagline}</p>}
                  <p className="destination-map__mobile-facts">
                    <span>
                      <MapPin size={13} />
                      {cardDistance}
                    </span>
                    <span aria-hidden="true">|</span>
                    <span>
                      <CalendarDays size={13} />
                      {card.duration}
                    </span>
                  </p>
                  {isActive && (
                    <Link className="destination-map__mobile-explore" to={`/destinations/${card.id}`}>
                      Explore {card.name} <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Bottom Thumbnail Strip + Circular Chevron Controls */}
      <div className="destination-map__carousel">
        <button
          type="button"
          aria-label="Previous destination"
          onClick={() => select(index - 1)}
        >
          <ChevronLeft size={18} />
        </button>

        <div className="destination-map__strip" ref={strip}>
          {cards.map((card, i) => (
            <button
              type="button"
              key={card.id}
              aria-pressed={i === index}
              onClick={() => select(i)}
              style={{
                backgroundImage: `linear-gradient(180deg, rgba(0,0,0,0) 40%, rgba(7,15,26,0.82) 100%), url("${card.image}")`,
              }}
            >
              <span>{card.name}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          aria-label="Next destination"
          onClick={() => select(index + 1)}
        >
          <ChevronRight size={18} />
        </button>
      </div>

      {/* 3 Pagination Dots */}
      <div className="destination-map__pages">
        {Array.from({ length: totalPages }, (_, page) => (
          <button
            type="button"
            key={page}
            aria-label={`Destination group ${page + 1}`}
            aria-pressed={activePage === page}
            onClick={() => select(page * pageSize)}
          />
        ))}
      </div>

      {/* Soft Layered Misty Mountain Silhouettes Along Bottom */}
      <svg
        aria-hidden="true"
        className="destination-map__waves"
        viewBox="0 0 1440 110"
        preserveAspectRatio="none"
      >
        <path
          className="destination-map__wave-far"
          d="M0 110 L0 64 Q140 34 290 56 T610 48 Q790 22 970 54 T1290 38 Q1375 26 1440 42 L1440 110 Z"
        />
        <path
          className="destination-map__wave-mid"
          d="M0 110 L0 78 Q170 48 340 72 T700 66 Q910 42 1110 74 T1440 58 L1440 110 Z"
        />
      </svg>
    </section>
  );
}
