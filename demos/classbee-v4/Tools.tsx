import React, { useState } from "react";
import { zipSync, strToU8 } from "fflate";
import { Star, X, Search, ChevronRight } from "lucide-react";
import { topics, questions, practice, ans, bad, hints, type Row } from "./data";
import type { Paper } from "./main";
export const types = [
  "填空",
  "计算",
  "比较",
  "填空",
  "填空",
  "填空",
  "应用",
  "应用",
  "填空",
  "比较",
];
const xml = (s: string) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
export function word(title: string, text: string) {
  const files = zipSync({
    "[Content_Types].xml": strToU8(
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    ),
    "_rels/.rels": strToU8(
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    ),
    "word/document.xml": strToU8(
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
        text
          .split("\n")
          .map(
            (s) =>
              '<w:p><w:r><w:t xml:space="preserve">' +
              xml(s) +
              "</w:t></w:r></w:p>",
          )
          .join("") +
        "</w:body></w:document>",
    ),
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([new Uint8Array(files)], {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    }),
  );
  a.download = title + ".docx";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
export function sourceImage(k: number) {
  return (
    <figure>
      <small>示例原卷 · 第 {k + 1} 题</small>
      <svg
        style={{ width: "100%", height: "auto", background: "#f7f7f4" }}
        viewBox="0 0 580 100"
      >
        <text x="18" y="46" fontSize="18" fontFamily="serif">
          {k + 1}. {questions[k]}
        </text>
        <path d="M40 80 H260" stroke="#999" />
      </svg>
    </figure>
  );
}
export function Parent({
  name,
  scores,
  topic,
  show,
}: {
  name: string;
  scores: Row[];
  topic: string;
  show: (s: string) => void;
}) {
  function make(i: number, j: number, v = 0) {
    const intro = [
      name + "家长您好，想和您交流一下孩子近期的数学学习情况。",
      name + "家长您好。",
      "尊敬的" + name + "家长，您好！",
    ][j];
    const fact = scores.length
      ? "最近一次已确认成绩为" + scores[0].score + "分。"
      : "目前还没有已确认的成绩。";
    return (
      intro +
      "\n" +
      [
        "近期学习反馈：",
        "本次测评反馈：",
        "家长会上，建议我们一起关注以下情况。",
        "回顾本学期已记录的学习情况，",
      ][i] +
      fact +
      (topic
        ? "可以优先巩固「" +
          topic +
          "」。" +
          hints[topics.indexOf(topic)] +
          (v % 2
            ? "可以请孩子当一次小老师，讲清一道订正题的思路。"
            : "本周建议选两道同类题练习，下周我会再了解掌握情况。")
        : "可以请孩子选一道有代表性的题，讲一讲解题思路。") +
      [
        "\n每一次主动检查都值得鼓励，感谢您的配合！",
        "",
        "\n感谢您对教学工作的支持。",
      ][j]
    );
  }
  const [i, I] = useState(0),
    [j, J] = useState(0),
    [v, V] = useState(0),
    [s, S] = useState(make(0, 0));
  return (
    <>
      <div className="flow">
        {[
          ["日常反馈", "考试反馈", "家长会", "期末评语"],
          ["温和鼓励", "客观简洁", "正式专业"],
        ].map((a, n) => (
          <select
            key={n}
            value={n ? j : i}
            onChange={(e) => {
              let x = +e.target.value;
              n ? J(x) : I(x);
              S(make(n ? i : x, n ? x : j));
            }}
          >
            {a.map((t, k) => (
              <option value={k} key={k}>
                {t}
              </option>
            ))}
          </select>
        ))}
      </div>
      <textarea rows={9} value={s} onChange={(e) => S(e.target.value)} />
      <small>模拟草稿，仅供编辑和复制，请核对后自行发送。</small>
      <div className="flow">
        <button
          className="white"
          onClick={() => {
            V(v + 1);
            S(make(i, j, v + 1));
          }}
        >
          换一版
        </button>
        <button
          className="primary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(s);
              show("已复制");
            } catch {
              document.querySelector("textarea")?.select();
              show("请手动复制");
            }
          }}
        >
          复制文案
        </button>
      </div>
    </>
  );
}
const memory = {
  f: new Set<number>(),
  ed: [...questions],
  sets: [] as string[],
};
export function Bank({
  data,
  groups,
  scope,
  go,
  initial,
  print,
  show,
}: {
  data: Paper[];
  groups: { label: string; people: string[] }[];
  scope: number;
  go: (p: number, i: number, id: number) => void;
  initial: number;
  print: (s: string) => void;
  show: (s: string) => void;
}) {
  const [q, Q] = useState(-1),
    [term, T] = useState(""),
    [student, S] = useState(
      initial < 0 ? "" : groups[scope]?.people[initial] || "",
    ),
    [topic, H] = useState(""),
    [type, Y] = useState(""),
    [min, M] = useState(0),
    [sort, O] = useState(0),
    [paper, P] = useState(-1),
    [tab, B] = useState(0),
    [sel, A] = useState<number[]>([]),
    [mode, D] = useState(0),
    [sheet, W] = useState(false),
    [answers, F] = useState(true),
    [space, L] = useState(true),
    [target, G] = useState(initial < 0 ? 0 : 2),
    [preview, V] = useState(""),
    [edit, E] = useState(""),
    [, refresh] = useState(0);
  const exams = data.filter(
    (e) => (scope < 0 || e.group === scope) && !e.empty,
  );
  const entries = exams
    .filter((e) => paper < 0 || data.indexOf(e) === paper)
    .flatMap((e) =>
      e.rows
        .filter((r) => !r.pending)
        .map((r) => ({ e, r, name: groups[e.group].people[r.id] })),
    );
  const all = questions.map((_, k) => {
    const list = entries.filter((x) => x.r.wrong.includes(k)),
      n = list.length;
    return { k, list, n, rate: Math.round((n * 100) / (entries.length || 1)) };
  });
  const items = all
    .filter(
      ({ k, n, list, rate }) =>
        n &&
        (!student || list.some((x) => x.name.includes(student))) &&
        (!topic || topic === topics[k]) &&
        (!type || type === types[k]) &&
        rate >= min &&
        (memory.ed[k] + topics[k] + "第" + (k + 1) + "题").includes(term) &&
        (tab !== 1 || memory.f.has(k)),
    )
    .sort((a, b) => (sort ? a.k - b.k : b.rate - a.rate));
  const priority = [...items].sort((a, b) => b.rate - a.rate)[0];
  function open(k: number) {
    Q(k);
    E(memory.ed[k]);
  }
  const ix = (k: number) => topics.indexOf(topics[k]);
  function build() {
    const pairs = sel.flatMap((k) => {
      let t = ix(k),
        j = k === t ? 0 : 1;
      return [
        [memory.ed[k], ans[k]],
        [practice[t][j], practice[t][2].split("，")[j]],
      ].filter((_, i) => mode === 2 || i === mode);
    });
    return (
      (scope < 0 ? "数学" : groups[scope].label) +
      " · 错题专项练习\n" +
      (target === 2
        ? "姓名：" + student
        : target
          ? "答错学生巩固练习　姓名：________"
          : "全班练习　姓名：________") +
      "\n\n" +
      pairs
        .map(([s], i) => i + 1 + ". " + s)
        .join(space ? "\n\n\n\n" : "\n\n") +
      (answers
        ? "\n\n参考答案\n" +
          pairs.map(([, a], i) => i + 1 + ". " + a).join("\n")
        : "")
    );
  }
  const close = () => {
    Q(-1);
    W(false);
    V("");
  };
  React.useEffect(() => {
    function esc(e: KeyboardEvent) {
      if (e.key === "Escape") close();
    }
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  const blanks = [
    ...new Set(
      exams
        .filter((e) => paper < 0 || data.indexOf(e) === paper)
        .map((e) => e.blank)
        .filter((f): f is File => !!f),
    ),
  ];

  const dropdown = (
    a: string[],
    value: string,
    set: (s: string) => void,
    label: string,
  ) => (
    <select value={value} onChange={(e) => set(e.target.value)}>
      <option value="">{label}</option>
      {[...new Set(a)].map((t) => (
        <option key={t}>{t}</option>
      ))}
    </select>
  );
  return (
    <>
      <div className="tabs">
        {["全部错题", "我的收藏", "我的组卷"].map((t, i) => (
          <button
            key={i}
            className={i === tab ? "current" : ""}
            onClick={() => {
              B(i);
              A([]);
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === 2 ? (
        <div className="card">
          {!memory.sets.length && "暂无保存的练习卷"}
          {memory.sets.map((t, i) => (
            <button
              className="person"
              key={i}
              onClick={() => {
                V(t);
                W(true);
              }}
            >
              {t.split("\n")[0]} · {memory.sets.length - i}
              <span>查看与打印 ›</span>
            </button>
          ))}
        </div>
      ) : (
        <>
          <div className="flow bankFilters">
            <select
              value={paper}
              onChange={(e) => {
                P(+e.target.value);
                A([]);
              }}
            >
              <option value="-1">全部试卷与作业</option>
              {exams.map((e) => (
                <option key={data.indexOf(e)} value={data.indexOf(e)}>
                  {groups[e.group].label} · {e.title}
                </option>
              ))}
            </select>
            <input
              placeholder="搜索学生姓名"
              value={student}
              onChange={(e) => {
                S(e.target.value);
                A([]);
              }}
            />
            <input
              placeholder="搜索题干或知识点"
              value={term}
              onChange={(e) => T(e.target.value)}
            />
            {dropdown(topics, topic, H, "全部知识点")}
            {dropdown(types, type, Y, "全部题型")}
            <select value={min} onChange={(e) => M(+e.target.value)}>
              {[0, 10, 20, 30, 40].map((x) => (
                <option key={x} value={x}>
                  {x ? "错误率 ≥ " + x + "%" : "全部错误率"}
                </option>
              ))}
            </select>
          </div>
          {items.length > 0 && (
            <div className="note between wrap">
              <div>
                <b>伴学建议 · 优先讲评{topics[priority.k]}</b>
                <p>{hints[ix(priority.k)]}</p>
              </div>
              <button className="white" onClick={() => open(priority.k)}>
                查看讲评建议 <ChevronRight />
              </button>
            </div>
          )}
          <div className="card bank">
            <div className="between wrap">
              <h2>错题清单 · {items.length} 题</h2>
              <select value={sort} onChange={(e) => O(+e.target.value)}>
                <option value="0">错误率降序</option>
                <option value="1">题号升序</option>
              </select>
            </div>
            <small>
              按示例题干合并，仅统计已确认答卷。搜索学生可筛出其错题，错误率仍按所选试卷统计。
            </small>
            {items.map(({ k, n, rate }) => (
              <div className="bankRow" key={k}>
                <input
                  type="checkbox"
                  checked={sel.includes(k)}
                  onChange={() =>
                    A(
                      sel.includes(k)
                        ? sel.filter((x) => x !== k)
                        : [...sel, k],
                    )
                  }
                />
                <button onClick={() => open(k)}>
                  <b>
                    {k + 1}. {memory.ed[k]}
                  </b>
                  <small>
                    {topics[k]}　·　{types[k]}题
                  </small>
                </button>
                <button onClick={() => open(k)}>
                  <b className="wait4">{rate}%</b>
                  <small>{n} 人次答错</small>
                </button>
                <button
                  aria-label="收藏"
                  onClick={() => {
                    memory.f.has(k) ? memory.f.delete(k) : memory.f.add(k);
                    refresh((x) => x + 1);
                  }}
                >
                  <Star fill={memory.f.has(k) ? "#ffc13d" : "none"} />
                </button>
                <button onClick={() => open(k)}>详情 ›</button>
              </div>
            ))}
            {!items.length && <p>暂无符合条件的错题</p>}
          </div>
          <div className="between wrap bulk4">
            <button onClick={() => A(items.map((x) => x.k))}>
              全选当前结果
            </button>
            <button onClick={() => A([])}>清空</button>
            <button
              className="primary"
              disabled={!sel.length}
              onClick={() => W(true)}
            >
              生成练习卷（{sel.length}）
            </button>
          </div>
        </>
      )}
      {(q >= 0 || sheet) && (
        <div className="shade" onClick={close}>
          <section
            className="form bankModal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="between">
              <h2>
                {sheet ? "练习卷" : topics[q] + " · 第 " + (q + 1) + " 题"}
              </h2>
              <button onClick={close}>
                <X />
              </button>
            </div>
            {sheet ? (
              preview ? (
                <>
                  <textarea
                    rows={13}
                    value={preview}
                    onChange={(e) => V(e.target.value)}
                  />
                  <div className="flow">
                    <button
                      className="white"
                      onClick={() => word("专项练习", preview)}
                    >
                      导出 Word
                    </button>
                    <button className="white" onClick={() => print(preview)}>
                      打印 / 保存 PDF
                    </button>
                    <button
                      className="primary"
                      onClick={() => {
                        memory.sets.unshift(preview);
                        close();
                        B(2);
                        show("已保存至我的组卷");
                      }}
                    >
                      保存练习卷
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <select value={mode} onChange={(e) => D(+e.target.value)}>
                    <option value="0">原题重练</option>
                    <option value="1">同类变式</option>
                    <option value="2">原题 + 变式</option>
                  </select>
                  <select value={target} onChange={(e) => G(+e.target.value)}>
                    <option value="0">全班练习</option>
                    <option value="1">答错学生巩固练习</option>
                    <option value="2">个人练习</option>
                  </select>
                  {target === 2 && (
                    <input
                      placeholder="请输入完整学生姓名"
                      value={student}
                      onChange={(e) => S(e.target.value)}
                    />
                  )}
                  {target === 1 && (
                    <small>
                      适用学生 ·{" "}
                      {[
                        ...new Set(
                          sel.flatMap((k) => all[k].list.map((x) => x.name)),
                        ),
                      ].join("、")}
                    </small>
                  )}
                  <label>
                    <input
                      type="checkbox"
                      checked={answers}
                      onChange={() => F(!answers)}
                    />{" "}
                    附参考答案
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={space}
                      onChange={() => L(!space)}
                    />{" "}
                    留出答题空间
                  </label>
                  <button
                    className="primary"
                    disabled={
                      target === 2 &&
                      !entries.some((x) => x.name === student.trim())
                    }
                    onClick={() => V(build())}
                  >
                    预览并编辑
                  </button>
                </>
              )
            ) : (
              <>
                {sourceImage(q)}
                {blanks.map((file, i) => (
                  <button
                    key={i}
                    className="link"
                    onClick={() => {
                      const a = document.createElement("a");
                      a.href = URL.createObjectURL(file);
                      a.download = file.name;
                      a.click();
                      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
                    }}
                  >
                    下载空白卷 · {file.name}
                  </button>
                ))}
                <textarea
                  rows={2}
                  value={edit}
                  onChange={(e) => E(e.target.value)}
                />
                <div className="between">
                  参考答案　{ans[q]}
                  <button
                    className="link"
                    disabled={!edit.trim()}
                    onClick={() => {
                      memory.ed[q] = edit;
                      show("已更新题干，请核对参考答案");
                    }}
                  >
                    保存题干
                  </button>
                </div>
                <div className="note">
                  <b>伴学讲评建议</b>
                  <p>典型错答示例　{bad[q]}</p>
                  {hints[ix(q)]}
                  <p>随堂练习　{practice[ix(q)][0]}</p>
                </div>
                <button
                  className="primary"
                  onClick={() => {
                    A([...new Set([...sel, q])]);
                    W(true);
                  }}
                >
                  加入并组卷
                </button>
                <details>
                  <summary>答错学生 · {all[q].n} 人次，点击查看答卷</summary>
                  {all[q].list.map(({ e, r, name }, i) => (
                    <button
                      className="person"
                      key={i}
                      onClick={() => go(3, data.indexOf(e), r.id)}
                    >
                      {name}
                      <span>
                        {groups[e.group].label} · {e.title}
                      </span>
                    </button>
                  ))}
                </details>
              </>
            )}
          </section>
        </div>
      )}
    </>
  );
}
