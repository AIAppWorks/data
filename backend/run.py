"""启动入口：可通过 python run.py 或 uvicorn app.main:app 启动。"""
import uvicorn

from app.config import PORT

if __name__ == "__main__":
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=PORT,
        reload=False,
    )
