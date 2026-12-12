/// <reference types="vite/client" />
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  Users,
  Files,
  ScanLine,
  ChartNoAxesCombined,
  GraduationCap,
  BookOpen,
  FolderOpen,
  Sparkles,
  Plus,
  ChevronRight,
  ChevronDown,
  Bell,
  Upload,
  FileText,
  ClipboardCheck,
  ArrowUpRight,
  ArrowUp,
  Menu,
  X,
  Camera,
  Check,
  CloudUpload,
  ZoomIn,
  ZoomOut,
  Search,
  BookOpenCheck,
  Settings2,
  Download,
  SquarePen,
} from "lucide-react";
import { Bee } from "./Bee";
import { Chart } from "./Chart";
import {
  names,
  exams,
  mean,
  topics,
  questions,
  ans,
  bad,
  hints,
  sample,
  practice,
  Row,
} from "./data";
import "./style.css";
import { Spark } from "./Spark";
import {
  PanelLeft,
  School,
  Calculator,
  ArrowRight,
  TrendingUp,
  TrendingDown,
  SlidersHorizontal,
} from "lucide-react";
const nav = [
  "工作台",
  "我的班级",
  "试卷与作业",
  "试卷复核",
  "学情分析",
  "学生档案",
  "错题集",
  "教学资源",
];
const icons = [
  LayoutDashboard,
  Users,
  Files,
  ScanLine,
  ChartNoAxesCombined,
  GraduationCap,
  BookOpen,
  FolderOpen,
];
import { Intake, Phone, Entry } from "./Intake";
const groups0 = [42, 40, 45].map((count, c) => ({
  label: "四年级（" + (c + 1) + "）班",
  people: Array.from({ length: count }, (_, i) =>
    c === 1
      ? names[i]
      : "李张周徐吴王夏许罗丁郑齐"[(i + c * 3) % 12] +
        names[(i + c * 6) % 40].slice(1),
  ),
}));
export type Paper = {
  group: number;
  title: string;
  date: string;
  rows: Row[];
  family: number;
  empty?: boolean;
  blank?: File;
  plan?: File;
};
const data0: Paper[] = exams.flatMap((e, j) =>
  groups0.map((g, c) => ({
    ...e,
    date: "2026-" + e.date,
    group: c,
    family: j,
    rows: g.people.map((_, i) => {
      let r = sample(i + c * 7, (j + c) % 5);
      return {
        ...r,
        id: i,
        pending: j === 0 && i < [3, 5, 0][c],
        issue: j === 0 && i === 0 && c !== 2 ? "手写总分不清晰" : undefined,
      };
    }),
  })),
);
function printText(s: string) {
  let box = document.createElement("div");
  box.id = "printable";
  box.textContent = s;
  document.body.append(box);
  window.print();
  box.remove();
}

import { pinyin } from "pinyin-pro";
import readSheet from "read-excel-file";
import writeSheet from "write-excel-file";
import {
  Star,
  RotateCw,
  Maximize,
  Minimize,
  LayoutGrid,
  List,
  Printer,
  Copy,
  ArrowUpDown,
  ChevronLeft,
  CheckCircle,
  Eye,
  EyeOff,
} from "lucide-react";
import { Bank, Parent, word, sourceImage, types } from "./Tools";
import "./v4.css";
const no = (i: number) => String(i + 1).padStart(2, "0");
const match = (name: string, id: number, s: string) =>
  !s ||
  name.includes(s) ||
  no(id).includes(s) ||
  pinyin(name, { pattern: "first", toneType: "none", separator: "" })
    .toLowerCase()
    .includes(s.toLowerCase());
