#!/bin/sh
set -eu
case "${1:-}:$#" in codex:1|claude-code:1|claude-code:2) ;; *) echo "사용법: /bin/sh install-macos.sh codex | claude-code [프로젝트 경로]" >&2; exit 2 ;; esac
[ "$(uname -s)" = Darwin ] || { echo "macOS에서 실행하세요." >&2; exit 1; }
umask 077
root=$(CDPATH= cd "$(dirname "$0")/.." && pwd -P)
base="$HOME/Library/Application Support/Changeus"
version=v22.23.5
case "$(uname -m)" in
    arm64) arch=arm64; checksum=e7131995759b61a0170b646010d2ad35a5d37b4cb0d471f3e8317eac6f742f3d ;;
    x86_64) arch=x64; checksum=c53383238206b9ae4db23c5d8a63645e2e753bec8ab51a49cc81939aa64e9422 ;;
    *) echo "지원하지 않는 Mac 아키텍처입니다." >&2; exit 1 ;;
esac
package=node-$version-darwin-$arch
runtime="$base/runtimes/$package"
mkdir -p "$base/runtimes"
if [ ! -x "$runtime/bin/node" ]; then
    stage=$(mktemp -d "$base/runtimes/.download.XXXXXX")
    trap 'rm -rf "$stage"' EXIT
    /usr/bin/curl -fLSs --retry 2 "https://nodejs.org/dist/$version/$package.tar.gz" -o "$stage/node.tar.gz"
    actual=$(/usr/bin/shasum -a 256 < "$stage/node.tar.gz")
    [ "${actual%% *}" = "$checksum" ] || { echo "Node 다운로드 무결성 확인 실패" >&2; exit 1; }
    /usr/bin/tar -xzf "$stage/node.tar.gz" -C "$stage"
    "$stage/$package/bin/node" -e 'process.exit(process.version === process.argv[1] ? 0 : 1)' "$version"
    # Rename within the same filesystem; another installer may have finished first.
    "$stage/$package/bin/node" -e '
      const fs = require("node:fs");
      try { fs.renameSync(process.argv[1], process.argv[2]); }
      catch (error) { if (!["ENOTEMPTY", "EEXIST"].includes(error.code)) throw error; }
    ' "$stage/$package" "$runtime"
fi
# Keep installed hooks independent of the downloaded checkout.
dest="$base/skills"
mkdir -p "$dest"
if [ "$root" != "$(cd "$dest" && pwd -P)" ]; then
    if [ "$1" = codex ]; then
        folders=".agents plugins scripts"
    else
        folders="scripts claude-code claude-desktop"
        mkdir -p "$dest/plugins/changeus-writing/hooks"
        cp "$root/plugins/changeus-writing/hooks/workflow.cjs" "$dest/plugins/changeus-writing/hooks/"
    fi
    for folder in $folders; do
        /usr/bin/rsync -a --checksum --exclude node_modules "$root/$folder" "$dest/"
    done
fi
CHANGEUS_MANAGED_INSTALL=1 "$runtime/bin/node" "$dest/scripts/install.mjs" "$@"
