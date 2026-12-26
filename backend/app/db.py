"""Database connection and starter data."""
import os

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from .models import Base, Topic
from sqlalchemy import create_engine, text

DATABASE_URL = os.environ.get(
    "DATABASE_URL",
    "sqlite:///./concept_compass.db"
)

if DATABASE_URL.startswith("postgresql://"):
    DATABASE_URL = DATABASE_URL.replace(
        "postgresql://",
        "postgresql+psycopg2://",
        1
    )

_connect_args = (
    {"check_same_thread": False}
    if DATABASE_URL.startswith("sqlite")
    else {}
)

engine = create_engine(
    DATABASE_URL,
    connect_args=_connect_args,
    pool_pre_ping=True
)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

SUBTOPIC_CATALOGUE = {
    "data-structures": ["Arrays", "Linked Lists", "Stacks & Queues", "Trees", "Binary Search Trees", "Graphs", "Hash Tables"],
    "algorithms": ["Searching", "Sorting", "Recursion", "Divide and Conquer", "Greedy Algorithms", "Dynamic Programming", "Graph Algorithms"],
    "dbms": ["Relational Model", "SQL", "Normalization", "Transactions", "Indexing", "Concurrency Control"],
    "computer-networks": ["Network Models", "OSI & TCP/IP", "IP Addressing", "Routing", "Transport Layer", "DNS & HTTP"],
}

STARTER_TOPICS = [
    {"id": "data-structures", "name": "Data structures", "description": "Choosing a structure for a real system."},
    {"id": "algorithms", "name": "Algorithms", "description": "Selecting an efficient approach to a problem."},
    {"id": "dbms", "name": "DBMS", "description": "Designing reliable database operations."},
    {"id": "computer-networks", "name": "Computer networks", "description": "Diagnosing communication problems."},
]


def init_db() -> None:
    Base.metadata.create_all(engine)

    # Add the column to databases created before subtopic support.
    with engine.begin() as connection:
        columns = {
            row[1]
            for row in connection.exec_driver_sql(
                "PRAGMA table_info(learning_sessions)"
            ).fetchall()
        } if DATABASE_URL.startswith("sqlite") else {
            row[0]
            for row in connection.execute(
                text("""
                    SELECT column_name
                    FROM information_schema.columns
                    WHERE table_name = 'learning_sessions'
                """)
            ).fetchall()
        }

        if "subtopic" not in columns:
            connection.exec_driver_sql(
                "ALTER TABLE learning_sessions ADD COLUMN subtopic VARCHAR(120)"
            )

    with SessionLocal() as db:
        seed_topics(db)


def seed_topics(db: Session) -> None:
    for item in STARTER_TOPICS:
        if db.get(Topic, item["id"]) is None:
            db.add(Topic(**item))
    db.commit()


def get_db():
    """FastAPI dependency: one database session per request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()