"use client";

import { useTheme } from "@/components/providers/theme-provider";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Moon, Sun } from "lucide-react";

export function ThemeToggle({
  className,
  showLabel = false,
  onToggle,
}: {
  className?: string;
  showLabel?: boolean;
  onToggle?: () => void;
}) {
  const { theme, toggleTheme } = useTheme();
  const { language } = useLanguage();
  const copy = t(language);

  return (
    <Button
      type="button"
      variant="secondary"
      size={showLabel ? "sm" : "icon"}
      className={cn(
        "border-0 bg-linear-to-r from-fuchsia-500 to-violet-500 text-white hover:from-fuchsia-500/90 hover:to-violet-500/90",
        showLabel ? "h-10 rounded-full px-4" : "h-10 w-10 rounded-xl",
        className
      )}
      onClick={() => {
        onToggle?.();
        toggleTheme();
      }}
      aria-label={copy.themeToggle}
    >
      {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
      {showLabel ? copy.themeToggle : null}
    </Button>
  );
}
