from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field
from app.core.enums import FeedbackType, ServiceRequestCode


class FeedbackCreate(BaseModel):
    restaurant_slug: str
    order_number: str | None = None
    table_number: int | None = Field(default=None, ge=1)
    customer_name: str | None = None
    customer_phone: str | None = None
    rating: int | None = Field(default=None, ge=1, le=5)
    type: str = FeedbackType.COMPLAINT.value
    service_code: str | None = None
    priority: str = 'normal'
    message: str = Field(min_length=3, max_length=3000)


class PublicServiceRequestCreate(BaseModel):
    restaurant_slug: str
    table_number: int | None = Field(default=None, ge=1)
    table_token: str | None = Field(default=None, max_length=120)
    order_number: str | None = None
    service_code: str = ServiceRequestCode.WAITER.value
    message: str | None = Field(default=None, max_length=1000)
    priority: str = 'normal'


class FeedbackStaffCreate(BaseModel):
    order_number: str | None = None
    table_number: int | None = Field(default=None, ge=1)
    customer_name: str | None = None
    customer_phone: str | None = None
    rating: int | None = Field(default=None, ge=1, le=5)
    type: str = FeedbackType.COMPLAINT.value
    service_code: str | None = None
    priority: str = 'normal'
    message: str = Field(min_length=3, max_length=3000)
    internal_note: str | None = None

class FeedbackUpdate(BaseModel):
    status: str | None = None
    internal_note: str | None = None
    priority: str | None = None


class FeedbackResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    restaurant_id: int
    order_id: int | None
    table_number: int | None
    customer_name: str | None
    customer_phone: str | None
    rating: int | None
    type: str
    service_code: str | None
    priority: str
    message: str
    status: str
    internal_note: str | None
    assigned_to_user_id: int | None = None
    assigned_at: datetime | None = None
    completed_by_user_id: int | None = None
    completed_at: datetime | None = None
    created_at: datetime
    updated_at: datetime
