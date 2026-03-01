import { forwardRef, type ReactNode, type ButtonHTMLAttributes } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  children: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = "primary", size = "md", children, className = "", ...props }, ref) => {
    const base = "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-all duration-150 active:scale-[0.97] disabled:opacity-40 disabled:pointer-events-none";
    const sizes = {
      sm: "px-3 py-1.5 text-xs",
      md: "px-4 py-2 text-sm",
      lg: "px-5 py-2.5 text-sm",
    };
    const variants = {
      primary: "bg-fennec-red-500 text-white hover:bg-fennec-red-600 shadow-lg shadow-fennec-red-500/20",
      secondary: "bg-teal-500/15 text-teal-300 hover:bg-teal-500/25 border border-teal-500/20",
      ghost: "text-text-secondary hover:text-text-primary hover:bg-bg-elevated",
      danger: "bg-fennec-red-900/40 text-fennec-red-300 hover:bg-fennec-red-900/60 border border-fennec-red-700/30",
    };

    return (
      <button ref={ref} className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} {...props}>
        {children}
      </button>
    );
  },
);
Button.displayName = "Button";
