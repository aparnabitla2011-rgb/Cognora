import json

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import get_db, seed_topics
from app.main import app, get_model_call
from app.models import Base
from app.schemas import CATEGORIES

GUEST = {"X-Guest-Id": "guest-alpha-001"}
OTHER_GUEST = {"X-Guest-Id": "guest-beta-002"}


def fake_model(system, user):
    if "Create one realistic engineering practice scenario" in system:
        criteria = [
            {"category": c, "text": f"{c} check {i} is met"}
            for c in CATEGORIES
            for i in (1, 2)
        ]

        return json.dumps({
            "scenario": "A food delivery app stores fifty thousand restaurants and users search them by ID every second.",
            "question": "Which structure would you choose, and why?",
            "criteria": criteria,
        })

    return "unused"


@pytest.fixture
def client():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    with Session() as db:
        seed_topics(db)

    def override_db():
        db = Session()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_model_call] = lambda: fake_model
    yield TestClient(app)
    app.dependency_overrides.clear()


def register(client, email="ana@example.com", password="correct horse"):
    response = client.post("/auth/register", json={"name": "Ana", "email": email, "password": password})
    assert response.status_code == 200
    return response.json()["token"]


def bearer(token):
    return {"Authorization": f"Bearer {token}"}


def test_register_then_me_returns_the_user(client):
    token = register(client)
    assert client.get("/auth/me", headers=bearer(token)).json()["email"] == "ana@example.com"


def test_wrong_password_is_rejected(client):
    register(client)
    response = client.post("/auth/login", json={"email": "ana@example.com", "password": "wrong password"})
    assert response.status_code == 400


def test_duplicate_email_is_rejected(client):
    register(client)
    response = client.post("/auth/register",
                           json={"name": "Ana", "email": "ana@example.com", "password": "another one"})
    assert response.status_code == 400


def test_short_password_is_rejected(client):
    response = client.post("/auth/register", json={"name": "Ana", "email": "new@example.com", "password": "short"})
    assert response.status_code == 400


def test_sessions_need_sign_in_or_guest_mode(client):
    assert client.post("/sessions", json={"topic_id": "dbms"}).status_code == 401


def test_logout_ends_the_login(client):
    token = register(client)
    client.post("/auth/logout", headers=bearer(token))
    assert client.get("/auth/me", headers=bearer(token)).status_code == 401


def test_guest_cannot_open_another_guests_session(client):
    response = client.post(
        "/sessions",
        json={"topic_id": "dbms"},
        headers=GUEST
    )
    assert response.status_code == 200

    sid = response.json()["session_id"]

    denied = client.get(
        f"/sessions/{sid}/results",
        headers=OTHER_GUEST
    )
    assert denied.status_code == 404

    allowed = client.get(
        f"/sessions/{sid}/results",
        headers=GUEST
    )
    assert allowed.status_code == 200

def test_history_shows_only_the_owners_sessions(client):
    token = register(client)
    client.post("/sessions", json={"topic_id": "dbms"}, headers=bearer(token))
    client.post("/sessions", json={"topic_id": "algorithms"}, headers=GUEST)
    mine = client.get("/history", headers=bearer(token)).json()["sessions"]
    guest = client.get("/history", headers=GUEST).json()["sessions"]
    assert len(mine) == 1 and mine[0]["topic_id"] == "dbms"
    assert len(guest) == 1 and guest[0]["topic_id"] == "algorithms"
