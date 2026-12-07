"""只读校验 DSH 发行包、摘要、版本与新文件服务构建产物。"""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
import tarfile


def verify(archive: Path) -> dict:
    expected, filename = Path(str(archive) + ".sha256").read_text().strip().split()
    digest = hashlib.sha256(archive.read_bytes()).hexdigest()
    assert filename == archive.name and expected == digest, "发行包 SHA256 不一致"
    with tarfile.open(archive, "r:gz") as source:
        entries = {}
        for member in source.getmembers():
            path = PurePosixPath(member.name)
            assert not path.is_absolute() and ".." not in path.parts and path.parts[0] == "package", "非法归档路径"
            assert member.isfile() or member.isdir(), "归档含链接或特殊文件"
            assert member.name not in entries, "重复归档成员"
            entries[member.name] = member
        def read(name: str) -> bytes:
            return source.extractfile(entries["package/" + name]).read()
        manifest = json.loads(read("package.json"))
        assert manifest["name"] == "dsh-coder"
        assert manifest["version"] == json.loads((Path(__file__).resolve().parents[1] / "package.json").read_text())["version"], "发行包版本与源码清单不一致"
        assert archive.name == f"dsh-coder-{manifest['version']}.tgz", "包版本与归档文件名不一致"
        assert manifest["main"] == "./lib/index.js"
        assert manifest["dsh"]["bundle"]["patch"] == "./cordis.patch.yml"
        host = read("lib/index.js")
        browser = read("lib/client.browser.js")
        read("cordis.patch.yml")
        read("docs/VALIDATION.md")
        assert b"https://dump.kidd.one" in host and b"https://img.kidd.one" not in host, "核心仍包含旧文件服务地址"
        assert all(name.encode() in host for name in ["coder_upload_file", "coder_download_file", "attachmentSocketCommand", "parseAttachmentSocket"])
        assert all(font.encode() in browser for font in ["ui-monospace", "SFMono-Regular", "Menlo", "Monaco", "Consolas", "PingFang SC"])
        assert b"Liberation Mono" not in browser, "客户端仍指定 Linux 专用字体"
        assert not any("node_modules" in PurePosixPath(name).parts or ".test-runtime" in PurePosixPath(name).parts for name in entries)
        return {"passed": True, "version": manifest["version"], "files": sum(m.isfile() for m in entries.values()),
                "sha256": digest, "hostSha256": hashlib.sha256(host).hexdigest(),
                "fileService": "https://dump.kidd.one", "macFontFallback": True}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("archive", type=Path)
    options = parser.parse_args()
    print(json.dumps(verify(options.archive.resolve()), ensure_ascii=False))
