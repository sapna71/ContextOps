import httpx
from urllib.parse import quote
from .config import settings

SKIP_DIRS = ("node_modules/", "vendor/", "dist/", "build/", ".git/", "__pycache__/", ".next/", "venv/")
SKIP_NAMES = {"package-lock.json", "yarn.lock", "pnpm-lock.yaml", "poetry.lock", "go.sum"}
EXTENSIONS = {".md", ".mdx", ".txt", ".py", ".ts", ".tsx", ".js", ".jsx", ".go", ".java", ".rs", ".rb", ".kt", ".sql", ".yml", ".yaml", ".toml"}
MAX_FILES, MAX_FILE_BYTES = 150, 100_000

class GitHubError(Exception):
    """A problem worth showing to the user."""

def wanted(path: str) -> bool:
    name = path.rsplit("/", 1)[-1]
    ext = "." + name.rsplit(".", 1)[-1].lower() if "." in name else ""
    return ext in EXTENSIONS and name not in SKIP_NAMES and not any(d in f"/{path}" for d in ("/" + s for s in SKIP_DIRS))

def fetch_repo(full_name: str) -> list[tuple[str, str]]:
    """Return (path, text) for the readable files of a repository's default branch."""
    headers = {"Accept": "application/vnd.github+json", "User-Agent": "contextops"}
    if settings.github_token:
        headers["Authorization"] = f"Bearer {settings.github_token}"
    try:
        with httpx.Client(headers=headers, timeout=30) as client:
            info = client.get(f"https://api.github.com/repos/{full_name}")
            if info.status_code == 404:
                raise GitHubError("Repository not found. Private repositories need GITHUB_TOKEN on the server.")
            if info.status_code in (401, 403):
                raise GitHubError("GitHub refused the request or the rate limit is reached. Set GITHUB_TOKEN.")
            info.raise_for_status()
            branch = info.json()["default_branch"]
            tree = client.get(f"https://api.github.com/repos/{full_name}/git/trees/{quote(branch)}", params={"recursive": "1"})
            tree.raise_for_status()
            paths = [e["path"] for e in tree.json()["tree"]
                     if e["type"] == "blob" and e.get("size", 0) <= MAX_FILE_BYTES and wanted(e["path"])][:MAX_FILES]
            files: list[tuple[str, str]] = []
            for path in paths:  # raw.githubusercontent.com is not counted against the API rate limit
                raw = client.get(f"https://raw.githubusercontent.com/{full_name}/{quote(branch)}/{quote(path)}")
                if raw.status_code == 200 and raw.text.strip():
                    files.append((path, raw.text))
            if not files:
                raise GitHubError("No readable documentation or source files were found.")
            return files
    except httpx.HTTPError:
        raise GitHubError("Could not reach GitHub. Try again in a moment.")