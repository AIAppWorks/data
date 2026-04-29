"""统一接口返回格式：{ "code": 0, "message": "success", "data": {} }"""
from typing import Any

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel


class ApiResponse(BaseModel):
    """统一响应体。"""
    code: int = 0
    message: str = "success"
    data: Any = None


def success(data: Any = None, message: str = "success") -> ApiResponse:
    return ApiResponse(code=0, message=message, data=data)


def register_exception_handler(app: FastAPI) -> None:
    """将 HTTPException 包装为统一格式：code=status_code, message=detail, data=null。"""

    from fastapi import HTTPException

    @app.exception_handler(HTTPException)
    async def _http_exception_handler(request: Request, exc: HTTPException):
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "code": exc.status_code,
                "message": exc.detail if isinstance(exc.detail, str) else str(exc.detail),
                "data": None,
            },
        )
