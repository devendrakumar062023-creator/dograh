import json
from datetime import datetime
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
import uuid
import re

from api.db import db_client
from api.db.models import UserModel
from api.services.auth.depends import get_superuser
from api.services.auth.stack_auth import stackauth
from api.services.storage import storage_fs
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/superuser", tags=["superuser"])


class ImpersonateRequest(BaseModel):
    """Request payload for superadmin impersonation.

    Either ``provider_user_id`` **or** ``user_id`` must be supplied. If both are
    provided, ``provider_user_id`` takes precedence.
    """

    provider_user_id: str | None = None
    user_id: int | None = None


class ImpersonateResponse(BaseModel):
    refresh_token: str
    access_token: str


class SuperuserWorkflowRunResponse(BaseModel):
    id: int
    name: str
    workflow_id: int
    workflow_name: Optional[str]
    user_id: Optional[int]
    organization_id: Optional[int]
    organization_name: Optional[str]
    mode: str
    is_completed: bool
    recording_url: Optional[str]
    transcript_url: Optional[str]
    usage_info: Optional[dict]
    cost_info: Optional[dict]
    initial_context: Optional[dict]
    gathered_context: Optional[dict]
    created_at: datetime


class SuperuserWorkflowRunsListResponse(BaseModel):
    workflow_runs: List[SuperuserWorkflowRunResponse]
    total_count: int
    page: int
    limit: int
    total_pages: int


class SuperuserUserResponse(BaseModel):
    id: int
    provider_id: str
    email: Optional[str]
    is_locked: bool
    created_at: datetime


class SuperuserUsersListResponse(BaseModel):
    users: List[SuperuserUserResponse]
    total_count: int
    page: int
    limit: int
    total_pages: int


class TopUpRequest(BaseModel):
    amount: float


class UpdatePlatformChargeRequest(BaseModel):
    amount: float


class UpdatePlanDatesRequest(BaseModel):
    plan_expiry_date: Optional[datetime] = None
    plan_renew_date: Optional[datetime] = None


class PresignedLogoUploadRequest(BaseModel):
    file_name: str = Field(..., description="Image filename")
    file_size: int = Field(..., gt=0, le=5_242_880, description="File size in bytes (max 5MB)")
    content_type: str = Field(default="image/png", description="File content type")


class PresignedLogoUploadResponse(BaseModel):
    upload_url: str
    file_key: str
    expires_in: int


@router.post("/impersonate")
async def impersonate(
    request: ImpersonateRequest, user: UserModel = Depends(get_superuser)
) -> ImpersonateResponse:
    """Impersonate a user as a super-admin.
    Internally, Stack Auth requires the **provider user ID** (a UUID-ish string)
    to create an impersonation session.
    """

    provider_user_id: str | None = request.provider_user_id

    # ------------------------------------------------------------------
    # Fallback: resolve provider_user_id from internal ``user_id``
    # ------------------------------------------------------------------
    if provider_user_id is None:
        if request.user_id is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Either 'provider_user_id' or 'user_id' must be provided.",
            )

        db_user = await db_client.get_user_by_id(request.user_id)

        if db_user is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"User with ID {request.user_id} not found.",
            )

        provider_user_id = db_user.provider_id

    # ------------------------------------------------------------------
    # Call Stack Auth to create the impersonation session
    # ------------------------------------------------------------------
    session = await stackauth.impersonate(provider_user_id)

    return ImpersonateResponse(
        refresh_token=session["refresh_token"],
        access_token=session["access_token"],
    )


@router.get("/workflow-runs")
async def get_workflow_runs(
    page: int = Query(1, ge=1, description="Page number (starts from 1)"),
    limit: int = Query(50, ge=1, le=100, description="Number of items per page"),
    filters: Optional[str] = Query(None, description="JSON-encoded filter criteria"),
    sort_by: Optional[str] = Query(
        None, description="Field to sort by (e.g., 'duration', 'created_at')"
    ),
    sort_order: Optional[str] = Query(
        "desc", description="Sort order ('asc' or 'desc')"
    ),
    user: UserModel = Depends(get_superuser),
) -> SuperuserWorkflowRunsListResponse:
    """
    Get paginated list of all workflow runs with organization information.
    Requires superuser privileges.

    Filters should be provided as a JSON-encoded array of filter criteria.
    Example: [{"field": "id", "type": "number", "value": {"value": 680}}]
    """
    offset = (page - 1) * limit

    # Parse filters if provided
    filter_criteria = None
    if filters:
        try:
            filter_criteria = json.loads(filters)
        except json.JSONDecodeError:
            raise HTTPException(status_code=400, detail="Invalid filter format")

    # Validate sort_order
    if sort_order not in ("asc", "desc"):
        sort_order = "desc"

    workflow_runs, total_count = await db_client.get_workflow_runs_for_superadmin(
        limit=limit,
        offset=offset,
        filters=filter_criteria,
        sort_by=sort_by,
        sort_order=sort_order,
    )

    total_pages = (total_count + limit - 1) // limit  # Ceiling division

    return SuperuserWorkflowRunsListResponse(
        workflow_runs=[SuperuserWorkflowRunResponse(**run) for run in workflow_runs],
        total_count=total_count,
        page=page,
        limit=limit,
        total_pages=total_pages,
    )


