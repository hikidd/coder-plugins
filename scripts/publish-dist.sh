#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF'
用法：scripts/publish-dist.sh [--skip-check] [--push]
默认运行 npm run check，并在 coder-plugins 仓根生成本地发布提交。
  --skip-check  跳过检查和构建，使用当前版本已有的构建产物。
  --push        将 coder-plugins 的 main 推送到 origin。
  -h, --help    显示此帮助。
DIST_REPO_DIR 默认为 ~/workspace/.publish/coder-plugins。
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
dist_dir=$(realpath -m -- "${DIST_REPO_DIR:-$HOME/workspace/.publish/coder-plugins}")
if [[ "$source_dir/" == "$dist_dir/"* || "$dist_dir/" == "$source_dir/"* ]]; then
  fail '源码和发布仓的目录必须彼此独立。'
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
  gh repo clone hikidd/coder-plugins "$dist_dir"
fi

top=$(git -C "$dist_dir" rev-parse --show-toplevel)
[[ "$top" == "$dist_dir" && -d "$dist_dir/dsh-coder" && -d "$dist_dir/.github" ]] ||
  fail "发布目标必须是带有 dsh-coder/ 和 .github/ 的仓库根目录：$dist_dir"
branch=$(git -C "$dist_dir" symbolic-ref --quiet --short HEAD) || fail "发布仓未检出分支：$dist_dir"
if "$push"; then
  [[ "$branch" == main ]] || fail "使用 --push 时，发布仓必须检出 main：$dist_dir"
  git -C "$dist_dir" remote get-url --push origin >/dev/null
fi

release_paths=(. ':(top,exclude)dsh-coder' ':(top,exclude).github')
changes=$(git --no-optional-locks -C "$dist_dir" status --porcelain --untracked-files=all --ignored=matching -- "${release_paths[@]}")
[[ -z "$changes" ]] || fail "发布仓根含本地改动或忽略文件：$dist_dir"
git -C "$dist_dir" diff --cached --quiet || fail "发布仓含已暂存的改动：$dist_dir"

# 保留发布仓的忽略规则，补齐源码仓的规则。
[[ -f "$dist_dir/.gitignore" && ! -L "$dist_dir/.gitignore" ]] || fail "发布仓缺少普通 .gitignore 文件：$dist_dir"
merged_ignore=$(awk '!seen[$0]++' "$dist_dir/.gitignore" "$source_dir/.gitignore")

rsync -a --delete \
  --exclude='.git' --exclude='/dsh-coder/' --exclude='/.github/' --exclude='/.gitignore' \
  --exclude='.team-ai.json' --exclude='node_modules' --exclude='.venv' \
  --exclude='__pycache__' --exclude='artifacts' --exclude='.test-runtime' \
  --exclude='.playwright-cli' --exclude='*.sock' --exclude='.env' --exclude='.env.*' \
  --exclude='.claude/settings.local.json' --exclude='credentials.json' \
  --exclude='plugin-data' --exclude='upload-key' \
  -- "$source_dir/" "$dist_dir/"
printf '%s\n' "$merged_ignore" > "$dist_dir/.gitignore"

# 构建产物受源码的忽略规则约束，发布提交需要跟踪。
git -C "$dist_dir" add --force --all -- "${release_paths[@]}"
if git -C "$dist_dir" diff --cached --quiet; then
  printf '发布内容已是最新：%s\n' "$dist_dir"
else
  git -C "$dist_dir" commit -m "发布 hermes-coder $version"
fi

if "$push"; then
  git -C "$dist_dir" push -u origin main
fi
