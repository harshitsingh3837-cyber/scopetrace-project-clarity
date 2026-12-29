import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

import { IconButton } from "@/components/ui/icon-button";

type Theme = "light" | "dark";

/** Switches the token set for this session. Starts from the system preference. */
export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("light");

  useEffect(() => {
    if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
      setTheme("dark");
    }
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const next: Theme = theme === "dark" ? "light" : "dark";

  return (
    <IconButton
      label={`Switch to ${next} theme`}
      variant="ghost"
      onClick={() => setTheme(next)}
      data-theme={theme}
    >
      {theme === "dark" ? <Sun /> : <Moon />}
    </IconButton>
  );
}
