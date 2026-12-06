#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF'
用法：scripts/publish-dist.sh [--skip-check] [--push]
默认运行 npm run check，并在 dist 仓及 coder-plugins 镜像仓创建本地提交。
  --skip-check  跳过检查和构建，使用当前版本已有的构建产物。
  --push        本地提交全部完成后，将两个目标仓的 main 推送到各自的 origin。
  -h, --help    显示此帮助。
DIST_REPO_DIR 默认为 ~/workspace/.publish/hermes-coder-dist。
EOF
}

fail() {
  printf '%s\n' "$*" >&2
  exit 1
}

skip_check=false
push=false
for arg in "$@"; do
  case "$arg" in
    --skip-check) skip_check=true ;;
    --push) push=true ;;
    -h|--help) usage; exit 0 ;;
    *) usage >&2; fail "未知参数：$arg" ;;
  esac
done

source_dir=$(realpath -- "$(dirname -- "${BASH_SOURCE[0]}")/..")
dist_dir=$(realpath -m -- "${DIST_REPO_DIR:-$HOME/workspace/.publish/hermes-coder-dist}")
mirror_repo=$(realpath -m -- "$HOME/workspace/.publish/coder-plugins")
mirror_dir="$mirror_repo/hermes-coder"

paths_overlap() {
  [[ "$1/" == "$2/"* || "$2/" == "$1/"* ]]
}

if paths_overlap "$source_dir" "$dist_dir" || paths_overlap "$source_dir" "$mirror_repo" ||
   paths_overlap "$dist_dir" "$mirror_repo"; then
  fail '源码、dist 仓和镜像仓的目录必须彼此独立。'
fi
[[ ! -L "$mirror_dir" ]] || fail "镜像目录不能是符号链接：$mirror_dir"

check_checkout() {
  local repo=$1 scope=$2 top branch changes
  top=$(git -C "$repo" rev-parse --show-toplevel)
  [[ "$top" == "$repo" ]] || fail "发布目标必须是独立的 Git 工作树根目录：$repo"
  branch=$(git -C "$repo" symbolic-ref --quiet --short HEAD) || fail "发布仓未检出分支：$repo"
  if "$push"; then
    [[ "$branch" == main ]] || fail "使用 --push 时，发布仓必须检出 main：$repo"
    git -C "$repo" remote get-url --push origin >/dev/null
  fi
  changes=$(git --no-optional-locks -C "$repo" status --porcelain --untracked-files=all --ignored=matching -- "$scope")
  [[ -z "$changes" ]] || fail "发布目录含本地改动或忽略文件：$repo/$scope"
  git -C "$repo" diff --cached --quiet || fail "发布仓含已暂存的改动：$repo"
}

check_checkout "$mirror_repo" hermes-coder
if [[ -e "$dist_dir" ]]; then
  check_checkout "$dist_dir" .
fi

if ! "$skip_check"; then
  npm --prefix "$source_dir" run check
fi

for file in plugin.yaml lib/build-info.json lib/host.mjs lib/tool-definitions.json desktop/plugin.js; do
  [[ -s "$source_dir/$file" ]] || fail "缺少发布文件：$file。请运行 npm run check 生成构建产物。"
done
version=$(node -p 'require(process.argv[1]).version' "$source_dir/package.json")
build_version=$(node -p 'require(process.argv[1]).version' "$source_dir/lib/build-info.json")
[[ "$version" == "$build_version" ]] || fail '构建产物与 package.json 版本不一致，请重新运行 npm run check。'

if [[ ! -e "$dist_dir" ]]; then
  mkdir -p -- "$(dirname -- "$dist_dir")"
  gh repo clone hikidd/hermes-coder-dist "$dist_dir"
  check_checkout "$dist_dir" .
fi

sync_tree() {
  # 发布目录由源码快照生成，保留目标仓的 Git 元数据。
  rsync -a --delete --delete-excluded --filter='P .git' \
    --exclude='.git' --exclude='.team-ai.json' --exclude='node_modules' \
    --exclude='.venv' --exclude='__pycache__' --exclude='artifacts' \
    --exclude='.test-runtime' --exclude='.playwright-cli' --exclude='*.sock' \
    --exclude='.env' --exclude='.env.*' --exclude='.claude/settings.local.json' \
    -- "$1/" "$2/"
}

commit_snapshot() {
  local repo=$1 scope=$2
  # 源码的 .gitignore 忽略构建产物，发布仓需要跟踪它们。
  git -C "$repo" add --force --all -- "$scope"
  if git -C "$repo" diff --cached --quiet; then
    printf '发布内容已是最新：%s\n' "$repo"
  else
    git -C "$repo" commit -m "发布 hermes-coder $version"
  fi
}

sync_tree "$source_dir" "$dist_dir"
commit_snapshot "$dist_dir" .
sync_tree "$dist_dir" "$mirror_dir"
commit_snapshot "$mirror_repo" hermes-coder

if "$push"; then
  git -C "$dist_dir" push -u origin main
  git -C "$mirror_repo" push -u origin main
fi
