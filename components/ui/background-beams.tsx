"use client";

import { cn } from "@/lib/utils";

const PATHS = [
  "M-380 -189C-380 -189 -312 216 152 343C616 470 684 875 684 875",
  "M-373 -197C-373 -197 -305 208 159 335C623 462 691 867 691 867",
  "M-366 -205C-366 -205 -298 200 166 327C630 454 698 859 698 859",
  "M-359 -213C-359 -213 -291 192 173 319C637 446 705 851 705 851",
  "M-352 -221C-352 -221 -284 184 180 311C644 438 712 843 712 843",
  "M-345 -229C-345 -229 -277 176 187 303C651 430 719 835 719 835",
  "M-338 -237C-338 -237 -270 168 194 295C658 422 726 827 726 827",
  "M-331 -245C-331 -245 -263 160 201 287C665 414 733 819 733 819",
];

export function BackgroundBeams({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-0 h-full w-full overflow-hidden",
        className,
      )}
    >
      <svg
        className="absolute h-full w-full"
        width="100%"
        height="100%"
        viewBox="0 0 696 316"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {PATHS.map((path, index) => (
          <path
            key={`path-${index}`}
            d={path}
            stroke={`url(#beam-grad-${index})`}
            strokeOpacity="0.45"
            strokeWidth="0.5"
          />
        ))}
        <defs>
          {PATHS.map((_, index) => (
            <linearGradient
              key={`beam-grad-${index}`}
              id={`beam-grad-${index}`}
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor="#2dd4bf" stopOpacity="0" />
              <stop stopColor="#2dd4bf" />
              <stop offset="1" stopColor="#f59e0b" stopOpacity="0" />
              <animate
                attributeName="x1"
                values="0%;100%;0%"
                dur={`${8 + index}s`}
                repeatCount="indefinite"
              />
              <animate
                attributeName="x2"
                values="100%;0%;100%"
                dur={`${10 + index}s`}
                repeatCount="indefinite"
              />
            </linearGradient>
          ))}
        </defs>
      </svg>
      <div className="absolute inset-0 bg-bg [mask-image:radial-gradient(ellipse_at_center,transparent_20%,black)]" />
    </div>
  );
}

export function AuroraBackground({
  children,
  className,
  showRadialGradient = true,
}: {
  children: React.ReactNode;
  className?: string;
  showRadialGradient?: boolean;
}) {
  return (
    <div
      className={cn(
        "relative flex min-h-screen w-full flex-col items-center justify-center bg-bg text-zinc-50",
        className,
      )}
    >
      <div className="absolute inset-0 overflow-hidden">
        <div
          className={cn(
            "pointer-events-none absolute -inset-[10px] opacity-40 blur-[10px] will-change-transform",
            "[background-image:var(--white-gradient),var(--aurora)] [background-size:300%,_200%] [background-position:50%_50%,50%_50%]",
            "after:absolute after:inset-0 after:animate-aurora after:content-[''] after:mix-blend-difference",
            "after:[background-image:var(--white-gradient),var(--aurora)] after:[background-size:200%,_100%] after:[background-attachment:fixed]",
            showRadialGradient &&
              "[mask-image:radial-gradient(ellipse_at_100%_0%,black_10%,transparent_70%)]",
          )}
          style={
            {
              "--aurora":
                "repeating-linear-gradient(100deg,#2dd4bf_10%,#38bdf8_15%,#2dd4bf_20%,#f59e0b_25%,#2dd4bf_30%)",
              "--white-gradient":
                "repeating-linear-gradient(100deg,#0b1220_0%,#0b1220_7%,transparent_10%,transparent_12%,#0b1220_16%)",
            } as React.CSSProperties
          }
        />
      </div>
      {children}
    </div>
  );
}