function tabs(titles: string[], active: number, change: (i: number) => void) {
  return (
    <div className="tabs">
      {titles.map((t, i) => (
        <button
          key={i}
          className={active === i ? "current" : ""}
          onClick={() => change(i)}
        >
          {t}
        </button>
      ))}
    </div>
  );
}
function App() {
  const [pg, P] = useState(0),
    [modal, M] = useState(""),
    [menu, S] = useState(false),
    [data, D] = useState(data0),
    [groups, GG] = useState(groups0),
    [scope, SC] = useState(-1),
    [page, Page] = useState(0),
    [idx, I] = useState(0),
    [sid, J] = useState(0),
    [q, Q] = useState(6),
    [query, F] = useState(""),
    [filter, H] = useState(false),
    [toast, T] = useState(""),
    [zoom, Z] = useState(1),
    [focus, L] = useState(-1),
    [pics, U] = useState<string[]>([]),
    [progress, G] = useState(0),
    [draft, R] = useState<Row>(exams[0].rows[0]),
    [plans, A] = useState<{ name: string; url: string }[]>([]),
    [saved, V] = useState<string[]>([]),
    [chat, C] = useState<string[]>([]),
    [msg, B] = useState(""),
    [range, W] = useState(5),
    [sort, Y] = useState(true),
    [title, E] = useState(""),
    [target, K] = useState(0),
    [reuse, setReuse] = useState(-1);
  const [term, setTerm] = useState(""),
    [fold, setFold] = useState(false),
    [only, setOnly] = useState(false);
  const searchAll = () => {
    setTerm("");
    M("全局搜索");
  };
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (!modal) searchAll();
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const exam = data[idx],
    group = exam.group,
    cls = groups[group].label,
    students = groups[group].people,
    visible = data.filter((e) => scope < 0 || e.group === scope),
    rows = exam.rows,
    done = rows.filter((r) => !r.pending),
    pending = rows.filter((r) => r.pending),
    allPending = visible.reduce(
      (a, b) => a + b.rows.filter((r) => r.pending).length,
      0,
    );
  const stats = questions
    .map((text, k) => ({
      text,
      k,
      n: done.filter((r) => r.wrong.includes(k)).length,
    }))
    .sort((a, b) => b.n - a.n);
  const weak = stats.filter((a) => a.n),
    top = stats[0],
    key = topics.indexOf(topics[q]),
    lesson = practice[key],
    pct = (n: number) =>
      done.length ? Math.round((n / done.length) * 100) + "%" : "—",
    trend = data
      .filter((e) => e.group === group && e.rows.some((r) => !r.pending))
      .slice(0, range)
      .reverse();
  const todos = [
    ...(allPending ? ["试卷待复核"] : []),
    ...(!saved.length ? ["专项练习待审核"] : []),
    ...(!plans.length ? ["补充单元教案"] : []),
  ];
  const show = (s: string) => {
    T(s);
    setTimeout(() => T(""), 2300);
  };
  const [at, AT] = useState(0),
    [pt, PT] = useState(0),
    [rt, RT] = useState(0),
    [full, Full] = useState(false),
    [rotation, Rot] = useState(0),
    [edit, Edit] = useState(false),
    [marks, Marks] = useState(true),
    [cards, Cards] = useState(false),
    [stars, Stars] = useState<string[]>([]),
    [sf, SF] = useState(0),
    [order, O] = useState(0),
    [wide, Wide] = useState(false),
    [compare, Compare] = useState(true),
    [report, Report] = useState(""),
    [track, Track] = useState<Record<string, string[]>>({}),
    [recent, Recent] = useState<string[]>([]),
    [bankId, BI] = useState(-1),
    [trendGroup, TG] = useState(-1),
    [rvFold, RF] = useState(true);
  const errors = visible
    .flatMap((e) => e.rows)
    .filter((r) => r.pending && r.issue).length;
  function firstPending() {
    return data.findIndex(
      (e) =>
        visible.includes(e) &&
        e.rows.some((r) => r.pending && (!errors || r.issue)),
    );
  }
  function select(r: Row) {
    Edit(false);
    Rot(0);
    document.querySelector(".studentlist")?.scrollTo(0, 0);
    Page(0);
    J(r.id);
    R(r);
    L(-1);
    Z(1);
    document.querySelector(".paperbox")?.scrollTo(0, 0);
  }
  function go(p: number, i = idx, id?: number) {
    if ((scope >= 0 && data[i].group !== scope) || p === 5) SC(data[i].group);

    let e = data[i];
    if (idx !== i) C([]);
    I(i);
    setOnly(false);
    Lookup("");
    P(p);
    AT(0);
    PT(0);
    RT(0);
    SF(0);
    O(0);
    Full(false);
    RF(true);
    BI(-1);
    Wide(false);
    S(false);
    M("");
    F("");
    H(false);
    window.scrollTo(0, 0);
    if (p === 3) {
      let r =
        e.rows.find((r) => r.id === id) ||
        e.rows.find((r) => r.pending && r.issue) ||
        e.rows.find((r) => r.pending) ||
        e.rows[0];
      if (r) select(r);
    }
    if (p === 5) J(id ?? 0);
  }
  function confirm() {
    let updated = rows.map((r) =>
      r.id === sid
        ? {
            ...draft,
            pending: false,
            issue: undefined,
            original: r.original ?? { score: r.score, wrong: r.wrong },
          }
        : r,
    );
    D(data.map((e, i) => (i === idx ? { ...e, rows: updated } : e)));
    let next =
      updated.find((r) => r.pending && r.id > sid) ||
      updated.find((r) => r.pending);
    if (next) {
      RT(0);
      select(next);
      F("");
      show("已确认，已切换至下一份待复核试卷");
    } else {
      go(4);
      show("复核完成，学情分析已更新");
    }
  }
  useEffect(() => {
    function on(e: KeyboardEvent) {
      if (!busy && e.key === "Escape") {
        M("");
        S(false);
      }
      if (pg !== 3 || modal || !rows.length) return;
      if (e.key === "Escape") {
        if (edit) Edit(false);
        else Full(false);
        return;
      }
      if (
        (e.target as HTMLElement)?.matches("input,select,textarea") ||
        e.metaKey ||
        e.ctrlKey
      )
        return;
      if (e.key === "Enter" && document.activeElement === document.body)
        confirm();
      if (e.key.toLowerCase() === "f") Full(!full);
      if (e.key === "+" || e.key === "=") Z(Math.min(2.5, zoom + 0.15));
      if (e.key === "-") Z(Math.max(0.55, zoom - 0.15));
      if (e.key.startsWith("Arrow")) {
        e.preventDefault();
        let delta = ["ArrowUp", "ArrowLeft"].includes(e.key) ? -1 : 1;
        if (["ArrowUp", "ArrowDown"].includes(e.key)) {
          let r = queue[queue.findIndex((r) => r.id === sid) + delta];
          if (r) select(r);
        } else if (draft.pages?.[page + delta]) Page(page + delta);
      }
    }
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  });
  function upload(i = idx) {
    setReuse(-1);
    K(data[i].group);
    M("录入试卷");
  }
  function finish(v: Entry) {
    let g = groups[v.group],
      source = data[v.source],
      family = source?.family ?? Date.now();
    let old = data.find((e) => e.family === family && e.group === v.group);
    let ids = g.people
      .map((_, i) => i)
      .filter((i) => !old?.rows.some((r) => r.id === i));
    let count = v.pics.length
      ? v.pics.length / v.pages
      : Math.min(6, ids.length);
    if (!count || count > ids.length) {
      M("");
      show("该班已录满或剩余人数不足，请新建录入记录");
      return;
    }
    let add: Row[] = ids.slice(0, count).map((id, k) => ({
      ...sample(id, 0),
      pending: true,
      pic: v.pics[k * v.pages],
      pages: v.pics.slice(k * v.pages, (k + 1) * v.pages),
      issue:
        k === 0 ? "手写总分不清晰" : k === 1 ? "请核对错题标记" : undefined,
    }));
    let entry = {
      group: v.group,
      title: v.title,
      date: v.date || new Date().toISOString().slice(0, 10),
      family,
      rows: [...add, ...(old?.rows || [])],
      blank: v.blank || source?.blank,
      plan: v.plan || source?.plan,
    };
    D([entry, ...data.filter((e) => e !== old)]);
    SC(v.group);
    I(0);
    P(3);
    RT(0);
    Full(false);
    RF(true);
    M("");
    S(false);
    F("");
    H(false);
    C([]);
    select(add[0]);
    show("已模拟录入 " + count + " 份，优先检查异常");
    window.scrollTo(0, 0);
    if (v.plan)
      A([...plans, { name: v.plan.name, url: URL.createObjectURL(v.plan) }]);
  }
  function switchTo(c: number, p = 0) {
    let i = data.findIndex((e) => e.group === c);
    go(i < 0 ? (p === 1 ? 1 : 0) : p, Math.max(0, i));
    SC(c);
  }
  function batch() {
    let updated = rows.map((r) => (r.issue ? r : { ...r, pending: false }));
    D(data.map((e) => (e === exam ? { ...exam, rows: updated } : e)));
    let next = updated.find((r) => r.pending);
    M("");
    F("");
    RT(0);
    if (next) select(next);
    else go(4);
    show("正常试卷已批量确认");
  }
  const normal = pending.filter((r) => !r.issue);
  function exportScores() {
    let csv = [
      "学号,姓名,总分,错题,状态",
      ...students.map((s, i) => {
        let r = done.find((r) => r.id === i);
        return [
          i + 1,
          '"' + s.replace(/^[=+@-]/, "'").replaceAll('"', '""') + '"',
          r?.score ?? "",
          r?.wrong.map((k) => k + 1).join("、") ?? "",
          r ? "已确认" : rows.some((a) => a.id === i) ? "待复核" : "未录入",
        ].join(",");
      }),
    ].join("\r\n");
    let a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(["\uFEFF" + csv], { type: "text/csv" }),
    );
    a.download = cls + exam.title + ".csv";
    a.click();
  }
  function ask(t: string) {
    if (!t.trim()) return;
    let a = !done.length
      ? "当前还没有已确认的试卷，请先复核。"
      : /平均|分数|成绩/.test(t)
        ? "已有 " +
          done.length +
          " 人确认成绩，平均分 " +
          mean(done) +
          " 分，90 分及以上 " +
          done.filter((r) => r.score >= 90).length +
          " 人。"
        : !weak.length
          ? "当前没有已确认的错题。"
          : /练习|出题/.test(t)
            ? practice[topics.indexOf(topics[top.k])].slice(0, 2).join(" ")
            : "第 " +
              (top.k + 1) +
              " 题有 " +
              top.n +
              " 人答错，涉及「" +
              topics[top.k] +
              "」。" +
              hints[topics.indexOf(topics[top.k])];
    C([t, a, ...chat]);
    B("");
  }
  const testSelect = (
    <select
      aria-label="切换考试"
      value={idx}
      onChange={(e) => go(pg, +e.target.value)}
    >
      {data.map(
        (e, i) =>
          visible.includes(e) &&
          !e.empty && (
            <option value={i} key={i}>
              {groups[e.group].label} · {e.title}
            </option>
          ),
      )}
    </select>
  );
  const search = (
    <label className="search">
      <Search />
      <input
        placeholder="搜索学生"
        value={query}
        onChange={(e) => F(e.target.value)}
      />
    </label>
  );
  const newBtn = (
    <button className="primary" onClick={() => upload()}>
      <Plus />
      录入试卷
    </button>
  );
  const uploadBtn = (
    <button className="white" onClick={() => M("切换班级")}>
      <Users />
      切换班级
    </button>
  );
  const head = (label: string, right?: React.ReactNode) => (
    <div className="between head">
      <h2>{label}</h2>
      {right}
    </div>
  );
  const more = (p: number) => (
    <button className="link" onClick={() => go(p)}>
      查看全部 <ChevronRight />
    </button>
  );
  const timelines = groups.map((g, c) =>
    data
      .filter(
        (e) => e.group === c && !e.empty && e.rows.some((r) => !r.pending),
      )
      .sort((a, b) => b.date.localeCompare(a.date)),
  );
  const cg = scope >= 0 ? scope : trendGroup;
  const seriesGroups =
    cg < 0 ? groups.map((_, i) => i).filter((i) => timelines[i].length) : [cg];
  const shared = (timelines[seriesGroups[0]] || [])
    .filter((e) =>
      seriesGroups.every((c) =>
        timelines[c].some((a) => a.family === e.family),
      ),
    )
    .slice(0, range)
    .reverse();
  const tasks = (
    <>
      {todos.map((t) => {
        let i = ["试卷待复核", "专项练习待审核", "补充单元教案"].indexOf(t),
          Icon = [ClipboardCheck, Sparkles, BookOpenCheck][i],
          j = data.findIndex(
            (e) => visible.includes(e) && e.rows.some((r) => r.pending),
          );
        return (
          <button
            key={t}
            className={i ? "task" : "task important"}
            onClick={() => {
              if (!i) go(3, firstPending());
              else if (i === 1) {
                Q(6);
                M("专项练习");
              } else go(7);
            }}
          >
            <span className={"tile c" + i}>
              <Icon />
            </span>
            <div className="flex-1">
              <b>{!i ? allPending + " 份试卷待复核" : t}</b>
              <small>
                {
                  [
                    errors +
                      " 份异常 · " +
                      (allPending - errors) +
                      " 份可批量确认",
                    "小数与单位换算",
                    "第四单元 · 数学",
                  ][i]
                }
              </small>
            </div>
            {i ? <ChevronRight /> : <strong>去处理 ›</strong>}
          </button>
        );
      })}
      {!todos.length && <p>今日待办已全部完成</p>}
    </>
  );
  const list = (
    <div className="card exams">
      {head(
        pg ? "全部试卷与作业" : "最近录入",
        <div className="flex gap-3">
          <button
            className={"link pendingLink " + (only ? "on" : "")}
            onClick={() => setOnly(!only)}
          >
            <SlidersHorizontal />
            {only ? "显示全部" : "待复核"}
          </button>
          {!pg && more(2)}
        </div>,
      )}
      {((only && !allPending) || visible.every((e) => e.empty)) && (
        <p className="note mb-4">
          {only ? "暂无待复核试卷" : "暂无记录，点击上方录入试卷"}
        </p>
      )}
      <div className="line labels">
        <span>试卷 / 作业</span>
        <span>已确认</span>
        <span>状态</span>
        <span>操作</span>
      </div>
      {visible
        .filter((e) => !e.empty && (!only || e.rows.some((r) => r.pending)))
        .slice(0, pg ? data.length : 4)
        .map((e) => {
          let i = data.indexOf(e);
          let n = e.rows.filter((r) => !r.pending).length,
            p = e.rows.length - n;
          return (
            <button
              key={i}
              className="line"
              onClick={() => (!e.rows.length ? upload(i) : go(p ? 3 : 4, i))}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className={"tile c" + (e.title.includes("测试") ? 3 : 4)}>
                  {e.title.includes("测试") ? <FileText /> : <SquarePen />}
                </span>
                <div className="truncate">
                  <b>{e.title}</b>
                  <small>
                    {groups[e.group].label} ·{" "}
                    {e.date.slice(5).replace("-", "月")}日
                  </small>
                </div>
              </div>
              <span>
                {n} / {groups[e.group].people.length}
              </span>
              <span>
                <em className={p ? "orange" : !n ? "gray" : ""}>
                  {p
                    ? p + " 份待核"
                    : n
                      ? n === groups[e.group].people.length
                        ? "已归档"
                        : "部分录入"
                      : "待上传"}
                </em>
              </span>
              <span>
                {p ? "去复核" : n ? "看分析" : "去上传"}
                <ChevronRight />
              </span>
            </button>
          );
        })}
    </div>
  );
  const bars = (compact = false) => (
    <>
      {(compact
        ? weak.slice(0, 4)
        : sort
          ? weak
          : [...weak].sort((a, b) => a.k - b.k)
      ).map(({ k, n }) => (
        <button
          key={k}
          className="bar"
          onClick={() => {
            Q(k);
            M("错题详情");
          }}
        >
          <span>第 {k + 1} 题</span>
          <span>{topics[k]}</span>
          <i>
            <u style={{ width: pct(n) }} />
          </i>
          <b>{pct(n)}</b>
        </button>
      ))}
      {!weak.length && <p>暂无已确认的错题</p>}
    </>
  );
  const chart = (person = false) => (
    <div className="card">
      {head(
        person ? "个人成绩趋势" : cls + " · 均分趋势",
        <select value={range} onChange={(e) => W(+e.target.value)}>
          <option value={5}>近 5 次</option>
          <option value={3}>近 3 次</option>
        </select>,
      )}
      <Chart
        values={trend.map((e) =>
          mean(e.rows.filter((r) => !r.pending && (!person || r.id === sid))),
        )}
        labels={trend.map((e) => e.date.replace("-", "/"))}
        pick={(i) =>
          go(person ? 3 : 4, data.indexOf(trend[i]), person ? sid : undefined)
        }
      />
    </div>
  );
  const practiceBtn = (
    <button className="primary" onClick={() => M("专项练习")}>
      <Sparkles />
      生成专项练习
    </button>
  );
  const groupDeck = (
    <div className="decks">
      {groups.map((g, c) => {
        const papers = data.filter((e) => e.group === c && !e.empty);
        const pendingCount = papers
          .flatMap((e) => e.rows)
          .filter((r) => r.pending).length;
        const scores = papers
          .map((e) => mean(e.rows.filter((r) => !r.pending)))
          .filter((n): n is number => n !== null)
          .slice(0, range)
          .reverse();
        const current = scores.at(-1),
          delta = Number(
            ((current || 0) - (scores.at(-2) ?? current ?? 0)).toFixed(1),
          );
        const Icon = [School, BookOpen, Calculator][c % 3];
        return (
          <button
            key={c}
            className={"deck tone" + (c % 3)}
            onClick={() => switchTo(c, pg === 1 ? 1 : 0)}
          >
            <div className="deckHead">
              <span className="deckIcon">
                <Icon />
              </span>
              <b>{g.label}</b>
              <small>{g.people.length} 人</small>
              <ChevronRight />
            </div>
            <div className="between deckBody">
              <div>
                <small>最近均分</small>
                <div className="score">
                  {current?.toFixed(1) ?? "—"}
                  {scores.length > 1 && (
                    <em className={delta < 0 ? "down" : ""}>
                      {delta < 0 ? <TrendingDown /> : <TrendingUp />}
                      {Math.abs(delta).toFixed(1)}
                    </em>
                  )}
                </div>
              </div>
              <Spark values={scores} id={c} />
            </div>
            <div className="deckFoot">
              <small
                className={pendingCount ? "wait4" : "ok4"}
                onClick={(event) => {
                  if (pendingCount) {
                    event.stopPropagation();
                    SC(c);
                    go(
                      3,
                      data.findIndex(
                        (e) => e.group === c && e.rows.some((r) => r.pending),
                      ),
                    );
                  }
                }}
              >
                {pendingCount ? pendingCount + " 份待复核 ›" : "已全部确认"}
              </small>
              <small>
                {scores.length
                  ? "近 " + scores.length + " 次均分趋势"
                  : "暂无成绩"}
              </small>
            </div>
          </button>
        );
      })}
    </div>
  );
  const insight = (
    <div className="card overview">
      {head(
        "学情概览",
        <button className="link" onClick={() => go(4)}>
          详细分析
          <ChevronRight />
        </button>,
      )}
      <select
        aria-label="学情范围"
        value={idx}
        onChange={(e) => go(0, +e.target.value)}
      >
        {visible
          .filter((e) => !e.empty)
          .map((e) => (
            <option key={data.indexOf(e)} value={data.indexOf(e)}>
              {groups[e.group].label} · {e.title}
            </option>
          ))}
      </select>
      <div className="between overviewLabel">
        <small>高频错题</small>
        <small>错误率</small>
      </div>
      {weak.slice(0, 3).map(({ k, n }, i) => (
        <button
          className={"rate r" + i}
          key={k}
          onClick={() => {
            Q(k);
            M("错题详情");
          }}
        >
          <div className="between">
            <span>
              第 {k + 1} 题　{topics[k]}
            </span>
            <b>{pct(n)}</b>
          </div>
          <i>
            <u style={{ width: pct(n) }} />
          </i>
        </button>
      ))}
      {!weak.length && <p className="note">暂无已确认的错题</p>}
      <button
        className="insightLink"
        onClick={() => {
          M("伴学助手");
          ask("哪道题最需要讲解？");
        }}
      >
        <Sparkles />
        查看讲评建议
        <ArrowRight />
      </button>
    </div>
  );
  const home = (
    <>
      <div className="hero">
        <div className="mascot" aria-hidden="true" />
        <div className="relative">
          <h1>
            {new Date().getHours() < 12
              ? "上午好"
              : new Date().getHours() < 18
                ? "下午好"
                : "晚上好"}
            ，李老师！
          </h1>
          <p>
            <strong>{scope < 0 ? groups.length : 1}</strong> 个班级 ·{" "}
            <strong>
              {scope < 0
                ? groups.reduce((n, g) => n + g.people.length, 0)
                : students.length}
            </strong>{" "}
            名学生 ·
            <br className="tiny" />
            {allPending ? (
              <>
                <button
                  className="inlinePending"
                  onClick={() => go(3, firstPending())}
                >
                  {allPending} 份试卷等待复核 ›
                </button>
              </>
            ) : (
              "所有试卷都已复核"
            )}
          </p>
          <div className="flex gap-3">{newBtn}</div>
        </div>
      </div>
      {scope < 0 ? (
        <div className="classSection">
          {head(
            "我的班级",
            <div className="flex items-center gap-4">
              <select value={range} onChange={(e) => W(+e.target.value)}>
                <option value={5}>近 5 次</option>
                <option value={3}>近 3 次</option>
              </select>
              {more(1)}
            </div>,
          )}
          {groupDeck}
        </div>
      ) : (
        <div className="between wrap">
          <h2>
            {cls} · {students.length} 名学生
          </h2>
          <div className="flex gap-2">
            {uploadBtn}
            <button className="white" onClick={() => go(1)}>
              学生名单
            </button>
          </div>
        </div>
      )}
      <div className="gridhome">
        {list}
        <div className="card todo4">
          {head("我的待办", <span className="count">{todos.length} 项</span>)}
          {tasks}
        </div>
        <div className="card">
          {head(
            "班级均分趋势",
            scope < 0 ? (
              <select value={trendGroup} onChange={(e) => TG(+e.target.value)}>
                <option value={-1}>同卷对比</option>
                {groups.map((g, i) => (
                  <option key={i} value={i}>
                    {g.label}
                  </option>
                ))}
              </select>
            ) : null,
          )}
          {shared.length ? (
            <Chart
              lines={seriesGroups.map((c) => ({
                name: groups[c].label,
                values: shared.map((e) =>
                  mean(
                    timelines[c]
                      .find((a) => a.family === e.family)!
                      .rows.filter((r) => !r.pending),
                  ),
                ),
              }))}
              labels={shared.map((e) => e.date.slice(5))}
              values={[]}
            />
          ) : (
            <small>暂无可比数据</small>
          )}
        </div>
        {insight}
      </div>
    </>
  );
  function locate(k: number) {
    L(k);
    document
      .getElementById("spot" + k)
      ?.scrollIntoView({ block: "center", behavior: "smooth" });
  }
  const scan = rows.find((r) => r.id === sid),
    original = scan?.original ?? scan;
  function pctProgress(n: number, d: number) {
    return (100 * n) / (d || 1) + "%";
  }
  const queue = rows.filter(
    (r) =>
      match(students[r.id], r.id, query) &&
      (!rt || (rt === 1 ? r.pending : r.issue)),
  );
  const review = !rows.length ? (
    <div className="card">暂无试卷 {newBtn}</div>
  ) : (
    <div className="desk">
      <div className="between wrap meter">
        <div className="flow">
          <b>{cls}</b>已录入 {rows.length}/{students.length}　已确认{" "}
          {done.length}　
          <span className="wait4">异常 {pending.length - normal.length}</span>
        </div>
        <div className="flow">
          {!!normal.length && (
            <button className="white" onClick={() => M("批量确认")}>
              批量确认正常卷（{normal.length}）
            </button>
          )}
          <button onClick={() => Full(!full)}>
            {full ? <Minimize /> : <Maximize />}
            {full ? "退出全屏" : "全屏"}
          </button>
        </div>
        <i style={{ width: pctProgress(done.length, students.length) }} />
      </div>
      <div className="dual">
        <div className="canvas4">
          <div className="between tools">
            <b>卷面预览</b>
            <div className="flow">
              <button
                aria-label="缩小"
                onClick={() => Z(Math.max(0.5, zoom - 0.15))}
              >
                <ZoomOut />
              </button>
              {Math.round(zoom * 100)}%
              <button
                aria-label="放大"
                onClick={() => Z(Math.min(zoom + 0.15, 2.5))}
              >
                <ZoomIn />
              </button>
              <button
                onClick={() => Rot((rotation + 90) % 360)}
                aria-label="旋转"
              >
                <RotateCw />
              </button>
              <button
                onClick={() => {
                  Z(1);
                  Rot(0);
                }}
              >
                适应宽度
              </button>
              <button title="定位标记" onClick={() => Marks(!marks)}>
                {marks ? <Eye /> : <EyeOff />}
              </button>
            </div>
            {(draft.pages?.length || 0) > 1 && (
              <select value={page} onChange={(e) => Page(+e.target.value)}>
                {draft.pages?.map((_, i) => (
                  <option value={i} key={i}>
                    第 {i + 1} 页
                  </option>
                ))}
              </select>
            )}
          </div>
          <div
            className="paperbox"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (
                e.currentTarget.hasPointerCapture(e.pointerId) &&
                e.pointerType === "mouse"
              ) {
                e.currentTarget.scrollBy(-e.movementX, -e.movementY);
              }
            }}
            onWheel={(e) => {
              if (e.shiftKey)
                Z(Math.max(0.5, Math.min(2.5, zoom - e.deltaY * 0.001)));
            }}
          >
            <div
              style={{
                width: zoom * 100 + "%",
                margin: "auto",
                writingMode: rotation % 180 ? "vertical-lr" : "horizontal-tb",
              }}
            >
              <div
                style={{
                  writingMode: "horizontal-tb",
                  transform: "rotate(" + rotation + "deg)",
                  width: rotation % 180 ? "min(64vh, 100%)" : "100%",
                }}
              >
                {draft.pic ? (
                  <img
                    draggable={false}
                    src={draft.pages?.[page] || draft.pic}
                    className="w-full"
                  />
                ) : (
                  <div className="paper">
                    <h2>{exam.title}</h2>
                    <div
                      id="spot-2"
                      className={marks && focus === -2 ? "hit" : ""}
                    >
                      {cls}　姓名 {students[sid]}　
                      <strong>{original?.score}</strong>
                    </div>
                    {questions.map((t, k) => {
                      let wrong = original?.wrong.includes(k);
                      return (
                        <div
                          id={"spot" + k}
                          key={k}
                          className={marks && focus === k ? "hit" : ""}
                        >
                          {k + 1}. {t}
                          <br />
                          <span>{wrong ? bad[k] : ans[k]}</span>
                          <strong>{wrong ? "×" : "✓"}</strong>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
        <div className="rail4">
          <label className="search">
            <Search />
            <input
              placeholder="搜索学生姓名或学号"
              value={query}
              onChange={(e) => F(e.target.value)}
            />
          </label>
          {tabs(
            [
              "全部 " + rows.length,
              "待复核 " + pending.length,
              "异常 " + (pending.length - normal.length),
            ],
            rt,
            (i) => {
              RT(i);
              F("");
              let next = rows.find(
                (r) => !i || (i === 1 ? r.pending : r.issue),
              );
              if (next) select(next);
            },
          )}
          <div className="studentlist">
            {queue.includes(scan!) && (
              <div className="current4">
                <button className="between" onClick={() => locate(-2)}>
                  <b>
                    {no(sid)}　{students[sid]}
                  </b>
                  <em className={draft.pending ? "orange" : ""}>
                    {draft.pending ? "待复核" : "已确认"}
                  </em>
                </button>
                {draft.issue && (
                  <p className="wait4">⚠ {draft.issue}，请核对原卷</p>
                )}
                <label className="between">
                  手写总分
                  <div className="flow">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={draft.score}
                      onFocus={() => locate(-2)}
                      onChange={(e) =>
                        R({
                          ...draft,
                          score: Math.min(100, Math.max(0, +e.target.value)),
                        })
                      }
                    />{" "}
                    / 100
                  </div>
                </label>
                <div className="between">
                  错题 · {draft.wrong.length} 道
                  <button className="link" onClick={() => Edit(!edit)}>
                    <SquarePen />
                    {edit ? "完成" : "编辑"}
                  </button>
                </div>
                {edit ? (
                  <div className="numbers">
                    {questions.map((_, k) => (
                      <button
                        key={k}
                        className={draft.wrong.includes(k) ? "hit" : ""}
                        onClick={() =>
                          R({
                            ...draft,
                            wrong: draft.wrong.includes(k)
                              ? draft.wrong.filter((a) => a !== k)
                              : [...draft.wrong, k],
                          })
                        }
                      >
                        {k + 1}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="flow">
                    {draft.wrong.map((k) => (
                      <button
                        className="chip"
                        key={k}
                        onClick={() => {
                          Marks(true);
                          locate(k);
                        }}
                      >
                        第 {k + 1} 题
                      </button>
                    ))}
                    <button className="link" onClick={() => Edit(true)}>
                      ＋ 添加
                    </button>
                  </div>
                )}
                <small>
                  {draft.pic
                    ? "模拟识别 · 上传图片仅支持人工核对"
                    : "模拟识别 · 点击题号定位，编辑时调整错题"}
                </small>
                <button className="primary" onClick={confirm}>
                  <Check />
                  确认并
                  {pending.some((r) => r.id !== sid) ? "下一份" : "查看分析"}
                </button>
              </div>
            )}
            {queue
              .filter((r) => r.id !== sid)
              .map((r) => (
                <button
                  className="between other"
                  key={r.id}
                  onClick={() => {
                    select(r);
                    F("");
                    document.querySelector(".studentlist")?.scrollTo(0, 0);
                  }}
                >
                  <span>
                    {no(r.id)}　{students[r.id]}
                  </span>
                  <span className={r.pending ? "wait4" : ""}>
                    {r.score} 分　{r.issue ? "异常" : r.pending ? "待核" : "✓"}
                  </span>
                </button>
              ))}
            {!queue.length && <p>没有符合条件的学生</p>}
          </div>
        </div>
      </div>
    </div>
  );
  function downloadFile(file: File) {
    let a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const summary = (
    <div className="metrics">
      {["已确认", "平均分", "优秀率（≥90）", "及格率"].map((t, i) => (
        <div key={t} className="card">
          {t}
          <h1>
            {
              [
                done.length + " / " + students.length,
                mean(done) ?? "—",
                pct(done.filter((r) => r.score >= 90).length),
                pct(done.filter((r) => r.score >= 60).length),
              ][i]
            }
          </h1>
        </div>
      ))}
    </div>
  );
  const history = data
    .filter((e) => e.group === group && !e.empty)
    .sort((a, b) => b.date.localeCompare(a.date));
  function record(e: Paper, id: number) {
    return e.rows.find((r) => r.id === id && !r.pending);
  }
  function individual(id: number) {
    const past = history.filter((e) => record(e, id)),
      scores = past.map((e) => record(e, id)!);
    const last = scores[0],
      prev = scores[1],
      delta = last && prev ? last.score - prev.score : null;
    const current = record(exam, id),
      prior = history
        .filter((e) => e.date < exam.date)
        .map((e) => record(e, id))
        .find(Boolean);
    const diff = current && prior ? current.score - prior.score : null;
    const topics4 = [...new Set(topics)]
      .map((t) => {
        const nums = topics.flatMap((v, i) => (t === v ? [i] : [])),
          n = nums.length * scores.length,
          bad = scores.flatMap((r) =>
            r.wrong.filter((k) => nums.includes(k)),
          ).length;
        return {
          t,
          n,
          bad,
          k: nums[0],
          rate: n ? Math.round(((n - bad) * 100) / n) : 0,
        };
      })
      .sort((a, b) => b.bad - a.bad);
    return {
      id,
      name: students[id],
      current,
      past,
      scores,
      last,
      delta,
      diff,
      topics4,
      best: topics4[0],
      wrongs: scores.flatMap((r) => r.wrong),
      flag: stars.includes(group + "-" + id),
      raw: rows.find((r) => r.id === id),
      avg: mean(scores),
    };
  }
  const infos = students.map((_, i) => individual(i)),
    student = infos[sid] || individual(0);
  const star = (id: number) => {
    let key = group + "-" + id;
    return (
      <button
        title="重点关注"
        onClick={() =>
          Stars(
            stars.includes(key)
              ? stars.filter((a) => a !== key)
              : [...stars, key],
          )
        }
      >
        <Star
          size={15}
          fill={stars.includes(key) ? "#ffba24" : "none"}
          color={stars.includes(key) ? "#e7a119" : "#afb4be"}
        />
      </button>
    );
  };
  function change(n: number | null) {
    return (
      <span className={n === null || !n ? "" : n > 0 ? "ok4" : "decline"}>
        {n === null ? "—" : n > 0 ? "↑ " + n : n < 0 ? "↓ " + -n : "持平"}
      </span>
    );
  }
  const ordered = infos
    .filter(
      (x) =>
        match(x.name, x.id, query) &&
        [
          true,
          x.raw?.pending,
          (x.diff ?? 0) > 0,
          (x.diff ?? 0) < 0,
          (x.current?.score ?? 100) < 60,
          x.flag,
          !x.raw,
        ][sf],
    )
    .sort((a, b) => {
      if (!order) return a.id - b.id;
      const prop = (v: typeof a) =>
        [
          v.id,
          v.name,
          v.current?.score,
          v.diff,
          mean(v.scores.slice(0, 5)),
          v.current?.wrong.length,
        ][Math.abs(order) - 1];
      let x = prop(a),
        y = prop(b);
      if (x == null || y == null)
        return Number(x == null) - Number(y == null) || a.id - b.id;
      return (
        Math.sign(order) *
          (typeof x === "number"
            ? Number(y) - x
            : String(y).localeCompare(x, "zh-CN")) || a.id - b.id
      );
    });
  const chooseSort = (n: number) => O(order === n ? -n : order === -n ? 0 : n);
  function peek(i: number) {
    J(i);
    M("学生概况");
  }
  const roster = (
    <div className="card table4">
      <div className="between wrap">
        {tabs(
          [
            "全部 " + students.length,
            "待复核 " + pending.length,
            "进步",
            "下降",
            "未及格",
            "重点关注",
            "未录入",
          ],
          sf,
          SF,
        )}
        <div className="flow">
          <label className="search">
            <Search />
            <input
              value={query}
              onChange={(e) => F(e.target.value)}
              placeholder="搜索姓名或学号"
            />
          </label>
          <button onClick={() => Cards(!cards)}>
            {cards ? <List /> : <LayoutGrid />}
            {cards ? "列表" : "卡片"}
          </button>
        </div>
      </div>
      <div className="between wrap sort4">
        <small>共 {ordered.length} 人 · 仅统计已确认成绩</small>
        <select
          aria-label="成绩排序"
          value={order}
          onChange={(e) => O(+e.target.value)}
        >
          <option value={0}>默认学号</option>
          {["学号", "姓名", "本次成绩", "成绩变化", "近期均分", "错题数"].map(
            (t, i) => (
              <React.Fragment key={i}>
                <option value={i + 1}>{t} ↓ 降序</option>
                <option value={-i - 1}>{t} ↑ 升序</option>
              </React.Fragment>
            ),
          )}
        </select>
      </div>
      <div className={cards ? "tiles4" : "tableWrap"}>
        {!cards && (
          <div className="tr4 th4">
            {["学号", "姓名", "本次成绩", "较上次", "近期均分", "错题数"].map(
              (t, i) => (
                <button key={i} onClick={() => chooseSort(i + 1)}>
                  {t}
                  {Math.abs(order) === i + 1 ? (
                    order > 0 ? (
                      " ↓"
                    ) : (
                      " ↑"
                    )
                  ) : (
                    <ArrowUpDown />
                  )}
                </button>
              ),
            )}
            <span>近 5 次趋势</span>
            <span>操作</span>
          </div>
        )}
        {ordered.map((x) => (
          <div key={x.id} className="tr4">
            <small>{no(x.id)}</small>
            <div className="flow">
              {star(x.id)}
              <button onClick={() => peek(x.id)}>
                <b>{x.name}</b>
              </button>
            </div>
            <b>
              {x.current
                ? x.current.score + " 分"
                : x.raw
                  ? "待复核"
                  : "未录入"}
            </b>
            {change(x.diff)}
            <span>
              {cards ? "均分 " : ""}
              {mean(x.scores.slice(0, 5)) ?? "—"}
            </span>
            <span>{x.current ? x.current.wrong.length + " 题" : "—"}</span>
            <span className="mini4">
              <Spark
                values={x.scores
                  .slice(0, 5)
                  .reverse()
                  .map((r) => r.score)}
                id={100 + x.id}
              />
            </span>
            <button
              className="link"
              onClick={() => (x.raw?.pending ? go(3, idx, x.id) : peek(x.id))}
            >
              {x.raw?.pending ? "去复核" : "查看"}
              <ChevronRight />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
  const people = (
    <>
      <div className="between wrap">
        <h2>
          {cls} · {students.length} 人
        </h2>
        <div className="flow">
          {testSelect}
          <button className="white" onClick={() => M("导出")}>
            导出成绩
          </button>
        </div>
      </div>
      {summary}
      {roster}
    </>
  );
  const priorities = weak
    .filter((x, i) => weak.findIndex((y) => topics[y.k] === topics[x.k]) === i)
    .slice(0, 2);
  function explain(k: number) {
    Q(k);
    M("错题详情");
  }
  const advice = priorities
    .map(
      ({ k, n }, i) =>
        i +
        1 +
        ". " +
        topics[k] +
        "（第 " +
        (k + 1) +
        " 题，" +
        n +
        " 人答错）\n" +
        hints[topics.indexOf(topics[k])] +
        "\n随堂检验：" +
        practice[topics.indexOf(topics[k])][0],
    )
    .join("\n\n");
  function reportView(t: string) {
    Report(t);
    M("讲评与辅导方案");
  }
  function doPractice(k: number) {
    Q(k);
    M("专项练习");
  }
  const compare4 = (
    <div className="card">
      {head(
        "同卷对比",
        <button className="link" onClick={() => M("同卷对比")}>
          添加其他班级
        </button>,
      )}
      {data
        .filter((e) => e.family === exam.family)
        .map((e) => {
          let a = e.rows.filter((r) => !r.pending);
          return (
            <button
              className="person wrap"
              key={e.group}
              onClick={() => go(4, data.indexOf(e))}
            >
              <b>{groups[e.group].label}</b>
              {a.length} 人已确认
              <span>
                均分 {mean(a) ?? "—"}　及格率{" "}
                {a.length
                  ? Math.round(
                      (a.filter((r) => r.score >= 60).length / a.length) * 100,
                    ) + "%"
                  : "—"}
              </span>
              <ChevronRight />
            </button>
          );
        })}
    </div>
  );
  const analysis = (
    <>
      {tabs(["班级学情", "学生分析", "同卷对比"], at, AT)}
      {at === 2 ? (
        compare4
      ) : (
        <>
          {summary}
          {at === 1 ? (
            roster
          ) : (
            <>
              <div className="split4">
                <div className="card ai4">
                  {head("伴学建议", <Bee />)}
                  {priorities.length ? (
                    <>
                      <h3>本次优先讲解「{topics[top.k]}」</h3>
                      <small>基于 {done.length} 份已确认试卷 · 模拟建议</small>
                      {priorities.map(({ k, n }, i) => (
                        <div className="topic4" key={k}>
                          <div className="between">
                            <b>
                              0{i + 1}　{topics[k]}
                            </b>
                            <small>建议 {i ? 5 : 8} 分钟</small>
                          </div>
                          <button className="link" onClick={() => explain(k)}>
                            第 {k + 1} 题 · {n} 人答错 · 错误率 {pct(n)}{" "}
                            <ChevronRight />
                          </button>
                          <p>{hints[topics.indexOf(topics[k])]}</p>
                          <p>
                            随堂检验　{practice[topics.indexOf(topics[k])][0]}
                          </p>
                          <div className="flow">
                            <button onClick={() => explain(k)}>
                              原题与学生作答
                            </button>
                            <button onClick={() => doPractice(k)}>
                              生成同类题
                            </button>
                            <button
                              onClick={() =>
                                exam.plan ? downloadFile(exam.plan) : go(7)
                              }
                            >
                              {exam.plan ? "关联教案" : "示例教案"}
                            </button>
                          </div>
                        </div>
                      ))}
                      <div className="flow">
                        <button
                          className="primary"
                          onClick={() =>
                            reportView(
                              cls +
                                " · " +
                                exam.title +
                                " 课堂讲评\n\n" +
                                advice +
                                "\n\n最后 2 分钟：请学生独立作答并口述方法，记录需要再次辅导的学生。",
                            )
                          }
                        >
                          <Sparkles />
                          生成课堂讲评方案
                        </button>
                        <button
                          className="white"
                          onClick={() => doPractice(top.k)}
                        >
                          生成专项练习
                        </button>
                      </div>
                    </>
                  ) : (
                    <p>暂无已确认错题，请先复核。</p>
                  )}
                </div>
                <div className="stack4">
                  <div className="card">
                    {head(
                      "值得关注",
                      <button className="link" onClick={() => AT(1)}>
                        查看学生 ›
                      </button>,
                    )}
                    {[...infos]
                      .filter((x) => x.diff)
                      .sort((a, b) => a.diff! - b.diff!)
                      .filter((_, i, a) => i < 2 || i >= a.length - 2)
                      .map((x) => (
                        <button
                          className="person"
                          key={x.id}
                          onClick={() => go(5, idx, x.id)}
                        >
                          <b>{x.name}</b>
                          {x.current?.score} 分{change(x.diff)}
                          <ChevronRight />
                        </button>
                      ))}
                    <small>与上次已确认成绩比较</small>
                  </div>
                  <div className="card">
                    {head("成绩分布")}
                    <Chart
                      bar
                      labels={["<60", "60–69", "70–79", "80–89", "90–100"]}
                      values={[0, 60, 70, 80, 90].map(
                        (a, i) =>
                          done.filter(
                            (r) =>
                              r.score >= a &&
                              r.score < [60, 70, 80, 90, 101][i],
                          ).length,
                      )}
                    />
                  </div>
                </div>
              </div>
              <div className="card">
                {head(
                  "逐题正确率",
                  <button className="link" onClick={() => Y(!sort)}>
                    {sort ? "正确率升序" : "按题号"} <ChevronDown />
                  </button>,
                )}
                <div className="compact4">
                  {(sort ? stats : [...stats].sort((a, b) => a.k - b.k))
                    .slice(0, wide ? undefined : 6)
                    .map(({ k, n }) => (
                      <button
                        className="bar good"
                        key={k}
                        onClick={() => explain(k)}
                      >
                        <span>第 {k + 1} 题</span>
                        <span>{topics[k]}</span>
                        <i>
                          <u style={{ width: pct(done.length - n) }} />
                        </i>
                        <b>{pct(done.length - n)}</b>
                      </button>
                    ))}
                </div>
                <button className="link mx-auto" onClick={() => Wide(!wide)}>
                  {wide ? "收起" : "展开全部题目"}
                  <ChevronDown />
                </button>
              </div>
            </>
          )}
        </>
      )}
    </>
  );
  const who = group + "-" + sid,
    records = track[who] || [],
    focusTopic = student.best,
    history4 = student.past.slice(0, range).reverse(),
    personal = student.name + " · " + cls;
  useEffect(() => {
    if (pg === 5 && student.name)
      Recent((a) => [who, ...a.filter((t) => t !== who)].slice(0, 5));
  }, [pg, who]);
  const personalPlan = student.wrongs.length
    ? personal +
      "\n建议优先复习「" +
      focusTopic.t +
      "」，共 " +
      focusTopic.n +
      " 题，答错 " +
      focusTopic.bad +
      " 题。\n先让学生独立讲述原题的解法。" +
      hints[focusTopic.k] +
      "\n再请学生尝试：" +
      practice[focusTopic.k][0] +
      "\n一周后用另一道同类题复测，核对订正情况。"
    : personal + "\n目前没有已确认的错题。";
  function openBank(id: number) {
    go(6);
    SC(group);
    BI(id);
  }
  const [lookup, Lookup] = useState("");
  const found =
    pg === 5
      ? groups.flatMap((g, c) =>
          g.people.flatMap((name, i) => {
            const key = c + "-" + i;
            return (
              lookup.trim()
                ? match(name, i, lookup.trim())
                : recent.includes(key) || stars.includes(key)
            )
              ? [{ name, i, c, key }]
              : [];
          }),
        )
      : [];
  function chooseStudent(x: (typeof found)[number]) {
    Lookup("");
    go(
      5,
      data.findIndex((e) => e.group === x.c),
      x.i,
    );
    (document.activeElement as HTMLElement)?.blur();
  }
  const profile = !students.length ? (
    <p>请先添加学生</p>
  ) : (
    <>
      <div className="between wrap identity">
        <div className="flow">
          <h2>{student.name}</h2>
          {star(sid)}
          <small>
            {cls} · 学号 {no(sid)}
          </small>
          {student.raw?.pending && <em className="orange">当前卷待复核</em>}
        </div>
        <div className="flow">
          <button disabled={sid === 0} onClick={() => J(sid - 1)}>
            <ChevronLeft />
            上一位
          </button>
          <button
            disabled={sid >= students.length - 1}
            onClick={() => J(sid + 1)}
          >
            下一位
            <ChevronRight />
          </button>
          <button
            className="white"
            onClick={() =>
              printText(
                personalPlan +
                  "\n" +
                  student.past
                    .map(
                      (e, i) =>
                        e.title + "　" + student.scores[i].score + " 分",
                    )
                    .join("\n"),
              )
            }
          >
            导出个人报告
          </button>
        </div>
      </div>
      {tabs(["学情概览", "个人错题集", "历史成绩", "练习与复测"], pt, PT)}
      {pt === 0 ? (
        <>
          <div className="metrics personMetrics">
            {[
              "最近已确认",
              "近期均分",
              "较上次",
              "累计错题",
              "重复出错知识点",
            ].map((s, i) => (
              <div className="card" key={s}>
                {s}
                <h1>
                  {
                    [
                      student.last?.score ?? "—",
                      mean(student.scores.slice(0, 5)) ?? "—",
                      change(student.delta),
                      student.wrongs.length,
                      student.topics4.filter(
                        (t) =>
                          student.scores.filter((r) =>
                            r.wrong.some((k) => topics[k] === t.t),
                          ).length > 1,
                      ).length,
                    ][i]
                  }
                </h1>
              </div>
            ))}
          </div>
          <div className="split4">
            <div className="card ai4">
              {head("伴学 · 个人学情诊断", <Bee />)}
              <h3>
                {student.wrongs.length
                  ? "优先巩固「" + focusTopic.t + "」"
                  : "暂无已确认错题"}
              </h3>
              <small>
                依据 {student.scores.length} 次已确认记录 · 模拟建议
              </small>
              {student.wrongs.length > 0 && (
                <>
                  <div className="topic4">
                    <b>薄弱知识点</b>
                    {student.topics4
                      .filter((t) => t.bad)
                      .slice(0, 2)
                      .map((t) => (
                        <button
                          className="person"
                          key={t.t}
                          onClick={() => PT(1)}
                        >
                          {t.t}
                          <span>
                            {t.n} 题中答错 {t.bad} 题
                          </span>
                          <ChevronRight />
                        </button>
                      ))}
                  </div>
                  <div className="topic4">
                    <b>给学生的学习建议</b>
                    <p>
                      先订正一道「{focusTopic.t}
                      」错题，写出每一步的理由。再独立完成下面这道题，检查答案是否合理。
                    </p>
                    <p>{practice[focusTopic.k][0]}</p>
                  </div>
                  <div className="topic4">
                    <b>给老师的辅导建议</b>
                    <p>
                      请学生先口述方法，确认困难所在。{hints[focusTopic.k]}
                      一周后安排同类题复测。
                    </p>
                  </div>
                  <div className="flow">
                    <button
                      className="primary"
                      onClick={() => {
                        Q(focusTopic.k);
                        M("专项练习");
                      }}
                    >
                      生成个性化练习
                    </button>
                    <button
                      className="white"
                      onClick={() => reportView(personalPlan)}
                    >
                      辅导方案
                    </button>
                  </div>
                </>
              )}
              <div className="topic4">
                <b>家长沟通</b>
                <p>根据本人已确认记录起草，编辑后可复制。</p>
                <button className="white" onClick={() => M("家长沟通建议")}>
                  <Sparkles />
                  生成家长沟通建议
                </button>
              </div>
            </div>
            <div className="stack4">
              <div className="card">
                {head("知识点正确率")}
                {student.topics4.map((t) => (
                  <button
                    className={"rate " + (t.rate > 79 ? "r1" : "")}
                    key={t.t}
                    onClick={() => PT(1)}
                  >
                    <div className="between">
                      {t.t}
                      <small>
                        {t.n - t.bad}/{t.n} 题　{t.n ? t.rate + "%" : "—"}
                      </small>
                    </div>
                    <i>
                      <u style={{ width: t.rate + "%" }} />
                    </i>
                  </button>
                ))}
                <small>仅供参考，少量题目不足以判断掌握程度。</small>
              </div>
              <div className="card">
                {head(
                  "个人成绩趋势",
                  <select value={range} onChange={(e) => W(+e.target.value)}>
                    <option value={3}>近 3 次</option>
                    <option value={5}>近 5 次</option>
                    <option value={100}>本学期</option>
                  </select>,
                )}
                <button className="link" onClick={() => Compare(!compare)}>
                  {compare ? "隐藏" : "显示"}班级均分
                </button>
                <Chart
                  values={[]}
                  labels={history4.map((e) => e.date.slice(5))}
                  lines={[
                    {
                      name: student.name,
                      values: history4.map((e) => record(e, sid)!.score),
                    },
                    ...(compare
                      ? [
                          {
                            name: "班级均分",
                            values: history4.map((e) =>
                              mean(e.rows.filter((r) => !r.pending)),
                            ),
                          },
                        ]
                      : []),
                  ]}
                  pick={(i) => go(3, data.indexOf(history4[i]), sid)}
                />
              </div>
            </div>
          </div>
        </>
      ) : pt === 1 ? (
        <div className="card">
          {head(
            "个人错题 · " + student.wrongs.length + " 道",
            <button className="primary" onClick={() => openBank(sid)}>
              选题组卷
            </button>,
          )}
          {student.past.map((e, i) =>
            student.scores[i].wrong.map((k) => (
              <button
                key={i + "-" + k}
                className="person wrap"
                onClick={() => {
                  go(3, data.indexOf(e), sid);
                  setTimeout(() => locate(k), 150);
                }}
              >
                {topics[k]}　{questions[k]}
                <span>
                  {e.title} · 第 {k + 1} 题
                </span>
                <ChevronRight />
              </button>
            )),
          )}
        </div>
      ) : pt === 2 ? (
        <div className="card">
          {history.map((e, i) => {
            let r = e.rows.find((x) => x.id === sid);
            return (
              <button
                className="person wrap"
                key={i}
                disabled={!r}
                onClick={() => go(3, data.indexOf(e), sid)}
              >
                {e.title}
                <small>{e.date}</small>
                <span>
                  {!r
                    ? "未录入"
                    : r.pending
                      ? "待复核"
                      : r.score + " 分 · " + r.wrong.length + " 道错题"}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="card">
          {head(
            "辅导跟踪",
            <button className="primary" onClick={() => M("录入复测")}>
              录入复测
            </button>,
          )}
          {!records.length && (
            <p>暂无记录，保存个人练习后可在这里跟踪复测结果。</p>
          )}
          {records.map((s, i) => (
            <div key={i} className="topic4 whitespace-pre-line">
              {s}
            </div>
          ))}
        </div>
      )}
    </>
  );
  const resources = (
    <div className="card form">
      {head("第四单元 · 小数的意义和性质")}
      <label className="white w-fit">
        <Upload />
        导入教案或空白卷
        <input
          hidden
          type="file"
          accept="image/*,.pdf,.docx"
          multiple
          onChange={(e) =>
            A([
              ...plans,
              ...Array.from(e.target.files || []).map((f) => ({
                name: f.name,
                url: URL.createObjectURL(f),
              })),
            ])
          }
        />
      </label>
      {plans.map((p, i) => (
        <a download={p.name} href={p.url} className="person" key={i}>
          {p.name}
          <Download />
        </a>
      ))}
      {head("示例教案 · 知识点关联")}
      {hints.map((t, i) => (
        <details key={i}>
          <summary>
            第 {i + 1} 课时　{topics[i]}
          </summary>
          <p>{t}</p>
          <button
            className="link"
            onClick={() => {
              Q(i);
              M("专项练习");
            }}
          >
            生成练习 →
          </button>
        </details>
      ))}
      {head("已审核练习")}
      {saved.length ? (
        saved.map((s, i) => (
          <div className="whitespace-pre-line note" key={i}>
            {s}
            <button
              className="white mt-3"
              onClick={() => printText(s.split("参考答案")[0])}
            >
              打印练习 / 保存 PDF
            </button>
          </div>
        ))
      ) : (
        <small>审核后的练习会显示在这里</small>
      )}
    </div>
  );
  const action =
    pg === 1 && scope < 0 ? (
      <button
        className="primary"
        onClick={() => {
          E("");
          M("创建班级");
        }}
      >
        <Plus />
        创建班级
      </button>
    ) : pg === 1 ? (
      <button
        className="primary"
        onClick={() => {
          E("");
          M("添加学生");
        }}
      >
        <Plus />
        添加学生
      </button>
    ) : pg === 2 ? (
      newBtn
    ) : [3, 4].includes(pg) ? (
      testSelect
    ) : null;
  const busy = progress > 0 && progress < 100;
  return (
    <div
      className={
        (menu ? "open " : "") +
        ((pg === 3 ? rvFold : fold) ? "fold " : "") +
        (pg === 3 && full ? "immersive " : "") +
        (modal === "伴学助手" ? "withAI" : "")
      }
    >
      {menu && <div className="shade mobile" onClick={() => S(false)} />}
      <aside>
        <button className="brand" onClick={() => go(0)}>
          <Bee />
          伴学 <span>ClassBee</span>
        </button>
        <nav>
          {nav.map((label, i) => {
            const Icon = icons[i];
            return (
              <React.Fragment key={i}>
                {[1, 4, 7].includes(i) && (
                  <small>
                    {i === 1 ? "教学管理" : i === 4 ? "学情中心" : "资源管理"}
                  </small>
                )}
                <button
                  title={label}
                  className={pg === i ? "active" : ""}
                  onClick={() =>
                    go(
                      i,
                      i === 3 && allPending
                        ? data.findIndex(
                            (e) =>
                              visible.includes(e) &&
                              e.rows.some((r) => r.pending),
                          )
                        : idx,
                    )
                  }
                >
                  <Icon />
                  {label}
                  {i === 3 && allPending > 0 && (
                    <span className="count">{allPending}</span>
                  )}
                </button>
              </React.Fragment>
            );
          })}
        </nav>
        <button className="user" onClick={() => M("演示设置")}>
          <span className="avatar" />
          <div>
            李老师<small>数学教师</small>
          </div>
          <Settings2 />
        </button>
      </aside>
      <header>
        <button onClick={() => S(!menu)} className="mobile">
          <Menu />
        </button>
        <button
          className="foldBtn"
          aria-label="收起导航"
          onClick={() => (pg === 3 ? RF(!rvFold) : setFold(!fold))}
        >
          <PanelLeft />
        </button>
        <strong>{nav[pg]}</strong>
        <span className="divider" />
        <button className="class" onClick={() => M("切换班级")}>
          {scope < 0 ? "全部班级" : cls} · 数学 <ChevronDown />
        </button>
        <div className="flex-1" />
        <button className="finder" onClick={searchAll} aria-label="全局搜索">
          <Search />
          <span>搜索试卷、学生或班级</span>
          <kbd>⌘ K</kbd>
        </button>
        <button
          className="bell"
          aria-label="我的待办"
          onClick={() => M("我的待办")}
        >
          <Bell />
          {!!todos.length && <i />}
        </button>
        <button className="ask" onClick={() => M("伴学助手")}>
          <Sparkles />
          伴学助手
        </button>
      </header>
      <main key={pg}>
        {pg !== 0 && (
          <div className="between wrap">
            <h1>{nav[pg]}</h1>
            <div className="flex gap-2 flex-wrap">
              {pg === 3 && newBtn}
              {pg === 1 && scope >= 0 && (
                <button className="white" onClick={() => switchTo(-1, 1)}>
                  全部班级
                </button>
              )}
              {pg === 1 && scope >= 0 && (
                <button
                  className="white"
                  onClick={() => {
                    E("");
                    M("导入名单");
                  }}
                >
                  导入名单
                </button>
              )}
              {pg === 5 && (
                <div className="lookup">
                  <label className="search">
                    <Search />
                    <input
                      value={lookup}
                      onChange={(e) => Lookup(e.target.value)}
                      placeholder="跨班搜索姓名、学号、拼音首字母"
                      onKeyDown={(e) => {
                        if (
                          e.key === "Enter" &&
                          !e.nativeEvent.isComposing &&
                          found[0]
                        )
                          chooseStudent(found[0]);
                        if (e.key === "Escape") e.currentTarget.blur();
                      }}
                    />
                  </label>
                  <div className="suggest">
                    <small>
                      {lookup
                        ? found.length + " 个匹配结果"
                        : "最近查看与重点关注"}
                    </small>
                    {found.map((x) => (
                      <button
                        key={x.key}
                        className="person"
                        onClick={() => chooseStudent(x)}
                      >
                        {x.name}
                        <span>
                          {groups[x.c].label} · {no(x.i)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {pg === 4 && (
                <>
                  <button className="link" onClick={() => go(3)}>
                    查看试卷 ↗
                  </button>
                </>
              )}
              {action}
              {pg === 4 && (
                <button className="white" onClick={() => M("导出")}>
                  <Download />
                  导出
                  <ChevronDown />
                </button>
              )}
            </div>
          </div>
        )}
        {
          [
            home,
            scope < 0 ? groupDeck : people,
            list,
            review,
            analysis,
            profile,
            <Bank
              key={scope}
              data={data}
              groups={groups}
              scope={scope}
              go={go}
              initial={bankId}
              print={printText}
              show={show}
            />,
            resources,
          ][pg]
        }
      </main>
      {modal && (
        <div
          className={
            "shade " +
            (["伴学助手", "学生概况", "错题详情"].includes(modal)
              ? "drawer"
              : "")
          }
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !busy) M("");
          }}
        >
          <section className="form" role="dialog">
            {head(
              modal,
              <button disabled={busy} onClick={() => M("")}>
                <X />
              </button>,
            )}
            {modal === "学生概况" && (
              <>
                <h2>{personal}</h2>
                <p>
                  最近已确认　{student.last?.score ?? "—"} 分　
                  {change(student.delta)}
                </p>
                <div className="note whitespace-pre-line">{personalPlan}</div>
                <button className="primary" onClick={() => go(5, idx, sid)}>
                  查看完整档案
                </button>
              </>
            )}
            {modal === "导出" && (
              <>
                <small>
                  {cls} · {exam.title}
                </small>
                <button
                  className="white"
                  onClick={() =>
                    writeSheet(
                      [
                        ["学号", "姓名", "成绩", "状态", "错题"].map(
                          (value) => ({ value, type: String }),
                        ),
                        ...infos.map((x) => [
                          { value: no(x.id), type: String },
                          { value: x.name, type: String },
                          { value: x.current?.score ?? null, type: Number },
                          {
                            value: x.current
                              ? "已确认"
                              : x.raw
                                ? "待复核"
                                : "未录入",
                            type: String,
                          },
                          {
                            value:
                              x.current?.wrong.map((k) => k + 1).join("、") ||
                              "",
                            type: String,
                          },
                        ]),
                      ] as any,
                      { fileName: cls + "成绩.xlsx" },
                    )
                  }
                >
                  导出成绩表 Excel
                </button>
                <button className="white" onClick={exportScores}>
                  导出成绩 CSV
                </button>
                <button
                  className="white"
                  onClick={() =>
                    printText(
                      cls +
                        " · " +
                        exam.title +
                        "\n已确认 " +
                        done.length +
                        " 人　平均分 " +
                        (mean(done) ?? "—") +
                        "\n" +
                        advice,
                    )
                  }
                >
                  打印学情报告 / 保存 PDF
                </button>
                <button
                  className="white"
                  onClick={() =>
                    word(
                      exam.title + "错题集",
                      weak.map((w) => questions[w.k]).join("\n\n"),
                    )
                  }
                >
                  导出本卷错题 Word
                </button>
              </>
            )}
            {modal === "导入名单" && (
              <>
                <p>每行一个姓名，也可以上传首列为姓名的 Excel 或 CSV 文件。</p>
                <input
                  type="file"
                  accept=".xlsx,.csv,.txt"
                  onChange={async (e) => {
                    let f = e.target.files?.[0];
                    if (!f) return;
                    try {
                      let list = f.name.endsWith(".xlsx")
                        ? (await readSheet(f)).map((r) => r[0])
                        : (await f.text())
                            .split(/\r?\n/)
                            .map((t) => t.split(",")[0]);
                      E(list.filter((t) => t && t !== "姓名").join("\n"));
                    } catch {
                      show("无法读取，请粘贴名单");
                    }
                  }}
                />
                <textarea
                  rows={7}
                  value={title}
                  onChange={(e) => E(e.target.value)}
                />
                <button
                  className="primary"
                  onClick={() => {
                    let a = title.split(/\s+|、|，/).filter(Boolean);
                    if (!a.length) return;
                    GG(
                      groups.map((g, i) =>
                        i === group ? { ...g, people: [...students, ...a] } : g,
                      ),
                    );
                    E("");
                    M("");
                    show("已添加 " + a.length + " 人");
                  }}
                >
                  确认追加名单
                </button>
              </>
            )}
            {modal === "家长沟通建议" && (
              <Parent
                name={student.name}
                scores={student.scores}
                topic={student.wrongs.length ? focusTopic.t : ""}
                show={show}
              />
            )}
            {modal === "讲评与辅导方案" && (
              <>
                <textarea
                  rows={13}
                  value={report}
                  onChange={(e) => Report(e.target.value)}
                />
                <button className="primary" onClick={() => printText(report)}>
                  打印 / 保存 PDF
                </button>
                <button
                  className="white"
                  onClick={() => word("教学方案", report)}
                >
                  导出 Word
                </button>
              </>
            )}
            {modal === "录入复测" && (
              <form
                className="form"
                onSubmit={(e) => {
                  e.preventDefault();
                  let d = new FormData(e.currentTarget),
                    t = String(d.get("t")),
                    n = Number(d.get("n")),
                    k = Number(d.get("k"));
                  if (k > n) {
                    show("正确数不能超过总题数");
                    return;
                  }
                  let base = student.topics4.find((a) => a.t === t)!;
                  Track({
                    ...track,
                    [who]: [
                      t +
                        " · 复测 " +
                        k +
                        "/" +
                        n +
                        "，正确率 " +
                        Math.round((100 * k) / n) +
                        "%（历史 " +
                        (base.n ? base.rate + "%" : "—") +
                        "）",
                      ...records,
                    ],
                  });
                  M("");
                }}
              >
                <select name="t">
                  {student.topics4.map((t) => (
                    <option key={t.t}>{t.t}</option>
                  ))}
                </select>
                <input
                  name="n"
                  required
                  type="number"
                  min={1}
                  placeholder="总题数"
                />
                <input
                  name="k"
                  required
                  type="number"
                  min={0}
                  placeholder="正确数"
                />
                <button className="primary">保存复测结果</button>
              </form>
            )}

            {modal === "全局搜索" && (
              <>
                <input
                  autoFocus
                  placeholder="搜索试卷、学生或班级"
                  value={term}
                  onChange={(e) => setTerm(e.target.value)}
                />
                {groups.map(
                  (g, c) =>
                    g.label.includes(term) && (
                      <button
                        key={c}
                        className="person"
                        onClick={() => switchTo(c)}
                      >
                        <School />
                        {g.label}
                        <ChevronRight />
                      </button>
                    ),
                )}
                {data
                  .filter((e) => !e.empty && e.title.includes(term))
                  .slice(0, 10)
                  .map((e) => (
                    <button
                      key={data.indexOf(e)}
                      className="person"
                      onClick={() =>
                        go(
                          e.rows.some((r) => r.pending) ? 3 : 4,
                          data.indexOf(e),
                        )
                      }
                    >
                      <FileText />
                      {e.title}
                      <small>{groups[e.group].label}</small>
                    </button>
                  ))}
                {term &&
                  groups.map((g, c) =>
                    g.people.map(
                      (n, i) =>
                        match(n, i, term) && (
                          <button
                            className="person"
                            key={c + "-" + i}
                            onClick={() =>
                              go(
                                5,
                                data.findIndex((e) => e.group === c),
                                i,
                              )
                            }
                          >
                            <Users />
                            {n}
                            <small>{g.label}</small>
                          </button>
                        ),
                    ),
                  )}
                {!groups.some(
                  (g) =>
                    g.label.includes(term) ||
                    g.people.some((s, i) => match(s, i, term)),
                ) &&
                  !data.some((e) => e.title.includes(term)) && (
                    <p>没有匹配的结果</p>
                  )}
              </>
            )}
            {modal === "我的待办" && tasks}
            {modal === "演示设置" && (
              <>
                <p>李老师 · 数学教师</p>
                <p>
                  使用虚构数据和模拟
                  AI。扫码照片经临时服务中转，其他图片留在本页。刷新后重置。
                </p>
                {location.protocol !== "file:" && (
                  <>
                    <a href="ClassBee.html" download className="white">
                      <Download />
                      下载离线版
                    </a>
                    <a href="ClassBee.zip" download className="white">
                      <Download />
                      下载源码
                    </a>
                  </>
                )}
                <button className="primary" onClick={() => location.reload()}>
                  恢复初始演示
                </button>
              </>
            )}
            {modal === "切换班级" &&
              [-1, ...groups.map((_, i) => i)].map((c) => (
                <button
                  className="person"
                  key={c}
                  onClick={() => switchTo(c, pg)}
                >
                  {c < 0 ? "全部班级" : groups[c].label}
                  <span>
                    {c < 0
                      ? groups.length + " 个班级"
                      : groups[c].people.length + " 人"}
                  </span>
                  {scope === c && <Check />}
                </button>
              ))}
            {modal === "录入试卷" && (
              <Intake
                reuse={reuse}
                initial={target}
                groups={groups}
                items={data.filter((e) => !e.empty)}
                finish={(v) =>
                  finish({
                    ...v,
                    source: data.indexOf(
                      data.filter((e) => !e.empty)[v.source],
                    ),
                  })
                }
              />
            )}
            {modal === "批量确认" && (
              <>
                <p>
                  将归档 {normal.length} 份正常卷。
                  {pending.length - normal.length} 份异常卷仍需单独确认。
                </p>
                <div className="note">
                  {normal
                    .map((r) => students[r.id] + " " + r.score + "分")
                    .join("　")}
                </div>
                <button className="primary" onClick={batch}>
                  确认归档
                </button>
              </>
            )}
            {modal === "同卷对比" && (
              <>
                <b>{exam.title}</b>
                <small>仅统计同一套试卷已确认的成绩</small>
                {data
                  .filter((e) => e.family === exam.family)
                  .map((e) => {
                    let a = e.rows.filter((r) => !r.pending);
                    return (
                      <button
                        className="person"
                        key={e.group}
                        onClick={() => go(4, data.indexOf(e))}
                      >
                        {groups[e.group].label}
                        <span>
                          {a.length} 人 · 均分 {mean(a) ?? "—"}
                        </span>
                        <ChevronRight />
                      </button>
                    );
                  })}
                <button
                  className="white"
                  onClick={() => {
                    setReuse(
                      data
                        .filter((e) => !e.empty)
                        .findIndex((e) => e.family === exam.family),
                    );
                    K(
                      groups.findIndex(
                        (_, c) =>
                          !data.some(
                            (e) => e.group === c && e.family === exam.family,
                          ),
                      ) < 0
                        ? (group + 1) % groups.length
                        : groups.findIndex(
                            (_, c) =>
                              !data.some(
                                (e) =>
                                  e.group === c && e.family === exam.family,
                              ),
                          ),
                    );
                    M("录入试卷");
                  }}
                >
                  录入其他班级
                </button>
              </>
            )}
            {["添加学生", "创建班级"].includes(modal) && (
              <form
                className="form"
                onSubmit={(e) => {
                  e.preventDefault();
                  let name = title.trim();
                  if (!name) return;
                  if (modal === "添加学生") {
                    let arr = name.split(/[、，,\s]+/).filter(Boolean);
                    GG(
                      groups.map((g, i) =>
                        i === group
                          ? { ...g, people: [...students, ...arr] }
                          : g,
                      ),
                    );
                    F("");
                    M("");
                    show("已添加 " + arr.length + " 名学生");
                  } else {
                    if (groups.some((g) => g.label === name)) {
                      show("班级名称已存在");
                      return;
                    }
                    GG([...groups, { label: name, people: [] }]);
                    D([
                      ...data,
                      {
                        group: groups.length,
                        title: "待录入",
                        family: -1,
                        date: "",
                        rows: [],
                        empty: true,
                      },
                    ]);
                    I(data.length);
                    SC(groups.length);
                    J(0);
                    F("");
                    M("添加学生");
                    E("");
                  }
                }}
              >
                <input
                  value={title}
                  onChange={(e) => E(e.target.value)}
                  placeholder={
                    modal === "添加学生" ? "学生姓名，可用空格分隔" : "班级名称"
                  }
                  required
                />
                <button className="primary">确定</button>
              </form>
            )}
            {modal === "错题详情" && (
              <>
                <b>
                  第 {q + 1} 题 · {topics[q]}
                </b>
                <p>{questions[q]}</p>
                <details>
                  <summary>查看原题影像</summary>
                  {sourceImage(q)}
                  {exam.blank && (
                    <button
                      className="white"
                      onClick={() => downloadFile(exam.blank!)}
                    >
                      下载已上传的空白卷
                    </button>
                  )}
                </details>
                <small>参考答案　{ans[q]}</small>
                <b>
                  答错学生 · {done.filter((r) => r.wrong.includes(q)).length} 人
                </b>
                <div className="flex flex-wrap gap-2">
                  {done
                    .filter((r) => r.wrong.includes(q))
                    .map((r) => (
                      <button
                        key={r.id}
                        className="chip"
                        onClick={() => {
                          go(3, idx, r.id);
                          setTimeout(() => locate(q), 150);
                        }}
                      >
                        {students[r.id]}
                      </button>
                    ))}
                </div>
                <div className="note">
                  第 {key + 1} 课时 · 讲评建议<p>{hints[key]}</p>
                </div>
                {practiceBtn}
              </>
            )}
            {modal === "专项练习" && (
              <form
                className="form"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (pg === 5) {
                    Track({
                      ...track,
                      [who]: [
                        topics[q] +
                          "\n" +
                          new FormData(e.currentTarget).get("content"),
                        ...records,
                      ],
                    });
                    M("");
                    PT(3);
                    show("练习已加入辅导记录");
                    return;
                  }
                  V([
                    ...saved,
                    topics[q] +
                      "\n" +
                      new FormData(e.currentTarget).get("content"),
                  ]);
                  go(7);
                  show("练习已保存至教学资源");
                }}
              >
                <b>{topics[q]} · 模拟生成</b>
                <textarea
                  name="content"
                  rows={7}
                  required
                  defaultValue={
                    "1. " +
                    lesson[0] +
                    "\n\n2. " +
                    lesson[1] +
                    "\n\n参考答案：" +
                    lesson[2]
                  }
                />
                <button className="primary">审核通过并保存</button>
              </form>
            )}
            {modal === "伴学助手" && (
              <>
                <Bee />
                <b>
                  {cls} · {exam.title}
                </b>
                <small>演示模式 · 根据已确认数据提供预设回答</small>
                {[
                  "班级平均分是多少？",
                  "哪道题最需要讲解？",
                  "帮我出两道练习题",
                ].map((t) => (
                  <button key={t} className="white" onClick={() => ask(t)}>
                    {t}
                  </button>
                ))}
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    ask(msg);
                  }}
                >
                  <input
                    value={msg}
                    placeholder="问问伴学助手"
                    onChange={(e) => B(e.target.value)}
                  />
                  <button className="primary">
                    <ArrowUp />
                  </button>
                </form>
                {chat.map((s, i) => (
                  <p className={i % 2 ? "note" : ""} key={i}>
                    {s}
                  </p>
                ))}
              </>
            )}
          </section>
        </div>
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  location.hash.startsWith("#phone=") ? <Phone /> : <App />,
);
