from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from vca import db
from vca.api import accounts, memories, messages, playground, sessions, voice_profiles
from vca.settings import settings


@asynccontextmanager
async def lifespan(_: FastAPI):
    yield
    db.pool.close()


app = FastAPI(title="Réminiscence API", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origins, allow_methods=["*"], allow_headers=["*"])
app.include_router(accounts.router)
app.include_router(voice_profiles.router)
app.include_router(memories.router)
app.include_router(sessions.router)
app.include_router(messages.router)
if settings.playground_enabled:
    app.include_router(playground.router)
