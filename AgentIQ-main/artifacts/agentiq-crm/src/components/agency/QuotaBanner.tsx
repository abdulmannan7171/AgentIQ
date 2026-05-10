import { AlertTriangle } from "lucide-react";

interface QuotaBannerProps {
  used: number;
  max: number | null;
  label: string;
}

export function QuotaBanner({ used, max, label }: QuotaBannerProps) {
  if (max === null) return null;

  const pct = Math.min((used / max) * 100, 100);
  const atLimit = used >= max;

  return (
    <div className={`rounded-lg border px-4 py-3 ${atLimit ? "border-amber-200 bg-amber-50" : "border-gray-200 bg-gray-50"}`}>
      <div className="flex items-center justify-between mb-1.5">
        <div className="flex items-center gap-2 text-sm font-medium text-gray-700">
          {atLimit && <AlertTriangle className="w-4 h-4 text-amber-500" />}
          <span>{label}</span>
        </div>
        <span className={`text-sm font-semibold ${atLimit ? "text-amber-600" : "text-gray-600"}`}>
          {used} / {max}
        </span>
      </div>
      <div className="w-full h-2 rounded-full bg-gray-200 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${atLimit ? "bg-amber-500" : pct > 75 ? "bg-blue-500" : "bg-blue-400"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {atLimit && (
        <p className="text-xs text-amber-600 mt-1.5">
          {label} limit reached. Contact your administrator to increase the limit.
        </p>
      )}
    </div>
  );
}
