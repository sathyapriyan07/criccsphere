import { useState } from "react";
import { Shield } from "lucide-react";
import { teamInitials } from "@/src/utils/format";

interface SafeImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackSrc?: string;
  fallbackLabel?: string;
}

export function SafeImage({
  src,
  alt,
  className = "",
  fallbackSrc,
  fallbackLabel,
}: SafeImageProps) {
  const [stage, setStage] = useState<"primary" | "secondary" | "placeholder">(
    src ? "primary" : fallbackSrc ? "secondary" : "placeholder"
  );

  if (stage === "primary" && src) {
    return (
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        decoding="async"
        onError={() => setStage(fallbackSrc ? "secondary" : "placeholder")}
        className={className}
      />
    );
  }

  if (stage === "secondary" && fallbackSrc) {
    return (
      <img
        src={fallbackSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        decoding="async"
        onError={() => setStage("placeholder")}
        className={className}
      />
    );
  }

  return (
    <div
      className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-200 to-slate-100 dark:from-slate-800 dark:to-slate-900 text-slate-500 dark:text-slate-400 select-none ${className}`}
      role="img"
      aria-label={alt}
    >
      {fallbackLabel ? (
        <span className="font-display font-bold tracking-tight text-sm uppercase">
          {fallbackLabel}
        </span>
      ) : (
        <Shield className="w-5 h-5 opacity-60" aria-hidden="true" />
      )}
    </div>
  );
}

interface TeamFlagProps {
  name: string;
  shortName?: string;
  flag?: string | null;
  size?: "sm" | "md" | "lg";
}

const FLAG_SIZES = {
  sm: "w-5 h-4 text-[9px]",
  md: "w-7 h-5 text-[10px]",
  lg: "w-10 h-7 text-xs",
};

export function TeamFlag({ name, shortName, flag, size = "md" }: TeamFlagProps) {
  const [broken, setBroken] = useState(false);
  const sz = FLAG_SIZES[size];

  if (flag && !broken) {
    return (
      <img
        src={flag}
        alt={`${name} flag`}
        referrerPolicy="no-referrer"
        loading="lazy"
        decoding="async"
        onError={() => setBroken(true)}
        className={`${sz} object-cover rounded-[3px] border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-100 dark:bg-slate-800`}
      />
    );
  }

  return (
    <span
      className={`${sz} inline-flex items-center justify-center rounded-[3px] border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-display font-bold shrink-0`}
      aria-hidden="true"
    >
      {teamInitials(name, shortName).slice(0, 2)}
    </span>
  );
}

interface PlayerAvatarProps {
  name: string;
  image?: string | null;
  size?: "sm" | "md" | "lg";
}

export function PlayerAvatar({ name, image, size = "md" }: PlayerAvatarProps) {
  const [broken, setBroken] = useState(false);
  const cls =
    size === "sm"
      ? "w-8 h-8 text-xs"
      : size === "lg"
        ? "w-20 h-20 text-xl"
        : "w-11 h-11 text-sm";

  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  if (image && !broken) {
    return (
      <img
        src={image}
        alt={name}
        referrerPolicy="no-referrer"
        loading="lazy"
        decoding="async"
        onError={() => setBroken(true)}
        className={`${cls} rounded-full object-cover object-top bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0`}
      />
    );
  }

  return (
    <span
      className={`${cls} rounded-full inline-flex items-center justify-center bg-[#0B2545] text-white font-display font-semibold shrink-0`}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}
