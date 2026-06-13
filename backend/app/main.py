from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.v1.router import api_router
from app.core.config import settings
from app.db.init_db import init_db

APP_ROOT = Path(__file__).resolve().parents[1]
DOCKER_APP_ROOT = Path('/app')

UPLOAD_DIR = DOCKER_APP_ROOT / 'uploads' if DOCKER_APP_ROOT.exists() else APP_ROOT / 'uploads'
STATIC_DIR = DOCKER_APP_ROOT / 'static' if (DOCKER_APP_ROOT / 'static').exists() else APP_ROOT / 'static'

UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

app = FastAPI(
    title=settings.PROJECT_NAME,
    version='1.0.0',
    description='Professional multi-tenant smart menu backend for premium dine-in restaurants and cafés.',
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=['*'],
    allow_headers=['*'],
)

app.mount('/uploads', StaticFiles(directory=str(UPLOAD_DIR)), name='uploads')
if STATIC_DIR.exists():
    app.mount('/static', StaticFiles(directory=str(STATIC_DIR)), name='static')


@app.on_event('startup')
def on_startup() -> None:
    init_db()


@app.get('/health')
def health() -> dict[str, str]:
    return {'status': 'ok', 'service': settings.PROJECT_NAME, 'version': '1.0.0'}


app.include_router(api_router, prefix='/api/v1')
