"""FastAPI routes for Cognora. Business logic lives in services.py and checks.py."""
import os
import uuid
from contextlib import asynccontextmanager
from dataclasses import asdict

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session as DBSession

from . import auth, checks, services
from .db import SUBTOPIC_CATALOGUE, get_db, init_db
from .evaluator import (
    ModelCall,
    ModelRateLimited,
    ModelUnavailable,
    groq_model,
)
from .evidence import EvaluationError
from .lessons import LessonError
from .models import LearningSession, MixedPracticePlan, Topic
from .scenario_generator import ScenarioError

load_dotenv()

AI_ERROR = "The AI couldn't produce a valid result. Please try again."


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(title="Cognora API", lifespan=lifespan)
# Accept both common local frontend hostnames. Browsers treat localhost and
# 127.0.0.1 as different origins, even when they point to the same machine.
_default_origins = ["http://localhost:3000", "http://127.0.0.1:3000"]
_configured_origins = [
    origin.strip().rstrip("/")
    for origin in os.environ.get("FRONTEND_ORIGIN", "").split(",")
    if origin.strip()
]
_allowed_origins = list(dict.fromkeys(_default_origins + _configured_origins))

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins,
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_model_call() -> ModelCall:
    api_key = os.environ.get("GROQ_API_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="GROQ_API_KEY is not set")
    return groq_model(api_key)



def run(action):
    """Turns service errors into appropriate HTTP responses."""

    try:
        return action()

    except services.NotFound as exc:
        raise HTTPException(
            status_code=404,
            detail=str(exc),
        ) from exc

    except ModelRateLimited as exc:
        retry_seconds = exc.retry_after_seconds

        if retry_seconds is not None:
            wait_seconds = max(1, int(retry_seconds + 0.999))

            raise HTTPException(
                status_code=429,
                detail=(
                    "The AI service is temporarily rate-limited. "
                    f"Please try again in {wait_seconds} seconds."
                ),
                headers={"Retry-After": str(wait_seconds)},
            ) from exc

        raise HTTPException(
            status_code=429,
            detail=(
                "The AI usage limit has been reached. "
                "Please try again later."
            ),
        ) from exc

    except (
        ScenarioError,
        EvaluationError,
        ModelUnavailable,
        LessonError,
    ) as exc:
        raise HTTPException(
            status_code=502,
            detail=AI_ERROR,
        ) from exc

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc),
        ) from exc



def verified_session(
    session_id: str,
    owner: str = Depends(auth.current_owner),
    db: DBSession = Depends(get_db),
) -> LearningSession:
    """Only the owner of a session can use it. Anyone else gets a 404."""
    session = db.get(LearningSession, session_id)
    if session is None or session.owner != owner:
        raise HTTPException(status_code=404, detail="session not found")
    return session


def bearer_token(authorization: str | None) -> str | None:
    if authorization and authorization.startswith("Bearer "):
        return authorization.removeprefix("Bearer ").strip()
    return None


class StartIn(BaseModel):
    topic_id: str
    subtopic: str | None = None


class MixedPracticeStartIn(BaseModel):
    topic_id: str
    subtopics: list[str]


class RegisterIn(BaseModel):
    name: str
    email: str
    password: str


class LoginIn(BaseModel):
    email: str
    password: str


class ChallengeIn(BaseModel):
    scenario_id: str
    answer: str


class AssessmentIn(BaseModel):
    answers: dict[str, str]


class RetestIn(BaseModel):
    scenario_id: str
    answer: str


class TransferIn(BaseModel):
    scenario_id: str
    answer: str


def _public_user(user) -> dict:
    return {"id": user.id, "name": user.name, "email": user.email}


@app.post("/auth/register")
def register(body: RegisterIn, db: DBSession = Depends(get_db)):
    user, token = run(lambda: auth.register(db, body.email, body.name, body.password))
    return {"token": token, "user": _public_user(user)}


@app.post("/auth/login")
def login(body: LoginIn, db: DBSession = Depends(get_db)):
    user, token = run(lambda: auth.login(db, body.email, body.password))
    return {"token": token, "user": _public_user(user)}


@app.post("/auth/logout")
def logout(authorization: str | None = Header(default=None), db: DBSession = Depends(get_db)):
    token = bearer_token(authorization)
    if token:
        auth.logout(db, token)
    return {"ok": True}


