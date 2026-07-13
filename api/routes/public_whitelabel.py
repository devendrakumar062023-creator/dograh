from fastapi import APIRouter, HTTPException
from sqlalchemy.future import select

from api.db.database import async_session
from api.db.models import WhitelabelConfigModel
from api.schemas.whitelabel import WhitelabelConfigResponse

router = APIRouter(prefix="/public/whitelabel", tags=["public-whitelabel"])

@router.get("/{domain}", response_model=WhitelabelConfigResponse)
async def get_whitelabel_config(domain: str):
    """Get whitelabel configuration for a specific domain."""
    async with async_session() as session:
        result = await session.execute(
            select(WhitelabelConfigModel).filter_by(domain=domain)
        )
        config = result.scalar_one_or_none()
        
        if not config:
            raise HTTPException(status_code=404, detail="Configuration not found")
            
        return config
