"""
API маршруты приложения
"""
from .auth import router as auth_router
from .devices import router as devices_router
from .kits import router as kits_router
from .export import router as export_router
from .device_types import router as device_types_router

__all__ = [
    "auth_router",
    "devices_router",
    "kits_router",
    "export_router",
    "device_types_router"
]
