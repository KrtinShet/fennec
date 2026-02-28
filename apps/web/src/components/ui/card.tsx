import type { ReactNode, HTMLAttributes } from "react";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "glass" | "outlined";
  hover?: boolean;
  children: ReactNode;
}

export function Card({ variant = "default", hover = false, children, className = "", ...props }: CardProps) {
  const base = "rounded-xl transition-all duration-200";
  const variants = {
    default: "bg-charcoal-200 border border-charcoal-50/30",
    glass: "glass",
    outlined: "border border-charcoal-50/50 bg-transparent",
  };
  const hoverClass = hover
    ? "hover:border-charcoal-50/60 hover:bg-charcoal-100 hover:shadow-lg hover:shadow-black/20 cursor-pointer"
    : "";

  return (
    <div className={`${base} ${variants[variant]} ${hoverClass} ${className}`} {...props}>
      {children}
    </div>
  );
}
