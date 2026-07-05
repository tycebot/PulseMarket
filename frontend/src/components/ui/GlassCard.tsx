import { HTMLAttributes } from "react";

interface GlassCardProps extends HTMLAttributes<HTMLDivElement> {
  hover?: boolean;
  glow?: boolean;
}

export function GlassCard({ children, className = "", hover = false, glow = false, ...props }: GlassCardProps) {
  return (
    <div
      className={[
        "rounded-xl border",
        "bg-[rgba(255,255,255,0.03)]",
        "border-[rgba(255,255,255,0.06)]",
        "backdrop-blur-sm",
        hover && "transition-all duration-200 hover:border-[rgba(255,255,255,0.12)] hover:bg-[rgba(255,255,255,0.05)] cursor-pointer",
        glow && "shadow-[0_0_30px_rgba(99,102,241,0.08)]",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      {children}
    </div>
  );
}