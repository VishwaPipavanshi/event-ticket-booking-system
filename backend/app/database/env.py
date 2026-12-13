from pathlib import Path

from dotenv import load_dotenv


def load_project_env() -> None:
    """Load local .env files without overriding already-set environment vars."""
    backend_env = Path(__file__).resolve().parents[2] / ".env"
    repo_env = Path(__file__).resolve().parents[3] / ".env"
    for env_path in (backend_env, repo_env):
        if env_path.is_file():
            load_dotenv(env_path, override=False)
