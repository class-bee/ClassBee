import http from "node:http";
import fs from "node:fs";
import crypto from "node:crypto";
const sessions = new Map(),
  token = () => crypto.randomBytes(18).toString("hex");
setInterval(() => {
  for (const [k, v] of sessions) if (v.until < Date.now()) sessions.delete(k);
}, 10000);
http
  .createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const send = (o, s = 200) => {
      res.writeHead(s, { "Content-Type": "application/json" });
      res.end(JSON.stringify(o));
    };
    try {
      const path = req.url.split("?")[0];
      if (req.method === "GET") {
        let v = path.startsWith("/v4/")
            ? 4
            : path.startsWith("/v3/")
              ? 3
              : path.startsWith("/v2/")
                ? 2
                : 0,
          file = path.slice(v ? 4 : 1) || "index.html";
        if (!["index.html", "ClassBee.html", "ClassBee.zip"].includes(file))
          return send({}, 404);
        let buf = fs.readFileSync(
          (v === 4
            ? "dist/"
            : v === 3
              ? "../bee3/dist/"
              : v === 2
                ? "../bee2/dist/"
                : "../bee/dist/") + file,
        );
        res.setHeader(
          "Content-Type",
          file.endsWith("zip") ? "application/zip" : "text/html;charset=utf-8",
        );
        if (file != "index.html")
          res.setHeader(
            "Content-Disposition",
            'attachment; filename="' + file + '"',
          );
        return res.end(buf);
      }
      if (
        !["/v2/sync", "/v3/sync", "/v4/sync"].includes(path) ||
        req.headers["content-type"] !== "application/json"
      )
        return send({}, 403);
      let b = "";
      for await (const c of req) {
        b += c;
        if (b.length > 2800000) return send({}, 413);
      }
      let { op, key, auth, pic, label } = JSON.parse(b);
      if (op === "create" && sessions.size < 12) {
        key = token();
        auth = token();
        sessions.set(key, {
          auth,
          label,
          until: Date.now() + 600000,
          pics: [],
          state: "等待手机连接",
        });
        return send({ key, auth });
      }
      let s = sessions.get(key);
      if (!s || s.until < Date.now()) return send({}, 410);
      if (auth === s.auth) {
        if (op === "close") {
          sessions.delete(key);
          return send({});
        }
        if (op === "approve" && s.phone) s.state = "已连接";
        return send({ state: s.state, pics: s.pics.splice(0) });
      }
      if (op === "join" && !s.phone) {
        s.phone = auth;
        s.state = "等待电脑确认";
      }
      if (!auth || auth !== s.phone) return send({}, 403);
      if (op === "photo") {
        if (
          s.state !== "已连接" ||
          s.pics.length >= 5 ||
          !/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(pic)
        )
          return send({}, 400);
        s.pics.push(pic);
      }
      return send({ state: s.state, label: s.label });
    } catch {
      send({}, 400);
    }
  })
  .listen(3000, process.env.HOST || "127.0.0.1");
