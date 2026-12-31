"""Find known-affected endpoints/model names inside a public GitHub repo."""
import io
import re
import zipfile

import httpx

MAX_ZIP = 20 * 1024 * 1024
MAX_FILE = 500 * 1024
CODE = (".py", ".js", ".jsx", ".ts", ".tsx", ".go", ".rb", ".java", ".php")
SKIP = ("node_modules/", "vendor/", "dist/", "build/")


def repo_slug(url: str) -> str:
    m = re.fullmatch(r"https://github\.com/([\w.-]+)/([\w.-]+?)(?:\.git)?/?", url.strip())
    if not m or {m[1], m[2]} & {".", ".."}:
        raise ValueError("Use a public repo URL like https://github.com/owner/repo")
    return f"{m[1]}/{m[2]}"


async def download_repo(url: str, token: str | None = None) -> bytes:
    api = f"https://api.github.com/repos/{repo_slug(url)}/zipball"
    data = bytearray()
    headers = {"Authorization": f"Bearer {token}"} if token else {}
    async with httpx.AsyncClient(follow_redirects=True, timeout=30) as client:
        async with client.stream("GET", api, headers=headers) as r:
            if r.status_code != 200:
                raise ValueError(f"GitHub returned {r.status_code}. Is the repo public?")
            async for chunk in r.aiter_bytes():
                data += chunk
                if len(data) > MAX_ZIP:
                    raise ValueError("Repo is too large to scan (20 MB limit)")
    return bytes(data)


def find_terms(zip_bytes: bytes, terms: set[str]) -> dict[str, list[tuple[str, int]]]:
    # shortcut: plain text match, so SDK calls (stripe.Charge.create) are missed; add SDK-method mapping next
    # "/a/{id}/b" matches on "/a/"; very short terms like "/user" are too noisy to search
    # OpenAPI diffs store "root['paths']['/v1/x']..."; search for the path itself
    paths = {t: re.search(r"\['paths'\]\['([^']+)'\]", t) for t in terms}
    needles = {t: (m[1] if m else t).split("{")[0] for t, m in paths.items()}
    needles = {t: n for t, n in needles.items() if len(n) >= 8}
    hits: dict[str, list[tuple[str, int]]] = {}
    total = 0
    with zipfile.ZipFile(io.BytesIO(zip_bytes)) as z:
        for info in z.infolist():
            path = info.filename.split("/", 1)[-1]
            if not path.endswith(CODE) or any(s in path for s in SKIP) or info.file_size > MAX_FILE:
                continue
            total += info.file_size
            if total > 5 * MAX_ZIP:
                raise ValueError("Repo is too large to scan")
            for number, line in enumerate(z.read(info).decode("utf-8", "ignore").splitlines(), 1):
                for term, needle in needles.items():
                    if needle in line and len(hits.get(term, [])) < 20:
                        hits.setdefault(term, []).append((path, number))
    return hits
