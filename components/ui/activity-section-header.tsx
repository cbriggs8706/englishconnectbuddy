import { cn } from "@/lib/utils";

const accentStyles = {
  green: {
    ring: "border-green-600 text-green-600",
    shadow: "shadow-green-200/80",
  },
  orange: {
    ring: "border-orange-500 text-orange-500",
    shadow: "shadow-orange-200/80",
  },
  cyan: {
    ring: "border-cyan-400 text-cyan-400",
    shadow: "shadow-cyan-200/80",
  },
  blue: {
    ring: "border-sky-500 text-sky-500",
    shadow: "shadow-sky-200/80",
  },
} as const;

export function ActivitySectionHeader({
  section,
  sections,
  title,
  accent = "green",
  className,
}: {
  section?: string;
  sections?: Array<{ label: string; accent: keyof typeof accentStyles }>;
  title: string;
  accent?: keyof typeof accentStyles;
  className?: string;
}) {
  const styles = accentStyles[accent];

  return (
    <div
      className={cn(
        "flex items-center gap-4 rounded-3xl bg-white px-5 py-4 shadow-[0_14px_32px_-18px_rgba(15,23,42,0.28)]",
        className
      )}
    >
      {sections?.length ? (
        <div className="flex items-center gap-3">
          {sections.map((item) => {
            const sectionStyles = accentStyles[item.accent];

            return (
              <div
                key={`${item.label}-${item.accent}`}
                className={cn(
                  "flex h-16 w-16 items-center justify-center rounded-full border-[5px] bg-white text-4xl font-black leading-none",
                  sectionStyles.ring,
                  sectionStyles.shadow
                )}
              >
                {item.label}
              </div>
            );
          })}
        </div>
      ) : section ? (
        <div
          className={cn(
            "flex h-16 w-16 items-center justify-center rounded-full border-[5px] bg-white text-4xl font-black leading-none",
            styles.ring,
            styles.shadow
          )}
        >
          {section}
        </div>
      ) : null}
      <h2 className="text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">{title}</h2>
    </div>
  );
}
