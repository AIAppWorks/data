"""文件：创建、获取、更新 content、删除。当前用户从 JWT 解析，不再使用 body/query 中的 user_id。"""
import uuid
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session

from app.database import get_session
from app.deps import get_current_user, current_user_id
from app.models.file import File, FileCreate, FileContentUpdate
from app.models.user import User
from app.response import success
from app.schema import load_schema_from_content
from app.storage import read_file_content, write_file_content, delete_file_content

router = APIRouter(prefix="/files", tags=["files"])


@router.post("")
def create_file(
    body: FileCreate,
    session: Session = Depends(get_session),
    payload: dict = Depends(get_current_user),
):
    """创建文件，归属当前用户（JWT）。请求体不再传 user_id。"""
    uid = current_user_id(payload)
    if not session.get(User, uid):
        raise HTTPException(status_code=404, detail="user not found")
    file_id = f"file_{uuid.uuid4().hex}"
    now = datetime.utcnow()
    content = body.content if body.content is not None else "{}"
    write_file_content(file_id, content)
    sheet_arr = body.sheet_arr if body.sheet_arr is not None else "[]"
    file_size = body.file_size if body.file_size is not None else len(content.encode("utf-8"))
    file_name = getattr(body, "file_name", None) or "未命名"
    file_ = File(
        id=file_id,
        user_id=uid,
        file_name=file_name,
        sheet_arr=sheet_arr,
        file_size=file_size,
        create_time=now,
        update_time=now,
    )
    session.add(file_)
    session.commit()
    session.refresh(file_)
    return success(data=file_.model_dump())


@router.get("/{file_id}")
def get_file(
    file_id: str,
    session: Session = Depends(get_session),
    payload: dict = Depends(get_current_user),
):
    """获取文件元数据及 content，当前用户从 JWT 解析，仅允许访问自己的文件。"""
    uid = current_user_id(payload)
    file_ = session.get(File, file_id)
    if not file_:
        raise HTTPException(status_code=404, detail="file not found")
    if file_.user_id != uid:
        raise HTTPException(status_code=403, detail="无权访问该文件")

    content = read_file_content(file_id)
    schema = load_schema_from_content(content or "{}")
    return success(data={
        "id": file_.id,
        "user_id": file_.user_id,
        "file_name": file_.file_name,
        "sheet_arr": file_.sheet_arr,
        "file_size": file_.file_size,
        "content": content,
        "schema": schema,
        "create_time": file_.create_time,
        "update_time": file_.update_time,
        "analysis_markdown": getattr(file_, "analysis_markdown", None),
        "analysis_time": getattr(file_, "analysis_time", None),
    })


@router.patch("/{file_id}")
def update_file_content(
    file_id: str,
    body: FileContentUpdate,
    session: Session = Depends(get_session),
    payload: dict = Depends(get_current_user),
):
    """更新文件 content，当前用户从 JWT 解析，仅允许更新自己的文件。"""
    uid = current_user_id(payload)
    file_ = session.get(File, file_id)
    if not file_:
        raise HTTPException(status_code=404, detail="file not found")
    if file_.user_id != uid:
        raise HTTPException(status_code=403, detail="无权访问该文件")
    write_file_content(file_id, body.content)
    file_.file_size = len(body.content.encode("utf-8"))
    file_.update_time = datetime.utcnow()
    if body.file_name is not None:
        file_.file_name = body.file_name
    if body.sheet_arr is not None:
        file_.sheet_arr = body.sheet_arr
    session.add(file_)
    session.commit()
    session.refresh(file_)
    return success(data=file_.model_dump())


@router.delete("/{file_id}")
def delete_file(
    file_id: str,
    session: Session = Depends(get_session),
    payload: dict = Depends(get_current_user),
):
    """删除文件，当前用户从 JWT 解析，仅允许删除自己的文件。"""
    uid = current_user_id(payload)
    file_ = session.get(File, file_id)
    if not file_:
        raise HTTPException(status_code=404, detail="file not found")
    if file_.user_id != uid:
        raise HTTPException(status_code=403, detail="无权访问该文件")
    delete_file_content(file_id)
    session.delete(file_)
    session.commit()
    return success(data={"ok": True})