@router.get("/users")
async def get_users(
    page: int = Query(1, ge=1, description="Page number (starts from 1)"),
    limit: int = Query(50, ge=1, le=100, description="Number of items per page"),
    search: Optional[str] = Query(None, description="Search by email or provider ID"),
    user: UserModel = Depends(get_superuser),
) -> SuperuserUsersListResponse:
    """Get paginated list of all users."""
    offset = (page - 1) * limit
    users, total_count = await db_client.get_users_for_superadmin(
        limit=limit, offset=offset, search_query=search
    )
    total_pages = (total_count + limit - 1) // limit

    return SuperuserUsersListResponse(
        users=[SuperuserUserResponse(**u) for u in users],
        total_count=total_count,
        page=page,
        limit=limit,
        total_pages=total_pages,
    )


@router.patch("/users/{user_id}/lock")
async def lock_user(
    user_id: int, user: UserModel = Depends(get_superuser)
) -> dict:
    """Lock a user account."""
    if user.id == user_id:
        raise HTTPException(status_code=400, detail="Cannot lock your own account")
    
    await db_client.update_user_lock_status(user_id, True)
    return {"status": "success", "message": f"User {user_id} locked"}


@router.patch("/users/{user_id}/unlock")
async def unlock_user(
    user_id: int, user: UserModel = Depends(get_superuser)
) -> dict:
    """Unlock a user account."""
    await db_client.update_user_lock_status(user_id, False)
    return {"status": "success", "message": f"User {user_id} unlocked"}


@router.get("/users/{user_id}/billing")
async def get_user_billing(
    user_id: int, user: UserModel = Depends(get_superuser)
) -> dict:
    """Get billing usage for a user."""
    target_user = await db_client.get_user_by_id(user_id)
    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")
        
    from api.constants import DEPLOYMENT_MODE
    from api.services.mps_service_key_client import mps_service_key_client
    
    if DEPLOYMENT_MODE == "oss":
        usage = await mps_service_key_client.get_usage_by_created_by(target_user.provider_id)
    else:
        if not target_user.selected_organization_id:
            return {"total_credits_used": 0.0, "remaining_credits": 0.0, "total_quota": 0.0}
        usage = await mps_service_key_client.get_usage_by_organization(
            target_user.selected_organization_id
        )
        
    total_used = float(usage.get("total_credits_used", 0.0))
    total_remaining = float(usage.get("remaining_credits", 0.0))
    
    org_data = {}
    if target_user.selected_organization_id:
        org = await db_client.get_organization_by_id(target_user.selected_organization_id)
        if org:
            org_data = {
                "platform_charge_per_call_credits": org.platform_charge_per_call_credits,
                "plan_expiry_date": org.plan_expiry_date.isoformat() if org.plan_expiry_date else None,
                "plan_renew_date": org.plan_renew_date.isoformat() if org.plan_renew_date else None,
            }
    
    return {
        "total_credits_used": total_used,
        "remaining_credits": total_remaining,
        "total_quota": total_used + total_remaining,
        **org_data
    }


@router.patch("/users/{user_id}/billing/topup")
async def topup_user_billing(
    user_id: int, request: TopUpRequest, user: UserModel = Depends(get_superuser)
) -> dict:
    """Manually top-up a user's billing credits."""
    if request.amount <= 0:
        raise HTTPException(status_code=400, detail="Amount must be positive")
        
    target_user = await db_client.get_user_by_id(user_id)
    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")
        
    from api.constants import DEPLOYMENT_MODE
    from api.services.mps_service_key_client import mps_service_key_client
    
    if DEPLOYMENT_MODE == "oss":
        return await mps_service_key_client.admin_add_credits(
            amount=request.amount,
            created_by=target_user.provider_id
        )
    else:
        if not target_user.selected_organization_id:
            raise HTTPException(status_code=400, detail="User has no organization")
        return await mps_service_key_client.admin_add_credits(
            amount=request.amount,
            organization_id=target_user.selected_organization_id
        )


@router.patch("/users/{user_id}/billing/platform-charge")
async def update_platform_charge(
    user_id: int, request: UpdatePlatformChargeRequest, user: UserModel = Depends(get_superuser)
) -> dict:
    """Update platform charge per call for a user's organization."""
    target_user = await db_client.get_user_by_id(user_id)
    if not target_user or not target_user.selected_organization_id:
        raise HTTPException(status_code=404, detail="User or organization not found")
        
    org = await db_client.get_organization_by_id(target_user.selected_organization_id)
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
        
    from api.db.database import async_session_maker
    async with async_session_maker() as session:
        session.add(org)
        org.platform_charge_per_call_credits = request.amount
        await session.commit()
        
    return {"status": "success"}


