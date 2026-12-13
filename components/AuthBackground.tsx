// Decorative backdrop for the sign-in and sign-up pages: soft glows in the app's
// basil, protein and carb colours under a faint repeating pattern of food and
// fitness doodles. Static (no looping motion), token colours only, so it follows
// dark mode, and hidden from screen readers.

/** Line drawings on a 24 px grid, like icons.tsx. */
const DOODLES = {
  apple: (
    <>
      <path d="M12 8c-2-1.6-7-1.2-7 4 0 4.2 3.2 8.5 7 8.5s7-4.3 7-8.5c0-5.2-5-5.6-7-4Z" />
      <path d="M12 8c0-2.2 1.2-3.6 3.5-4.5" />
    </>
  ),
  carrot: (
    <>
      <path d="M4.5 19.5c1.5-5.5 5.5-10 10-11.5 1.3 1.3 1.5 3 .5 4.5-1.5 4.2-5.5 7.5-10.5 7Z" />
      <path d="M15 8l3-3.5M15.8 9.2 20 8.3M14 7.5l.8-4" />
      <path d="M8 15l1.5 1M10.5 12l1.5 1" />
    </>
  ),
  dumbbell: <path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11" />,
  heart: (
    <>
      <path d="M20.5 7a4.8 4.8 0 0 0-8.5-1.8A4.8 4.8 0 0 0 3.5 7c-1 3.8 2.6 7.6 8.5 12.5 5.9-4.9 9.5-8.7 8.5-12.5Z" />
      <path d="M6.5 12h3l1.5-3 2 5.5 1.5-2.5h3" />
    </>
  ),
  drop: <path d="M12 3.5c3 4 6 7 6 10.8a6 6 0 0 1-12 0c0-3.8 3-6.8 6-10.8Z" />,
  bowl: (
    <>
      <path d="M3 11.5h18a9 9 0 0 1-18 0Z" />
      <path d="M8 11.5c0-2.2 1.4-4 4-4s4 1.8 4 4M12 7.5V5" />
    </>
  ),
  stopwatch: (
    <>
      <circle cx="12" cy="13.5" r="7" />
      <path d="M12 13.5V10M10 3h4M12 3v3.5M18 7l1.5-1.5" />
    </>
  ),
  leaf: <path d="M5 19c0-8 5-13 14-14 0 9-5 14-14 14Zm0 0 8-8" />,
};

type Doodle = keyof typeof DOODLES;

/** Placement in a 320 px tile: x, y, rotation, scale. Spread so neighbours never touch across tile edges. */
const LAYOUT: [Doodle, number, number, number, number][] = [
  ["apple", 20, 18, -12, 1.6],
  ["dumbbell", 128, 40, 24, 1.7],
  ["drop", 240, 14, 10, 1.3],
  ["heart", 60, 118, 8, 1.7],
  ["carrot", 186, 112, -20, 1.7],
  ["stopwatch", 268, 168, 14, 1.4],
  ["bowl", 14, 216, -6, 1.6],
  ["leaf", 120, 196, 30, 1.4],
  ["apple", 208, 242, 16, 1.3],
  ["dumbbell", 80, 278, -28, 1.4],
];

export default function AuthBackground() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      {/* Soft glows: basil top left, protein top right, carbs bottom. */}
      <div className="absolute -top-40 -left-32 h-[28rem] w-[28rem] rounded-full bg-basil opacity-[0.14] blur-3xl" />
      <div className="absolute -top-24 -right-40 h-[24rem] w-[24rem] rounded-full bg-protein opacity-[0.10] blur-3xl" />
      <div className="absolute -bottom-48 left-1/3 h-[26rem] w-[30rem] rounded-full bg-carbs opacity-[0.10] blur-3xl" />

      {/* Doodle pattern, fading out towards the centre so the form stays calm. */}
      <svg
        className="absolute inset-0 h-full w-full text-basil-ink opacity-[0.13] [mask-image:radial-gradient(ellipse_at_center,transparent_18%,black_70%)]"
      >
        <defs>
          <pattern id="auth-doodles" width="320" height="320" patternUnits="userSpaceOnUse">
            {LAYOUT.map(([name, x, y, rotate, scale], index) => (
              <g
                key={index}
                transform={`translate(${x} ${y}) rotate(${rotate} ${12 * scale} ${12 * scale}) scale(${scale})`}
                fill="none"
                stroke="currentColor"
                strokeWidth={1.6}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {DOODLES[name]}
              </g>
            ))}
            {/* A few dots for texture. */}
            <g fill="currentColor">
              <circle cx="104" cy="10" r="1.8" />
              <circle cx="300" cy="96" r="1.8" />
              <circle cx="40" cy="176" r="1.8" />
              <circle cx="172" cy="300" r="1.8" />
              <circle cx="250" cy="216" r="1.8" />
            </g>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#auth-doodles)" />
      </svg>

      {/* A long heartbeat line across the lower part of the page. */}
      <svg
        viewBox="0 0 1200 120"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-[12%] h-24 w-full text-basil opacity-[0.18]"
      >
        <path
          d="M0 70h190l20-30 24 64 28-110 26 104 18-28h894"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}
