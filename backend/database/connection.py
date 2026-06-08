from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, DeclarativeBase
from backend.config.settings import settings

is_sqlite = settings.DATABASE_URL.startswith("sqlite")

# Fail fast (10s) instead of hanging forever when the DB host is unreachable
# (e.g. the IPv6-only direct Supabase host on an IPv4 network).
engine = create_engine(
    settings.DATABASE_URL,
    connect_args={"check_same_thread": False} if is_sqlite else {"connect_timeout": 10},
    pool_pre_ping=not is_sqlite,
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    # Import models so they register on the metadata before create_all.
    from backend import models  # noqa: F401
    Base.metadata.create_all(bind=engine)
