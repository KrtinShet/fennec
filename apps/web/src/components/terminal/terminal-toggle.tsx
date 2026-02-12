"use client";

import { useState, useEffect, useCallback } from "react";
import { TerminalPanel } from "./terminal-panel";

export function TerminalToggle() {
  const [isOpen, setIsOpen] = useState(false);

  const toggle = useCallback(() => {
    setIsOpen((prev) => !prev);
  }, []);

  useEffect(() => {
    const handleToggle = () => toggle();
    const handleEscape = () => setIsOpen(false);

    document.addEventListener("fennec:toggle-terminal", handleToggle);
    document.addEventListener("fennec:escape", handleEscape);

    return () => {
      document.removeEventListener("fennec:toggle-terminal", handleToggle);
      document.removeEventListener("fennec:escape", handleEscape);
    };
  }, [toggle]);

  if (!isOpen) return null;

  return <TerminalPanel />;
}
