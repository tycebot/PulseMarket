"use client";

export type TimeRange = "1W" | "1M" | "3M" | "1Y";

interface TimeRangeSelectorProps {
  value: TimeRange;
  onChange: (range: TimeRange) => void;
}

const RANGES: TimeRange[] = ["1W", "1M", "3M", "1Y"];

export function TimeRangeSelector({ value, onChange }: TimeRangeSelectorProps) {
  return (
    <div className="flex items-center gap-1 bg-[rgba(255,255,255,0.04)] rounded-lg p-1">
      {RANGES.map((range) => (
        <button
          key={range}
          onClick={() => onChange(range)}
          className={[
            "px-3 py-1.5 text-xs font-medium rounded-md transition-all duration-150",
            value === range
              ? "bg-[rgba(255,255,255,0.1)] text-[#f8f8f8]"
              : "text-[#a1a1aa] hover:text-[#f8f8f8]",
          ].join(" ")}
        >
          {range}
        </button>
      ))}
    </div>
  );
}

export function rangeToDays(range: TimeRange): number {
  switch (range) {
    case "1W": return 7;
    case "1M": return 30;
    case "3M": return 90;
    case "1Y": return 365;
  }
}