import React, { useEffect, useRef } from "react";
import * as ec from "echarts/core";
import { LineChart, BarChart } from "echarts/charts";
import { GridComponent, TooltipComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
ec.use([LineChart, BarChart, GridComponent, TooltipComponent, CanvasRenderer]);
export function Chart({
  values,
  labels,
  bar = false,
  pick,
  lines,
}: {
  values: (number | null)[];
  labels: string[];
  bar?: boolean;
  lines?: { name: string; values: (number | null)[] }[];
  pick?: (i: number) => void;
}) {
  let el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let chart = ec.init(el.current!);
    chart.setOption({
      grid: { left: 34, right: 24, top: lines ? 42 : 18, bottom: 28 },
      tooltip: { trigger: "axis" },
      xAxis: {
        type: "category",
        data: labels,
        boundaryGap: bar,
        axisTick: { show: false },
        axisLine: { show: false },
        axisLabel: { color: "#878993" },
      },
      yAxis: {
        type: "value",
        min: bar
          ? 0
          : Math.max(
              0,
              Math.floor(
                Math.min(80, ...(values.filter((x) => x != null) as number[])) /
                  10,
              ) *
                10 -
                10,
            ),
        max: bar ? undefined : 100,
        minInterval: 1,
        splitLine: { lineStyle: { type: "dashed", color: "#ececef" } },
        axisLabel: { color: "#9698a1" },
      },
      legend: lines ? { top: 0, type: "scroll" } : undefined,
      color: ["#5086e7", "#16ac91", "#916de5", "#e29c24"],
      series: lines
        ? lines.map((l, i) => ({
            name: l.name,
            data: l.values,
            type: "line",
            smooth: 0.25,
            symbolSize: 7,
            lineStyle: {
              width: 2.5,
              type: l.name === "班级均分" ? "dashed" : "solid",
            },
          }))
        : [
            {
              type: bar ? "bar" : "line",
              data: values,
              smooth: 0.35,
              barMaxWidth: 42,
              symbol: "circle",
              symbolSize: 9,
              lineStyle: { color: "#ffb41d", width: 3 },
              itemStyle: {
                color: bar ? "#ffc649" : "white",
                borderWidth: 2.5,
                borderColor: "#ffba28",
                borderRadius: [6, 6, 0, 0],
              },
              areaStyle: {
                color: new ec.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: "#ffdd79" },
                  { offset: 1, color: "#fffdf7" },
                ]),
              },
            },
          ],
    });
    chart.on("click", (p) => pick?.(p.dataIndex));
    let ro = new ResizeObserver(() => chart.resize());
    ro.observe(el.current!);
    return () => {
      ro.disconnect();
      chart.dispose();
    };
  });
  return <div ref={el} style={{ height: 195 }} />;
}