@app.get("/auth/me")
def me(authorization: str | None = Header(default=None), db: DBSession = Depends(get_db)):
    token = bearer_token(authorization)
    user = auth.user_for_token(db, token) if token else None
    if user is None:
        raise HTTPException(status_code=401, detail="Not signed in.")
    return _public_user(user)


@app.get("/topics")
def topics(db: DBSession = Depends(get_db)):
    return [{"id": t.id, "name": t.name, "description": t.description} for t in services.list_topics(db)]


@app.get("/topics/{topic_id}/subtopics")
def topic_subtopics(topic_id: str, db: DBSession = Depends(get_db)):
    if db.get(Topic, topic_id) is None:
        raise HTTPException(status_code=404, detail="topic not found")
    return {"topic_id": topic_id, "subtopics": SUBTOPIC_CATALOGUE.get(topic_id, [])}


@app.post("/mixed-practice/start")
def start_mixed_practice(body: MixedPracticeStartIn, owner: str = Depends(auth.current_owner),
                         db: DBSession = Depends(get_db)):
    topic = db.get(Topic, body.topic_id)
    if topic is None:
        raise HTTPException(status_code=404, detail="topic not found")
    allowed = SUBTOPIC_CATALOGUE.get(topic.id, [])
    selected = list(dict.fromkeys(body.subtopics))
    if len(selected) < 2:
        raise HTTPException(status_code=400, detail="Select at least two subtopics for mixed practice.")
    if len(selected) > len(allowed) or any(item not in allowed for item in selected):
        raise HTTPException(status_code=400, detail="One or more selected subtopics are invalid.")
    session = LearningSession(id=str(uuid.uuid4()), topic_id=topic.id, owner=owner)
    db.add(session)
    db.flush()
    db.add(MixedPracticePlan(session_id=session.id, subtopics=selected))
    db.commit()
    return {"session_id": session.id, "topic_id": topic.id, "topic_name": topic.name,
            "subtopics": selected, "scenario_count": 3}



@app.post("/sessions")
def start(
    body: StartIn,
    owner: str = Depends(auth.current_owner),
    db: DBSession = Depends(get_db),
    call_model: ModelCall = Depends(get_model_call),
):
    topic = db.get(Topic, body.topic_id)

    if topic is None:
        raise HTTPException(status_code=404, detail="topic not found")

    if body.subtopic is not None:
        allowed = SUBTOPIC_CATALOGUE.get(topic.id, [])

        if body.subtopic not in allowed:
            raise HTTPException(
                status_code=400,
                detail="Invalid subtopic for this subject.",
            )

    session, scenario = run(
        lambda: services.start_session(
            db,
            body.topic_id,
            call_model,
            subtopic_name=body.subtopic,
        )
    )

    session.owner = owner
    db.commit()

    return {
        "session_id": session.id,
        "scenario_id": scenario.id,
        "scenario": scenario.text,
        "question": scenario.question,
        "subtopic": session.subtopic,
    }



@app.get("/history")
def history(owner: str = Depends(auth.current_owner), db: DBSession = Depends(get_db)):
    """Saved sessions for the caller only. Signed-in learners and guests each see their own."""
    rows = db.execute(
        select(LearningSession, Topic)
        .join(Topic, LearningSession.topic_id == Topic.id)
        .where(LearningSession.owner == owner)
        .order_by(LearningSession.started_at.desc())
    ).all()
    items = []
    for session, topic in rows:
        summary = services.session_results(db, session.id)
        assessment = summary["assessment"]
        retests = summary["retests"]
        items.append({
            "session_id": session.id,
            "topic_id": topic.id,
            "topic_name": topic.name,
            "started_at": session.started_at.isoformat() if session.started_at else None,
            "status": "completed" if assessment else "in_progress",
            "score": round(assessment["total"], 1) if assessment else None,
            "weakest": assessment["weakest"] if assessment else None,
            "retest_count": len(retests),
            "latest_improvement": retests[-1]["improvement"] if retests else None,
        })
    completed = [item for item in items if item["score"] is not None]
    return {
        "sessions": items,
        "stats": {
            "total_sessions": len(items),
            "completed_sessions": len(completed),
            "average_score": round(sum(x["score"] for x in completed) / len(completed), 1) if completed else None,
            "retests_completed": sum(item["retest_count"] for item in items),
        },
    }


