"""Private, local-only editor for the Hilbertmath static site."""
from __future__ import annotations

import base64
import binascii
import json
import os
import re
import secrets
import subprocess
import sys
import tempfile
import threading
import time
import webbrowser
from datetime import date, datetime, timezone
from html import escape
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

import markdown
import yaml

ROOT = Path(__file__).resolve().parents[1]
STORE = Path("F:/ChatGPT/个人规划/写作室")
REMOTE = "git@github.com:Hilbertear/Hilbertmath.git"
PUBLIC = "https://hilbertear.github.io/Hilbertmath/"
SECTIONS = {"essay": ("writing/essays", "随笔"), "reading": ("writing/reading", "阅读摘记"),
            "math": ("math/reflections", "数学随想"), "paper": ("papers", "论文")}
VERSIONS = ("预印本", "论文", "工作稿", "v1 · AI 初稿")
PDF_LIMIT = 25 * 1024 * 1024
LOCK = threading.RLock()


class Problem(Exception):
    pass


def atomic(path: Path, data: bytes):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp-" + secrets.token_hex(8))
    try:
        tmp.write_bytes(data)
        tmp.replace(path)
    finally:
        tmp.unlink(missing_ok=True)


def timestamp():
    return datetime.now(timezone.utc).isoformat(timespec="microseconds")


def folder(key):
    if not isinstance(key, str) or not re.fullmatch(r"[0-9a-f]{16}", key):
        raise Problem("请选择一份已有的草稿。")
    return STORE / "稿件" / key


def persist(item):
    atomic(folder(item["id"]) / "draft.json", json.dumps(
        item, ensure_ascii=False, indent=2).encode("utf-8"))
    return public_fields(item)


def public_fields(item):
    return {k: v for k, v in item.items() if k != "_pdf"}


def load(key):
    path = folder(key) / "draft.json"
    if not path.is_file():
        raise Problem("这份稿件不存在。请刷新列表。")
    return json.loads(path.read_text(encoding="utf-8"))


def listing():
    items = []
    for file in (STORE / "稿件").glob("*/draft.json"):
        item = load(file.parent.name)
        items.append({k: item[k] for k in ("id", "title", "kind", "updated", "published", "url")})
    return sorted(items, key=lambda row: row["updated"], reverse=True)


def checked(data):
    item = load(data.get("id"))
    if item["updated"] != data.get("updated"):
        raise Problem("另一窗口已修改这篇稿件。请先复制本页正文，再重新打开最新草稿。")
    return item


def save(data):
    old = checked(data) if data.get("id") else {}
    if old.get("published"):
        raise Problem("已发表的记录为只读。")
    item = {"id": old.get("id") or secrets.token_hex(8), "updated": timestamp(),
            "published": False, "url": "", "comments": data.get("comments") is True}
    for name, limit in (("title", 180), ("body", 300000), ("tags", 200), ("link", 2000),
                        ("kind", 12), ("version", 32), ("date", 10), ("pdfName", 260)):
        val = data.get(name, "")
        if not isinstance(val, str) or len(val) > limit or "\0" in val:
            raise Problem("内容超出长度限制或含有不可保存的字符。")
        item[name] = val if name == "body" else val.strip()
    if item["kind"] not in SECTIONS or item["version"] not in VERSIONS:
        raise Problem("请核对栏目和版本。")
    if item["kind"] != "paper" and (item["pdfName"] or item["link"]):
        raise Problem("请切换至论文栏目再上传附件。")
    if "pdfBase64" in data:
        try:
            content = base64.b64decode(data["pdfBase64"], validate=True)
        except (ValueError, TypeError, binascii.Error) as exc:
            raise Problem("PDF 读取失败。") from exc
        if (not item["pdfName"].lower().endswith(".pdf") or not content.startswith(b"%PDF-")
                or len(content) > PDF_LIMIT or b"%%EOF" not in content[-4096:]):
            raise Problem("请上传不超过 25 MiB 的完整 PDF。")
        item["_pdf"] = secrets.token_hex(10) + ".pdf"
        atomic(folder(item["id"]) / item["_pdf"], content)
    elif item["pdfName"]:
        if not old.get("_pdf") or item["pdfName"] != old["pdfName"]:
            raise Problem("请重新选择论文 PDF。")
        item["_pdf"] = old["_pdf"]
    response = persist(item)
    if old.get("_pdf") and old["_pdf"] != item.get("_pdf"):
        (folder(item["id"]) / old["_pdf"]).unlink(missing_ok=True)
    return response


