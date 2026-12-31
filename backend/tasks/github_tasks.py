import asyncio

from services.github_app import scan_all_installations
from tasks.celery_app import celery_app


@celery_app.task
def scan_repos():
    return asyncio.run(scan_all_installations())