@router.patch("/users/{user_id}/billing/plan-dates")
async def update_plan_dates(
    user_id: int, request: UpdatePlanDatesRequest, user: UserModel = Depends(get_superuser)
) -> dict:
    """Update plan expiry and renewal dates for a user's organization."""
    target_user = await db_client.get_user_by_id(user_id)
    if not target_user or not target_user.selected_organization_id:
        raise HTTPException(status_code=404, detail="User or organization not found")
        
    org = await db_client.get_organization_by_id(target_user.selected_organization_id)
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
        
    from api.db.database import async_session_maker
    async with async_session_maker() as session:
        session.add(org)
        org.plan_expiry_date = request.plan_expiry_date
        org.plan_renew_date = request.plan_renew_date
        await session.commit()
        
    return {"status": "success"}

from api.schemas.whitelabel import WhitelabelConfigResponse, WhitelabelConfigCreate, WhitelabelConfigUpdate
from api.db.models import WhitelabelConfigModel
from sqlalchemy.future import select

@router.get("/whitelabel", response_model=List[WhitelabelConfigResponse])
async def get_all_whitelabel_configs(user: UserModel = Depends(get_superuser)):
    """List all whitelabel configurations."""
    from api.db.database import async_session_maker
    async with async_session_maker() as session:
        result = await session.execute(select(WhitelabelConfigModel))
        configs = result.scalars().all()
        return configs

@router.post("/whitelabel", response_model=WhitelabelConfigResponse)
async def create_whitelabel_config(
    request: WhitelabelConfigCreate,
    user: UserModel = Depends(get_superuser)
):
    """Create a new whitelabel configuration."""
    from api.db.database import async_session_maker
    async with async_session_maker() as session:
        existing = await session.execute(select(WhitelabelConfigModel).filter_by(domain=request.domain))
        if existing.scalar_one_or_none():
            raise HTTPException(status_code=400, detail="Domain already exists")
            
        new_config = WhitelabelConfigModel(**request.model_dump())
        session.add(new_config)
        await session.commit()
        await session.refresh(new_config)
        return new_config

@router.put("/whitelabel/{domain}", response_model=WhitelabelConfigResponse)
async def update_whitelabel_config(
    domain: str,
    request: WhitelabelConfigUpdate,
    user: UserModel = Depends(get_superuser)
):
    """Update a whitelabel configuration."""
    from api.db.database import async_session_maker
    async with async_session_maker() as session:
        result = await session.execute(select(WhitelabelConfigModel).filter_by(domain=domain))
        config = result.scalar_one_or_none()
        if not config:
            raise HTTPException(status_code=404, detail="Configuration not found")
            
        update_data = request.model_dump(exclude_unset=True)
        for key, value in update_data.items():
            setattr(config, key, value)
            
        await session.commit()
        await session.refresh(config)
        return config

@router.delete("/whitelabel/{domain}")
async def delete_whitelabel_config(
    domain: str,
    user: UserModel = Depends(get_superuser)
):
    """Delete a whitelabel configuration."""
    from api.db.database import async_session_maker
    async with async_session_maker() as session:
        result = await session.execute(select(WhitelabelConfigModel).filter_by(domain=domain))
        config = result.scalar_one_or_none()
        if not config:
            raise HTTPException(status_code=404, detail="Configuration not found")
            
        await session.delete(config)
        await session.commit()
        return {"status": "success"}

@router.post("/whitelabel/presigned-logo-url", response_model=PresignedLogoUploadResponse)
async def get_presigned_logo_upload_url(
    request: PresignedLogoUploadRequest,
    user: UserModel = Depends(get_superuser)
):
    """Generate a presigned PUT URL for direct image upload to S3/MinIO for whitelabel logos."""
    sanitized_name = re.sub(r"[^a-zA-Z0-9._-]", "_", request.file_name)
    file_key = f"whitelabel/assets/{uuid.uuid4()}_{sanitized_name}"

    try:
        upload_url = await storage_fs.aget_presigned_put_url(
            file_path=file_key,
            expiration=900,
            content_type=request.content_type,
            max_size=request.file_size,
        )

        if not upload_url:
            raise HTTPException(status_code=500, detail="Failed to generate presigned upload URL")

        return PresignedLogoUploadResponse(
            upload_url=upload_url,
            file_key=file_key,
            expires_in=900,
        )

    except Exception as exc:
        logger.error(f"Error generating presigned upload URL for whitelabel logo: {exc}")
        raise HTTPException(status_code=500, detail="Failed to generate presigned upload URL")