def validate(item):
    if re.search(r"[\r\n]", item["title"]):
        raise Problem("请把标题写在同一行。")
    if not item["title"] or (item["kind"] != "paper" and not item["body"].strip()):
        raise Problem("请填写标题和正文。")
    try:
        if date.fromisoformat(item["date"]).isoformat() != item["date"]:
            raise ValueError()
    except ValueError as exc:
        raise Problem("请检查发表日期。") from exc
    if item["kind"] == "paper" and not (item["link"] or item.get("_pdf")):
        raise Problem("请添加论文链接或 PDF。")
    if item["link"]:
        parts = urlsplit(item["link"])
        if (parts.scheme != "https" or not parts.hostname or parts.username is not None
                or re.search(r'[\s\\<>"\x00-\x1f]', item["link"])):
            raise Problem("请使用不带登录信息的公开 HTTPS 链接。")


def render(item):
    """Generate only this draft's Markdown and optional PDF. Never use client filenames."""
    validate(item)
    directory, label = SECTIONS[item["kind"]]
    slug = "post-" + item["date"].replace("-", "") + "-" + item["id"]
    path = f"{directory}/{slug}"
    tags = [s.strip() for s in re.split(r"[,，、;；]", item["tags"]) if s.strip()]
    meta = dict(title=item["title"], date=item["date"], tags=tags or [label],
                description=item["title"], comments=item["comments"], comment_id=slug)
    links = []
    output = {}
    if item["kind"] == "paper":
        meta["version"] = label = item["version"]
        if item["link"]:
            meta["source_url"] = item["link"]
            links.append(f'<a href="{escape(item["link"])}">原文 ↗</a>')
        if item.get("_pdf"):
            pdf = f"papers/files/{slug}.pdf"
            meta["pdf_path"] = pdf
            output["docs/" + pdf] = (folder(item["id"]) / item["_pdf"]).read_bytes()
            links.append(f'[论文 PDF](files/{slug}.pdf)')
    front = yaml.safe_dump(meta, allow_unicode=True, sort_keys=False, width=1000)
    title = escape(item["title"])
    text = (f'---\n{front}---\n\n<h1>{title}</h1>\n\n'
            f'<p class="hm-meta"><time datetime="{item["date"]}">{item["date"]}</time>'
            f'<span>{escape(label)}</span></p>\n\n')
    if links:
        text += "　".join(links) + "\n\n"
    text += item["body"].strip("\r\n") + "\n"
    output["docs/" + path + ".md"] = text.encode("utf-8")
    return output, path + "/"


def preview(item):
    body = markdown.markdown(item["body"], extensions=["tables", "fenced_code", "pymdownx.arithmatex"],
                             extension_configs={"pymdownx.arithmatex": {"generic": True}})
    labels = [item["date"], item["version"] if item["kind"] == "paper" else SECTIONS[item["kind"]][1]]
    if item["pdfName"]:
        labels.append("附 PDF")
    if item["link"]:
        labels.append("原文链接")
    return ("<h1>" + escape(item["title"]) + "</h1><small>" + escape("　·　".join(labels))
            + "</small>" + body)


