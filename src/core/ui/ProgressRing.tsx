import React from 'react';

interface ProgressRingProps {
  completed: number;
  total: number;
  size?: number; // Diametro in pixel
  strokeWidth?: number;
  color?: string; // Es. var(--primary)
}

/**
 * Anello circolare di avanzamento in SVG nativo.
 * Utilizzato per mostrare a colpo d'occhio il progresso delle checklist nelle liste e nei widget dell'Hub.
 */
export const ProgressRing: React.FC<ProgressRingProps> = ({
  completed,
  total,
  size = 36,
  strokeWidth = 3.5,
  color = 'var(--primary)',
}) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const percent = total > 0 ? Math.min(1, Math.max(0, completed / total)) : 0;
  const strokeDashoffset = circumference - percent * circumference;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="transform -rotate-90">
        {/* Cerchio di sfondo */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="currentColor"
          strokeWidth={strokeWidth}
          fill="transparent"
          className="text-border-subtle"
        />
        {/* Cerchio di progresso dinamico */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          fill="transparent"
          className="transition-all duration-300 ease-out"
        />
      </svg>
      <span className="absolute text-[10px] font-bold tabular-nums text-text-muted">
        {completed}
      </span>
    </div>
  );
};
