from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker

from app.db import STARTER_TOPICS, seed_topics
from app.models import Base, LearningSession, Scenario, Topic


def fresh_session():
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    return sessionmaker(bind=engine, expire_on_commit=False)()


def test_starter_topics_are_seeded_once():
    db = fresh_session()
    seed_topics(db)
    seed_topics(db)  # running twice must not duplicate rows
    topics = db.scalars(select(Topic)).all()
    assert len(topics) == len(STARTER_TOPICS) == 4


def test_scenario_stores_its_rubric():
    db = fresh_session()
    seed_topics(db)
    db.add(LearningSession(id="s1", topic_id="algorithms"))
    rubric = {"criteria": [{"id": "concept_1", "category": "concept", "text": "names the principle"}]}
    db.add(Scenario(id="sc1", session_id="s1", scenario_type="assessment",
                    text="A scenario.", question="A question?", rubric=rubric))
    db.commit()
    assert db.get(Scenario, "sc1").rubric == rubric