def run(repo, args, env=None, timeout=60):
    try:
        result = subprocess.run(args, cwd=repo, env=env, capture_output=True,
                                encoding="utf-8", errors="replace", stdin=subprocess.DEVNULL,
                                timeout=timeout, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    except subprocess.TimeoutExpired as exc:
        raise Problem("连接超时，草稿已保留。请核对 GitHub 上最近的提交后重试。") from exc
    if result.returncode:
        if "push" in args:
            if "rejected" in result.stderr:
                raise Problem("远程网站有新改动，已停止推送。请同步桌面仓库后重试。")
            if "publickey" in result.stderr:
                raise Problem("GitHub 密钥未解锁。点击发布后请在 Git 弹窗输入密钥口令。")
            raise Problem("推送未确认，请检查网络和 GitHub 上最近的提交。草稿仍在本机。")
        if "mkdocs" in args:
            warnings = [ln for ln in result.stderr.splitlines() if "WARNING" in ln or "ERROR" in ln]
            raise Problem("网站检查未通过，请检查文章中的链接、公式或排版。" + " ".join(warnings)[:400])
        raise Problem("本机仓库检查失败。请检查 Git、main 分支及仓库路径。")
    return result.stdout.strip()


def git(repo, *args, **kw):
    return run(repo, ["git", *args], **kw)


def push(repo):
    env = os.environ.copy()
    if REMOTE.startswith("git@github.com:"):
        # Git for Windows ships an OpenSSH-compatible prompt. No password in the site or HTTP API.
        helper = Path(git(repo, "--exec-path")) / "git-gui--askpass"
        if not helper.is_file():
            raise Problem("请安装带 Git GUI 的 Git for Windows，以便弹窗解锁密钥。")
        env.update(SSH_ASKPASS=helper.as_posix(), SSH_ASKPASS_REQUIRE="force", DISPLAY=":0",
                   GIT_SSH_COMMAND="ssh -p 443 -o HostName=ssh.github.com -o HostKeyAlias=github.com "
                                   "-o StrictHostKeyChecking=yes -o ConnectTimeout=15 -o ConnectionAttempts=2 "
                                   "-o NumberOfPasswordPrompts=1")
        env["PATH"] = str(helper.parents[2] / "bin") + os.pathsep + env["PATH"]
    git(repo, "push", "origin", "HEAD:refs/heads/main", env=env, timeout=180)


def publish(item):
    if item["published"]:
        return {"url": item["url"], "message": "该稿件已经发布。", "updated": item["updated"]}
    output, path = render(item)
    if (git(ROOT, "branch", "--show-current") != "main"
            or git(ROOT, "remote", "get-url", "origin") != REMOTE
            or git(ROOT, "status", "--porcelain")
            or git(ROOT, "rev-parse", "HEAD") != git(ROOT, "rev-parse", "origin/main")):
        raise Problem("桌面网站有未同步的改动。已保留草稿，不会把其他文件一起提交。")
    original = git(ROOT, "rev-parse", "HEAD")
    # Build and push from an isolated checkout. No staging in the author's working tree.
    with tempfile.TemporaryDirectory(prefix="build-", dir=STORE) as tmp:
        repo = Path(tmp) / "source"
        git(ROOT, "clone", "--quiet", "--no-hardlinks", "--single-branch", "-b", "main", str(ROOT), str(repo))
        if git(repo, "rev-parse", "HEAD") != original:
            raise Problem("网站刚刚发生变化，请稍后重试。")
        git(repo, "remote", "set-url", "origin", REMOTE)
        for rel, content in output.items():
            dest = repo / rel
            if dest.exists():
                raise Problem("该网址已经存在。请核对最近的发布记录。")
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(content)
        run(repo, [sys.executable, "-X", "utf8", "-m", "mkdocs", "build", "--strict", "-d", str(Path(tmp) / "site")])
        if not (Path(tmp) / "site" / path / "index.html").is_file():
            raise Problem("没有生成文章页面，已停止发布。")
        git(repo, "add", "--", *output)
        git(repo, "-c", "user.name=Hilbertear", "-c", "user.email=Hilbertear@users.noreply.github.com",
            "commit", "-m", "Publish " + SECTIONS[item["kind"]][1] + " · " + item["title"])
        push(repo)
        item.update(published=True, url=PUBLIC + path, updated=timestamp())
        persist(item)
        msg = "已推送到 GitHub，网站正在更新，通常需要几分钟。"
        try:
            if git(ROOT, "status", "--porcelain") or git(ROOT, "rev-parse", "HEAD") != original:
                raise Problem("工作区有变化")
            git(ROOT, "fetch", "--no-tags", str(repo), "refs/heads/main:refs/remotes/origin/main")
            git(ROOT, "merge", "--ff-only", "origin/main")
        except Problem:
            msg += " 桌面仓库未自动同步，请保留本地改动并同步 main。"
        return {"url": item["url"], "message": msg, "updated": item["updated"]}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass  # Avoid logging private URLs or manuscript data.

    def reply(self, data, status=200, html=False):
        raw = (data if html else json.dumps(data, ensure_ascii=False)).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", ("text/html" if html else "application/json") + "; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; "
                         "script-src 'unsafe-inline'; frame-src 'self' about:; connect-src 'self'; "
                         "object-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'")
        self.end_headers()
        self.wfile.write(raw)

    def dispatch(self):
        addr = "127.0.0.1:" + str(self.server.server_port)
        if self.headers.get("Host") != addr:
            return self.reply({"error": "仅限本机。"}, 403)
        u = urlsplit(self.path)
        if self.command == "GET" and u.path == "/" + self.server.page_key:
            page = (ROOT / "tools/studio.html").read_text(encoding="utf-8-sig")
            return self.reply(page.replace("__SESSION_KEY__", self.server.key), html=True)
        if not secrets.compare_digest(self.headers.get("X-Studio-Key", ""), self.server.key):
            return self.reply({"error": "请从桌面重新打开写作室。"}, 403)
        self.server.touched = time.monotonic()
        if self.command == "GET":
            if u.path == "/api/ping":
                return self.reply({"ok": True})
            if u.path == "/api/drafts":
                return self.reply({"items": listing()})
            if u.path == "/api/draft":
                return self.reply(public_fields(load(parse_qs(u.query).get("id", [""])[0])))
        elif self.command == "POST":
            if (self.headers.get("Origin") != "http://" + addr
                    or self.headers.get_content_type() != "application/json"):
                return self.reply({"error": "请从本机写作室操作。"}, 403)
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= 38 * 1024 * 1024:
                raise Problem("文件过大或请求为空。")
            data = json.loads(self.rfile.read(size))
            if not isinstance(data, dict):
                raise Problem("请求格式错误。")
            with LOCK:
                if u.path == "/api/save":
                    return self.reply(save(data))
                if u.path == "/api/preview":
                    return self.reply({"html": preview(checked(data))})
                if u.path == "/api/publish":
                    return self.reply(publish(checked(data)))
        return self.reply({"error": "未找到该操作。"}, 404)

    def do_GET(self):
        try:
            self.dispatch()
        except Problem as exc:
            self.reply({"error": str(exc)}, 400)
        except (ValueError, TypeError):
            self.reply({"error": "请检查日期、链接或稿件格式。"}, 400)
        except OSError:
            self.reply({"error": "读写失败，请检查草稿目录空间、文件权限和 Git 安装。"}, 500)
        except Exception:
            self.reply({"error": "操作未完成，请先备份正文，并检查本机环境或 GitHub 提交记录。"}, 500)

    do_POST = do_GET


def create_server(port=0):
    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    server.touched = time.monotonic()
    server.page_key = secrets.token_urlsafe(32)
    server.key = secrets.token_urlsafe(32)
    return server


def start():
    STORE.mkdir(parents=True, exist_ok=True)
    port = 18746
    session = STORE / ".session"
    try:
        server = create_server(port)
    except OSError:
        if not session.is_file():
            raise
        # Reopen the running instance, without starting competing writers.
        import http.client
        token = session.read_text("ascii")
        connection = http.client.HTTPConnection("127.0.0.1", port, timeout=3)
        connection.request("GET", "/" + token)
        if connection.getresponse().status != 200:
            raise
        connection.close()
        webbrowser.open_new_tab(f"http://127.0.0.1:{port}/{token}")
        return
    with server:
        atomic(session, server.page_key.encode("ascii"))
        webbrowser.open_new_tab(f"http://127.0.0.1:{port}/{server.page_key}")
        server.timeout = 15
        while time.monotonic() - server.touched < 3600:
            server.handle_request()


if __name__ == "__main__":
    try:
        start()
    except Exception as e:
        from tkinter import messagebox
        messagebox.showerror("Hilbertmath 写作室", "请检查 F 盘和本机端口 18746。\n" + str(e))
