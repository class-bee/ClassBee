import React from "react";
export function Spark({ values, id }: { values: number[]; id: number }) {
  const low = Math.min(74, ...values) - 2,
    high = Math.max(89, ...values) + 2;
  const dots = values.map((v, i) => ({
    x: 5 + (i * 160) / Math.max(1, values.length - 1),
    y: 59 - ((v - low) / (high - low)) * 56,
  }));
  if (!dots.length) return null;
  const d = dots
    .map(({ x, y }, i) =>
      i
        ? "C" +
          (dots[i - 1].x + (x - dots[i - 1].x) * 0.48) +
          " " +
          dots[i - 1].y +
          " " +
          (x - (x - dots[i - 1].x) * 0.48) +
          " " +
          y +
          " " +
          x +
          " " +
          y
        : "M" + x + " " + y,
    )
    .join(" ");
  return (
    <svg
      className="spark"
      viewBox="0 0 170 68"
      aria-label={"最近均分 " + values.join("、")}
    >
      <defs>
        <linearGradient id={"spark" + id} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".26" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path fill={"url(#spark" + id + ")"} d={d + " L165 68 H5 Z"} />
      <path d={d} fill="none" stroke="currentColor" strokeWidth="2.7" />
      {dots.map(({ x, y }, i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r={i === dots.length - 1 ? 4 : 3}
          stroke="currentColor"
          strokeWidth="2"
          fill="white"
        >
          <title>{values[i]} 分</title>
        </circle>
      ))}
    </svg>
  );
}
