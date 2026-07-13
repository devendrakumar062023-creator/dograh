from typing import Optional
from pydantic import BaseModel, ConfigDict
from datetime import datetime

class WhitelabelConfigBase(BaseModel):
    domain: str
    application_name: str
    logo_url: Optional[str] = None
    favicon_url: Optional[str] = None
    sidebar_preference: str = "both"
    color_theme: str = "default"

class WhitelabelConfigCreate(WhitelabelConfigBase):
    pass

class WhitelabelConfigUpdate(BaseModel):
    application_name: Optional[str] = None
    logo_url: Optional[str] = None
    favicon_url: Optional[str] = None
    sidebar_preference: Optional[str] = None
    color_theme: Optional[str] = None

class WhitelabelConfigResponse(WhitelabelConfigBase):
    id: int
    created_at: datetime
    updated_at: datetime
    
    model_config = ConfigDict(from_attributes=True)
