import * as React from "react";
import { cn } from "@/lib/utils";

interface AvatarProps {
  src?: string | null;
  name: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function Avatar({ src, name, size = "md", className }: AvatarProps) {
  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  const sizeClass =
    size === "sm"
      ? "h-7 w-7 text-xs"
      : size === "lg"
        ? "h-12 w-12 text-base"
        : "h-9 w-9 text-sm";

  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={name}
        className={cn(
          "rounded-full object-cover border border-border shrink-0",
          sizeClass,
          className
        )}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={cn(
        "rounded-full bg-secondary text-secondary-foreground font-semibold flex items-center justify-center border border-border shrink-0",
        sizeClass,
        className
      )}
    >
      {initials || "?"}
    </div>
  );
}
