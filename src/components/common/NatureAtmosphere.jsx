import { useMemo } from "react";

/**
 * NatureAtmosphere Component
 * 
 * Realistic, authentic nature animations:
 * 1. Soft, realistic cumulus clouds slowly drifting horizontally across the mountain sky.
 * 2. Realistic 3D sun-dappled falling leaves drifting from beneath the top-left tree foliage.
 * 
 * Key Realism Details:
 * - NO artificial cartoon vector branch overlays on the photo. The real photograph is 100% preserved.
 * - Leaves are rendered with botanical 3D leaf blade shading (sunlit facet + shaded facet) with natural olive-forest greens.
 * - True aerodynamic 3D tumble (rotation across X, Y, and Z axes) mimicking real leaves floating on a gentle breeze.
 * - Sparse, organic presence: only 3-4 delicate leaves near the edges so it feels peaceful and authentic.
 * - 100% pointer-events: none and GPU-accelerated.
 */
export default function NatureAtmosphere({ isPaused = false }) {
  // Drifting clouds across the upper sky
  const clouds = useMemo(
    () => [
      {
        id: "c1",
        top: "4%",
        width: 360,
        height: 95,
        opacity: 0.65,
        duration: 44, // smooth, natural drift
        delay: -12,
        blur: "4px",
      },
      {
        id: "c2",
        top: "11%",
        width: 420,
        height: 110,
        opacity: 0.72,
        duration: 54,
        delay: -32,
        blur: "5px",
      },
      {
        id: "c3",
        top: "17%",
        width: 310,
        height: 85,
        opacity: 0.58,
        duration: 48,
        delay: -22,
        blur: "4px",
      },
      {
        id: "c4",
        top: "8%",
        width: 460,
        height: 120,
        opacity: 0.68,
        duration: 62,
        delay: -44,
        blur: "6px",
      },
    ],
    []
  );

  // Realistic falling leaves: sparse (3 on the left under the real foliage, 1 on far right)
  const leaves = useMemo(
    () => [
      {
        id: "rleaf-1",
        left: "4%",
        size: 16,
        duration: 14.5,
        delay: -3.0,
        tumbleClass: "zen-tumble-1",
        sunColor: "#7AA633",
        shadeColor: "#3F641B",
      },
      {
        id: "rleaf-2",
        left: "8.5%",
        size: 19,
        duration: 16.0,
        delay: -8.5,
        tumbleClass: "zen-tumble-2",
        sunColor: "#89B53A",
        shadeColor: "#487120",
      },
      {
        id: "rleaf-3",
        left: "13%",
        size: 15,
        duration: 15.2,
        delay: -12.0,
        tumbleClass: "zen-tumble-1",
        sunColor: "#6F972D",
        shadeColor: "#385917",
      },
      {
        id: "rleaf-4",
        right: "3.5%",
        size: 17,
        duration: 17.0,
        delay: -5.0,
        tumbleClass: "zen-tumble-2",
        sunColor: "#7FA835",
        shadeColor: "#42681E",
      },
    ],
    []
  );

  return (
    <div
      className="absolute inset-0 overflow-hidden pointer-events-none select-none z-[2]"
      style={{
        animationPlayState: isPaused ? "paused" : "running",
      }}
      aria-hidden="true"
    >
      <style>{`
        /* -------------------------------------------------------------
           1. CLOUDS HORIZONTAL DRIFT
           ------------------------------------------------------------- */
        @keyframes zen-cloud-drift-kf {
          0% {
            transform: translate3d(-500px, 0, 0);
          }
          100% {
            transform: translate3d(100vw, 0, 0);
          }
        }

        .zen-cloud-item {
          position: absolute;
          left: 0;
          will-change: transform;
          animation-name: zen-cloud-drift-kf;
          animation-timing-function: linear;
          animation-iteration-count: infinite;
        }

        /* -------------------------------------------------------------
           2. REALISTIC FALLING LEAVES (GENTLE DESCENT + 3D TUMBLE)
           ------------------------------------------------------------- */
        @keyframes zen-leaf-fall-kf {
          0% {
            transform: translate3d(0, -35px, 0);
            opacity: 0;
          }
          10% {
            opacity: 0.92;
          }
          85% {
            opacity: 0.88;
          }
          100% {
            transform: translate3d(0, 105vh, 0);
            opacity: 0;
          }
        }

        /* Natural 3D flutter pattern 1 */
        @keyframes zen-tumble-1-kf {
          0% {
            transform: translateX(0px) rotateZ(12deg) rotateY(0deg) rotateX(15deg);
          }
          25% {
            transform: translateX(24px) rotateZ(42deg) rotateY(85deg) rotateX(35deg);
          }
          50% {
            transform: translateX(8px) rotateZ(16deg) rotateY(180deg) rotateX(20deg);
          }
          75% {
            transform: translateX(-22px) rotateZ(-32deg) rotateY(265deg) rotateX(40deg);
          }
          100% {
            transform: translateX(0px) rotateZ(12deg) rotateY(360deg) rotateX(15deg);
          }
        }

        /* Natural 3D flutter pattern 2 */
        @keyframes zen-tumble-2-kf {
          0% {
            transform: translateX(0px) rotateZ(-14deg) rotateY(0deg) rotateX(20deg);
          }
          30% {
            transform: translateX(-28px) rotateZ(-38deg) rotateY(100deg) rotateX(45deg);
          }
          60% {
            transform: translateX(10px) rotateZ(-12deg) rotateY(200deg) rotateX(22deg);
          }
          85% {
            transform: translateX(26px) rotateZ(28deg) rotateY(295deg) rotateX(38deg);
          }
          100% {
            transform: translateX(0px) rotateZ(-14deg) rotateY(360deg) rotateX(20deg);
          }
        }

        .zen-leaf-descent {
          position: absolute;
          top: 0;
          will-change: transform, opacity;
          animation-name: zen-leaf-fall-kf;
          animation-timing-function: linear;
          animation-iteration-count: infinite;
        }

        .zen-tumble-1 {
          animation: zen-tumble-1-kf 4.0s ease-in-out infinite alternate;
          will-change: transform;
        }

        .zen-tumble-2 {
          animation: zen-tumble-2-kf 4.6s ease-in-out infinite alternate;
          will-change: transform;
        }
      `}</style>

      {/* =============================================================
          1. REALISTIC DRIFTING CLOUDS (UPPER SKY)
          Pure CSS radial-gradient cloud puffs — zero SVG gradient or
          CSS blur compositor bugs on mobile GPUs.
          ============================================================= */}
      <div className="absolute inset-x-0 top-0 h-[36%] overflow-hidden pointer-events-none">
        {clouds.map((cloud) => (
          <div
            key={cloud.id}
            className="zen-cloud-item"
            style={{
              top: cloud.top,
              width: `${cloud.width}px`,
              height: `${cloud.height}px`,
              animationDuration: `${cloud.duration}s`,
              animationDelay: `${cloud.delay}s`,
              opacity: cloud.opacity,
            }}
          >
            <div className="relative w-full h-full">
              {/* Main soft cloud base */}
              <div
                className="absolute inset-x-[6%] bottom-[8%] h-[58%] rounded-full"
                style={{
                  background:
                    "radial-gradient(ellipse at 50% 55%, rgba(255,255,255,0.92) 0%, rgba(244,249,255,0.72) 48%, rgba(255,255,255,0) 75%)",
                }}
              />
              {/* Left puff */}
              <div
                className="absolute left-[14%] top-[18%] w-[34%] h-[66%] rounded-full"
                style={{
                  background:
                    "radial-gradient(circle at 50% 45%, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0.6) 45%, rgba(255,255,255,0) 72%)",
                }}
              />
              {/* Center tall puff */}
              <div
                className="absolute left-[31%] top-[4%] w-[38%] h-[78%] rounded-full"
                style={{
                  background:
                    "radial-gradient(circle at 48% 40%, rgba(255,255,255,0.98) 0%, rgba(255,255,255,0.68) 46%, rgba(255,255,255,0) 73%)",
                }}
              />
              {/* Right puff */}
              <div
                className="absolute right-[13%] top-[16%] w-[34%] h-[68%] rounded-full"
                style={{
                  background:
                    "radial-gradient(circle at 50% 45%, rgba(255,255,255,0.9) 0%, rgba(255,255,255,0.58) 45%, rgba(255,255,255,0) 72%)",
                }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* =============================================================
          2. REALISTIC 3D FALLING LEAVES (SPARSE & NATURAL)
          ============================================================= */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {leaves.map((leaf) => (
          <div
            key={leaf.id}
            className="zen-leaf-descent"
            style={{
              left: leaf.left || "auto",
              right: leaf.right || "auto",
              animationDuration: `${leaf.duration}s`,
              animationDelay: `${leaf.delay}s`,
            }}
          >
            <div className={leaf.tumbleClass}>
              {/* Authentic 3D Botanical Leaf Blade (Sunlit Facet + Shaded Facet) */}
              <svg
                width={leaf.size}
                height={leaf.size * 1.55}
                viewBox="0 0 20 30"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                style={{
                  filter: "drop-shadow(0 2px 4px rgba(0, 0, 0, 0.28))",
                }}
              >
                <defs>
                  {/* Sunlit facet gradient */}
                  <linearGradient id={`lsun-${leaf.id}`} x1="0" y1="0" x2="10" y2="28" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor={leaf.sunColor} />
                    <stop offset="70%" stopColor="#558327" />
                    <stop offset="100%" stopColor="#3C5F19" />
                  </linearGradient>

                  {/* Shaded facet gradient */}
                  <linearGradient id={`lshade-${leaf.id}`} x1="10" y1="0" x2="20" y2="28" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#5A8428" />
                    <stop offset="70%" stopColor={leaf.shadeColor} />
                    <stop offset="100%" stopColor="#253E10" />
                  </linearGradient>
                </defs>

                {/* Left sunlit leaf facet */}
                <path
                  d="M10 2 C5.5 6.5 2.5 15.5 9.8 26.5 L10 26.5 Z"
                  fill={`url(#lsun-${leaf.id})`}
                />

                {/* Right shaded leaf facet */}
                <path
                  d="M10 2 C14.5 6.5 17.5 15.5 10.2 26.5 L10 26.5 Z"
                  fill={`url(#lshade-${leaf.id})`}
                />

                {/* Delicate natural central vein crease */}
                <path
                  d="M10 2 Q10 14 10 26.5"
                  stroke="rgba(255, 255, 255, 0.25)"
                  strokeWidth="0.5"
                />

                {/* Tiny organic curved stem */}
                <path
                  d="M10 26.5 Q9.5 28 8.8 29.5"
                  stroke="#253D0F"
                  strokeWidth="0.75"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
