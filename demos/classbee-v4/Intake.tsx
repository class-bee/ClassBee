import React, { useEffect, useState } from "react";
import QR from "qrcode";
import { Camera, CloudUpload, Smartphone, X, Check } from "lucide-react";
async function sync(payload: object) {
  let r = await fetch("./sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!r.ok) throw Error();
  return r.json();
}
async function jpeg(file: File) {
  let img = await createImageBitmap(file),
    canvas = document.createElement("canvas"),
    rate = Math.min(1, 1600 / Math.max(img.width, img.height));
  canvas.width = img.width * rate;
  canvas.height = img.height * rate;
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  return canvas.toDataURL("image/jpeg", 0.8);
}
export function Phone() {
  let [state, S] = useState("正在连接"),
    [label, L] = useState(""),
    [images, U] = useState<string[]>([]),
    [busy, B] = useState(false),
    [err, E] = useState("");
  let [id] = useState(() => ({
    key: location.hash.slice(7),
    auth: crypto.randomUUID(),
  }));
  useEffect(() => {
    let t = 0;
    async function poll() {
      try {
        let r = await sync({ ...id, op: "join" });
        S(r.state);
        L(r.label);
        t = window.setTimeout(poll, 1500);
      } catch {
        S("连接已结束，请重新扫码");
      }
    }
    poll();
    return () => clearTimeout(t);
  }, []);
  async function send(files: FileList) {
    B(true);
    E("");
    try {
      for (let f of Array.from(files)) {
        let pic = await jpeg(f);
        await sync({ ...id, op: "photo", pic });
        U((x) => [pic, ...x]);
      }
    } catch {
      E("有照片未送达，请稍后重新选择。");
    }
    B(false);
  }
  return (
    <div className="phone form card">
      <h2>伴学 ClassBee · 手机采集</h2>
      <b>{label}</b>
      <p className="note">
        {state} · 已发送 {images.length} 页
      </p>
      <small>
        照片经预览服务传到电脑，请仅使用脱敏示例卷。保持当前页面打开。
      </small>
      {state === "已连接" && (
        <>
          {[true, false].map((cam) => (
            <label className={cam ? "primary" : "white"} key={String(cam)}>
              <Camera />
              {busy ? "正在传输…" : cam ? "拍摄下一页" : "相册批量选择"}
              <input
                type="file"
                hidden
                capture={cam ? "environment" : undefined}
                disabled={busy}
                multiple={!cam}
                accept="image/*"
                onChange={(e) => {
                  if (e.target.files) send(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
          ))}
          {err}
        </>
      )}
      <div className="thumbs">
        {images.map((pic, i) => (
          <img key={i} src={pic} />
        ))}
      </div>
    </div>
  );
}
function Pair({
  label,
  receive,
}: {
  label: string;
  receive: (pics: string[]) => void;
}) {
  let [url, V] = useState(""),
    [code, C] = useState(""),
    [state, S] = useState("生成连接中…"),
    [id, I] = useState<any>();
  useEffect(() => {
    let t = 0,
      active = true,
      pair: any;
    async function init() {
      try {
        pair = await sync({ op: "create", label });
        if (!active) return;
        I(pair);
        let link = location.href.split("#")[0] + "#phone=" + pair.key;
        V(link);
        C(await QR.toDataURL(link, { width: 230, margin: 1 }));
        async function poll() {
          try {
            let r = await sync({ ...pair, op: "read" });
            if (!active) return;
            S(r.state);
            if (r.pics.length) receive(r.pics);
            t = window.setTimeout(poll, 900);
          } catch {
            S("连接过期，请重新配对");
          }
        }
        poll();
      } catch {
        S("当前环境不支持扫码，请使用本地导入");
      }
    }
    init();
    return () => {
      active = false;
      clearTimeout(t);
      if (pair) sync({ ...pair, op: "close" }).catch(() => {});
    };
  }, []);
  return (
    <div className="form items-center">
      {code && (
        <a target="_blank" rel="noreferrer" href={url}>
          <img width="188" src={code} />
        </a>
      )}
      <b>{state}</b>
      {state === "等待电脑确认" && (
        <button
          className="primary"
          onClick={() =>
            sync({ ...id, op: "approve" }).catch(() => S("连接过期"))
          }
        >
          确认连接
        </button>
      )}
      <small>
        手机扫码或点击二维码打开采集端，10
        分钟有效。请在手机登录同一预览账号，仅传脱敏照片。
      </small>
    </div>
  );
}
export type Entry = {
  title: string;
  group: number;
  date: string;
  pics: string[];
  blank?: File;
  plan?: File;
  source: number;
  pages: number;
};
export function Intake({
  groups,
  initial,
  items,
  finish,
  reuse,
}: {
  reuse: number;
  groups: { label: string; people: string[] }[];
  initial: number;
  items: { title: string; group: number; date: string; family: number }[];
  finish: (entry: Entry) => void;
}) {
  let ref = React.useRef<number>(0);
  useEffect(() => () => clearInterval(ref.current), []);
  let [group, G] = useState(initial),
    [title, T] = useState(items[reuse]?.title || ""),
    [date, D] = useState(
      items[reuse]?.date || new Date().toISOString().slice(0, 10),
    ),
    [pics, U] = useState<string[]>([]),
    [blank, A] = useState<File>(),
    [plan, H] = useState<File>(),
    [source, R] = useState(reuse),
    [pair, P] = useState(false),
    [pages, W] = useState(1),
    [progress, Z] = useState(0),
    [auto, Y] = useState(false);
  const add = (files: FileList) =>
    U((x) => [
      ...x,
      ...Array.from(files)
        .filter((f) => f.type.startsWith("image/"))
        .map((f) => URL.createObjectURL(f)),
    ]);
  let total = groups[group].people.length;
  function submit() {
    let n = 0;
    P(false);
    let timer = (ref.current = window.setInterval(() => {
      Z((n += 25));
      if (n === 100) {
        clearInterval(timer);
        finish({
          title: title.trim() || "第四单元随堂练习",
          date,
          group,
          pics,
          blank,
          plan,
          source,
          pages,
        });
      }
    }, 250));
  }
  if (progress)
    return (
      <>
        <p>模拟识别中 · {progress}%</p>
        <progress max={100} value={progress} />
      </>
    );
  return (
    <div className="form">
      {!pair && (
        <>
          <label>
            录入班级
            <select
              className="w-full"
              value={group}
              onChange={(e) => G(+e.target.value)}
            >
              {groups.map((g, i) => (
                <option key={i} value={i}>
                  {g.label} · {g.people.length} 人
                </option>
              ))}
            </select>
          </label>
          <label>
            试卷来源
            <select
              className="w-full"
              value={source}
              onChange={(e) => {
                let i = +e.target.value;
                R(i);
                T(items[i]?.title || "");
                D(items[i]?.date || new Date().toISOString().slice(0, 10));
              }}
            >
              <option value={-1}>新录入一份试卷</option>
              {items.map((e, i) =>
                items.findIndex((a) => a.family === e.family) === i ? (
                  <option key={i} value={i}>
                    复用 · {e.title} · {e.date.slice(5)}
                  </option>
                ) : null,
              )}
            </select>
          </label>
          <div className="flex gap-2">
            <input
              disabled={source >= 0}
              value={title}
              onChange={(e) => T(e.target.value)}
              placeholder="试卷名称（默认随堂练习）"
            />
            <input
              style={{ flex: "0 0 152px" }}
              type="date"
              value={date}
              onChange={(e) => D(e.target.value)}
            />
          </div>
          <details>
            <summary>空白试卷和教案（选填）</summary>
            <label>
              空白卷
              <input type="file" onChange={(e) => A(e.target.files?.[0])} />
            </label>
            <label>
              教案
              <input type="file" onChange={(e) => H(e.target.files?.[0])} />
            </label>
          </details>
          <small>
            {source >= 0
              ? "复用原题，独立记录本班成绩。"
              : blank
                ? "保留空白卷供核对。"
                : "未上传空白卷。"}
            演示固定使用 100 分示例题，按名单模拟识别。仅使用脱敏文件。
          </small>
          {location.protocol.startsWith("http") && (
            <button className="primary" onClick={() => P(true)}>
              <Smartphone />
              手机扫码拍摄
            </button>
          )}
          <div className="flex gap-2">
            <label
              className="white flex-1"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                add(e.dataTransfer.files);
              }}
            >
              <CloudUpload />
              批量导入图片
              <input
                hidden
                type="file"
                multiple
                accept="image/*"
                onChange={(e) => {
                  if (e.target.files) add(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
            <label className="white">
              <Camera />
              拍照
              <input
                hidden
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => {
                  if (e.target.files) add(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
        </>
      )}
      {pair && (
        <>
          <b>
            {groups[group].label} · {title || "第四单元随堂练习"}
          </b>
          <Pair
            label={groups[group].label + " · " + (title || "第四单元随堂练习")}
            receive={(p) => U((a) => [...a, ...p])}
          />
          <button className="white" onClick={() => P(false)}>
            结束连接
          </button>
        </>
      )}
      {pics.length > 0 && (
        <>
          <div className="between">
            已收到 {pics.length} 页
            <select value={pages} onChange={(e) => W(+e.target.value)}>
              {[1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  每人 {n} 页
                </option>
              ))}
            </select>
          </div>
          <div className="thumbs">
            {pics.map((s, i) => (
              <button key={i} onClick={() => U(pics.filter((_, j) => i !== j))}>
                <img src={s} />
                <X />
              </button>
            ))}
          </div>
        </>
      )}
      {!total ? (
        <small>班级暂无学生，请先添加学生。</small>
      ) : pics.length > total * pages ? (
        "超出班级人数，请移除多余图片"
      ) : pics.length % pages ? (
        "最后一份缺页，请补拍或调整页数"
      ) : (
        <button
          className={pair && !pics.length ? "white" : "primary"}
          onClick={submit}
        >
          {pics.length
            ? "模拟识别 " + pics.length / pages + " 份试卷"
            : "使用示例卷体验录入"}
        </button>
      )}
    </div>
  );
}
