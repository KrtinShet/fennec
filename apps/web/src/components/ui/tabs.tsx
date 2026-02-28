"use client";

interface Tab {
  id: string;
  label: string;
  count?: number;
}

interface TabsProps {
  tabs: Tab[];
  active: string;
  onChange: (id: string) => void;
}

export function Tabs({ tabs, active, onChange }: TabsProps) {
  return (
    <div className="flex items-center gap-1 border-b border-charcoal-50/20">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onChange(tab.id)}
          className={`relative px-4 py-2.5 text-xs font-medium transition-colors ${
            active === tab.id
              ? "text-cream-100"
              : "text-cream-500 hover:text-cream-300"
          }`}
        >
          <span className="flex items-center gap-2">
            {tab.label}
            {tab.count !== undefined && (
              <span className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                active === tab.id
                  ? "bg-teal-500/20 text-teal-300"
                  : "bg-charcoal-50/40 text-cream-500"
              }`}>
                {tab.count}
              </span>
            )}
          </span>
          {active === tab.id && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-teal-500 rounded-full" />
          )}
        </button>
      ))}
    </div>
  );
}
