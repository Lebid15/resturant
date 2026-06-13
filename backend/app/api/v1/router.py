from fastapi import APIRouter
from app.api.v1.routes import (
    admin_plans,
    admin_restaurants,
    audit,
    auth,
    employees,
    feedback,
    kitchen,
    offers,
    orders,
    owner_dashboard,
    platform_settings,
    public,
    reports,
    restaurant_menu,
    restaurant_profile,
    restaurant_tables,
    websocket,
)

api_router = APIRouter()
api_router.include_router(auth.router, prefix='/auth', tags=['Auth'])
api_router.include_router(admin_restaurants.router, prefix='/admin/restaurants', tags=['Platform Restaurants'])
api_router.include_router(admin_plans.router, prefix='/admin', tags=['Platform Plans & Subscriptions'])
api_router.include_router(platform_settings.router, tags=['Platform Settings'])
api_router.include_router(audit.router, tags=['Audit Logs'])
api_router.include_router(restaurant_profile.router, prefix='/restaurant', tags=['Restaurant Profile'])
api_router.include_router(restaurant_tables.router, prefix='/restaurant', tags=['Restaurant Tables'])
api_router.include_router(restaurant_menu.router, prefix='/restaurant', tags=['Restaurant Menu'])
api_router.include_router(employees.router, prefix='/restaurant/employees', tags=['Restaurant Employees'])
api_router.include_router(feedback.router, prefix='/restaurant', tags=['Restaurant Feedback'])
api_router.include_router(kitchen.router, prefix='/restaurant/kitchen', tags=['Restaurant Kitchen'])
api_router.include_router(offers.router, prefix='/restaurant', tags=['Restaurant Offers'])
api_router.include_router(owner_dashboard.router, prefix='/restaurant', tags=['Restaurant Owner Dashboard'])
api_router.include_router(orders.router, prefix='/orders', tags=['Orders'])
api_router.include_router(reports.router, prefix='/restaurant/reports', tags=['Reports'])
api_router.include_router(public.router, prefix='/public', tags=['Public'])
api_router.include_router(websocket.router, prefix='/ws', tags=['Realtime'])
