import asyncio
import aiosqlite
import json
import uuid
from datetime import datetime
from pathlib import Path

DB_PATH = Path(__file__).parent / "ntd_scout.db"
_WRITE_LOCK = asyncio.Lock()


async def init_db():
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("PRAGMA journal_mode=WAL")
        await db.execute("""
            CREATE TABLE IF NOT EXISTS runs (
                run_id TEXT PRIMARY KEY,
                created_at TEXT NOT NULL,
                stage INTEGER DEFAULT 1,
                status TEXT DEFAULT 'pending',
                tasks_json TEXT DEFAULT '{}',
                owner TEXT,
                project_name TEXT,
                target TEXT,
                drug TEXT,
                verdict TEXT,
                starred INTEGER DEFAULT 0,
                updated_at TEXT
            )
        """)
        for col, decl in [("owner", "TEXT"), ("project_name", "TEXT"),
                          ("target", "TEXT"), ("drug", "TEXT"),
                          ("verdict", "TEXT"),
                          ("starred", "INTEGER DEFAULT 0"), ("updated_at", "TEXT"),
                          ("compare_id", "TEXT")]:
            try:
                await db.execute(f"ALTER TABLE runs ADD COLUMN {col} {decl}")
            except Exception:
                pass
        await db.commit()


async def create_run(params: dict) -> dict:
    run_id = str(uuid.uuid4())
    created_at = datetime.utcnow().isoformat()
    tasks_json = json.dumps({
        "1": {"status": "pending", "result": None, "approved": False},
        "2": {"status": "pending", "result": None, "approved": False},
        "3": {"status": "pending", "result": None, "approved": False},
        "4": {"status": "pending", "result": None, "approved": False},
    })
    session = {
        "run_id": run_id,
        "created_at": created_at,
        "stage": 1,
        "status": "pending",
        "params": params,
        "tasks": json.loads(tasks_json),
    }
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("PRAGMA journal_mode=WAL")
        await db.execute(
            "INSERT INTO runs (run_id, created_at, stage, status, tasks_json, "
            "owner, project_name, target, drug, updated_at) "
            "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (run_id, created_at, 1, "pending", json.dumps(session),
             params.get("owner"), params.get("project_name"),
             params.get("target"), params.get("drug_input"), created_at),
        )
        await db.commit()
    return session


async def get_run(run_id: str) -> dict | None:
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("PRAGMA journal_mode=WAL")
        async with db.execute("SELECT tasks_json FROM runs WHERE run_id = ?", (run_id,)) as cur:
            row = await cur.fetchone()
    if row is None:
        return None
    return json.loads(row[0])


async def update_run(run_id: str, session: dict):
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("PRAGMA journal_mode=WAL")
        await db.execute(
            "UPDATE runs SET stage = ?, status = ?, tasks_json = ? WHERE run_id = ?",
            (session.get("stage", 1), session.get("status", "pending"), json.dumps(session), run_id),
        )
        await db.commit()


async def update_task(run_id: str, task_num: int, fields: dict):
    """Atomically update only a single task's fields using SQL json_set.
    No read-modify-write: the UPDATE is a single SQL statement, so no race condition."""
    key = str(task_num)
    async with _WRITE_LOCK:
        async with aiosqlite.connect(DB_PATH) as db:
            await db.execute("PRAGMA journal_mode=WAL")
            # Build chained json_set: json_set(json_set(tasks_json, path1, val1), path2, val2)
            expr = "tasks_json"
            params: list = []
            for field_name, field_value in fields.items():
                path = f'$.tasks."{key}".{field_name}'
                if field_value is None:
                    expr = f"json_set({expr}, ?, NULL)"
                    params.append(path)
                elif isinstance(field_value, (dict, list)):
                    expr = f"json_set({expr}, ?, json(?))"
                    params.extend([path, json.dumps(field_value)])
                else:
                    expr = f"json_set({expr}, ?, ?)"
                    params.extend([path, field_value])
            await db.execute(
                f"UPDATE runs SET tasks_json = {expr} WHERE run_id = ?",
                params + [run_id],
            )
            await db.commit()


_META_COLS = {"owner", "project_name", "target", "drug", "verdict", "starred", "compare_id"}


async def set_run_meta(run_id: str, **fields):
    fields = {k: v for k, v in fields.items() if k in _META_COLS}
    if not fields:
        return
    cols = ", ".join(f"{k} = ?" for k in fields)
    async with _WRITE_LOCK:
        async with aiosqlite.connect(DB_PATH) as db:
            await db.execute("PRAGMA journal_mode=WAL")
            await db.execute(
                f"UPDATE runs SET {cols}, updated_at = ? WHERE run_id = ?",
                [*fields.values(), datetime.utcnow().isoformat(), run_id],
            )
            await db.commit()


async def list_runs(owner: str) -> list[dict]:
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("PRAGMA journal_mode=WAL")
        db.row_factory = aiosqlite.Row
        async with db.execute(
            "SELECT run_id, created_at, updated_at, project_name, target, drug, "
            "verdict, status, starred FROM runs WHERE owner = ? "
            "ORDER BY starred DESC, "
            "COALESCE(updated_at, created_at) DESC LIMIT 100", (owner,)
        ) as cur:
            return [dict(r) for r in await cur.fetchall()]


async def run_ids_for_compare(compare_id: str) -> list[str]:
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("PRAGMA journal_mode=WAL")
        async with db.execute(
            "SELECT run_id FROM runs WHERE compare_id = ? ORDER BY created_at ASC",
            (compare_id,)
        ) as cur:
            return [r[0] for r in await cur.fetchall()]


async def delete_run(run_id: str, owner: str) -> bool:
    async with _WRITE_LOCK:
        async with aiosqlite.connect(DB_PATH) as db:
            await db.execute("PRAGMA journal_mode=WAL")
            cur = await db.execute(
                "DELETE FROM runs WHERE run_id = ? AND owner = ?", (run_id, owner)
            )
            await db.commit()
            return cur.rowcount > 0
