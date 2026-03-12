"""Startup-Script für den AI Avatar Backend-Server."""

import logging
import os
import uvicorn

from app.config import load_config

# Ensure CWD is the backend directory so relative paths work correctly
os.chdir(os.path.dirname(os.path.abspath(__file__)))

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)

if __name__ == "__main__":
    config = load_config()
    uvicorn.run(
        "app.main:app",
        host=config.server.host,
        port=config.server.port,
        reload=True,
        reload_dirs=["app"],
        log_level="info",
    )
