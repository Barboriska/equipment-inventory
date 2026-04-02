"""
Pydantic модели для API запросов и ответов
"""
from typing import Optional, Dict, Any, List
from pydantic import BaseModel, Field


# ===== Authentication Models =====

class LoginRequest(BaseModel):
    """Запрос на вход"""
    username: str
    password: str


class TokenResponse(BaseModel):
    """Ответ с токеном"""
    access_token: str
    token_type: str = "bearer"
    user: dict


# ===== Device Models =====

class DeviceCreate(BaseModel):
    """Модель для создания устройства"""
    serial_number: str = Field(..., min_length=1, description="Серийный номер")
    inventory_number: Optional[str] = None
    device_type_id: int
    model: Optional[str] = None
    manufacturer: Optional[str] = None
    processor: Optional[str] = None
    ram_gb: Optional[int] = None
    storage_gb: Optional[int] = None
    specifications: Optional[str] = None
    purchase_date: Optional[str] = None
    warranty_until: Optional[str] = None
    price: Optional[float] = None
    precious_metals_content: Optional[str] = None
    status: Optional[str] = None
    operational_status: Optional[str] = "Неизвестно"
    current_user: Optional[str] = None
    material_responsible: Optional[str] = None
    room_number: Optional[str] = None
    cabinet_number: Optional[str] = None
    ip_address: Optional[str] = None
    mac_address: Optional[str] = None
    notes: Optional[str] = None
    cable: Optional[Dict[str, Any]] = None


class DeviceUpdate(BaseModel):
    """Модель для обновления устройства"""
    serial_number: Optional[str] = None
    inventory_number: Optional[str] = None
    device_type_id: Optional[int] = None
    model: Optional[str] = None
    manufacturer: Optional[str] = None
    processor: Optional[str] = None
    ram_gb: Optional[int] = None
    storage_gb: Optional[int] = None
    specifications: Optional[str] = None
    purchase_date: Optional[str] = None
    warranty_until: Optional[str] = None
    price: Optional[float] = None
    precious_metals_content: Optional[str] = None
    status: Optional[str] = None
    operational_status: Optional[str] = None
    current_user: Optional[str] = None
    material_responsible: Optional[str] = None
    room_number: Optional[str] = None
    cabinet_number: Optional[str] = None
    ip_address: Optional[str] = None
    mac_address: Optional[str] = None
    notes: Optional[str] = None
    cable: Optional[Dict[str, Any]] = None


# ===== Kit Models =====

class KitCreate(BaseModel):
    """Модель для создания комплекта"""
    name: str = Field(..., min_length=1)
    description: Optional[str] = None
    kit_template_id: Optional[int] = None
    devices: Optional[List[Dict[str, Any]]] = None
    documents: Optional[List[Dict[str, Any]]] = None


class KitUpdate(BaseModel):
    """Модель для обновления комплекта"""
    name: Optional[str] = None
    description: Optional[str] = None
    kit_template_id: Optional[int] = None
    devices: Optional[List[Dict[str, Any]]] = None
    documents: Optional[List[Dict[str, Any]]] = None
