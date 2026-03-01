import type { ReactNode, HTMLAttributes } from "react";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "glass" | "outlined";
  hover?: boolean;
  children: ReactNode;
}

export function Card({ variant = "default", hover = false, children, className = "", onClick, ...props }: CardProps) {
  const base = "rounded-xl transition-all duration-200";
  const variants = {
    default: "bg-bg-surface border border-border-default",
    glass: "glass",
    outlined: "border border-border-default bg-transparent",
  };
  const hoverClass = hover
    ? "hover:border-border-default hover:bg-bg-elevated hover:shadow-lg hover:shadow-black/20 cursor-pointer"
    : "";
  // If onClick is provided but hover isn't set, still show pointer cursor
  const clickableClass = !hover && onClick ? "cursor-pointer" : "";

  return (
    <div className={`${base} ${variants[variant]} ${hoverClass} ${clickableClass} ${className}`} onClick={onClick} {...props}>
      {children}
    </div>
  );
}