@app.post("/sessions/{session_id}/challenge")
def challenge(session_id: str, body: ChallengeIn, _owned: LearningSession = Depends(verified_session),
              db: DBSession = Depends(get_db), call_model: ModelCall = Depends(get_model_call)):
    baseline = run(lambda: checks.record_baseline(db, session_id, body.scenario_id, body.answer, call_model))
    return {"saved": True, "baseline": baseline}


@app.post("/sessions/{session_id}/assessment")
def assessment(
    session_id: str,
    _owned: LearningSession = Depends(verified_session),
    db: DBSession = Depends(get_db),
    call_model: ModelCall = Depends(get_model_call),
):
    rows = run(
        lambda: services.create_assessment(
            db,
            session_id,
            call_model,
        )
    )

    return {
        "scenarios": [
            {
                "id": r.id,
                "scenario": r.text,
                "question": r.question,
                "subtopic": r.rubric.get("_subtopic"),
"subtopics": r.rubric.get("_subtopics", []),
            }
            for r in rows
        ]
    }



@app.post("/sessions/{session_id}/assessment/submit")
def submit_assessment(
    session_id: str,
    body: AssessmentIn,
    _owned: LearningSession = Depends(verified_session),
    db: DBSession = Depends(get_db),
    call_model: ModelCall = Depends(get_model_call),
):
    result, feedback, evidence, subtopic_scores, criterion_breakdown = run(
        lambda: services.submit_assessment(
            db,
            session_id,
            body.answers,
            call_model,
        )
    )

    return {
        **asdict(result),
        "provisional": result.provisional,
        "feedback": feedback,
        "evidence": evidence,
        "subtopic_scores": subtopic_scores,
        "criterion_breakdown": criterion_breakdown,
    }




@app.get("/sessions/{session_id}/results")
def results(
    session_id: str,
    _owned: LearningSession = Depends(verified_session),
    db: DBSession = Depends(get_db),
):
    payload = run(lambda: services.session_results(db, session_id))

    payload["baseline"] = checks.baseline_summary(db, session_id)
    payload["transfer"] = checks.transfer_summary(db, session_id)

    return payload



@app.post("/sessions/{session_id}/retest")
def retest(session_id: str, _owned: LearningSession = Depends(verified_session),
           db: DBSession = Depends(get_db), call_model: ModelCall = Depends(get_model_call)):
    scenario = run(lambda: services.create_retest(db, session_id, call_model))
    return {"scenario_id": scenario.id, "scenario": scenario.text,
            "question": scenario.question, "category": scenario.category}


@app.post("/sessions/{session_id}/retest/submit")
def submit_retest(session_id: str, body: RetestIn, _owned: LearningSession = Depends(verified_session),
                  db: DBSession = Depends(get_db), call_model: ModelCall = Depends(get_model_call)):
    outcome, evidence = run(
        lambda: services.submit_retest(db, session_id, body.scenario_id, body.answer, call_model)
    )
    return {**asdict(outcome), "provisional": outcome.provisional, "evidence": evidence}


@app.post("/sessions/{session_id}/transfer")
def transfer(session_id: str, _owned: LearningSession = Depends(verified_session),
             db: DBSession = Depends(get_db), call_model: ModelCall = Depends(get_model_call)):
    scenario = run(lambda: checks.create_transfer(db, session_id, call_model))
    return {"scenario_id": scenario.id, "scenario": scenario.text, "question": scenario.question}


@app.post("/sessions/{session_id}/transfer/submit")
def submit_transfer(session_id: str, body: TransferIn, _owned: LearningSession = Depends(verified_session),
                    db: DBSession = Depends(get_db), call_model: ModelCall = Depends(get_model_call)):
    return run(lambda: checks.submit_transfer(db, session_id, body.scenario_id, body.answer, call_model))


@app.post("/sessions/{session_id}/lessons")
def lessons(session_id: str, _owned: LearningSession = Depends(verified_session),
            db: DBSession = Depends(get_db), call_model: ModelCall = Depends(get_model_call)):
    items = run(lambda: services.create_lessons(db, session_id, call_model))
    return {"lessons": [item.model_dump() for item in items]}

