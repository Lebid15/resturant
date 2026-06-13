from pathlib import Path
from uuid import uuid4
import base64
import mimetypes
import httpx
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload
from app.core.config import settings
from app.api.deps import require_restaurant_manager, require_restaurant_user
from app.db.session import get_db
from app.models.menu import Category, OptionGroup, OptionItem, Product
from app.models.user import User
from app.schemas.menu import (
    CategoryCreate, CategoryResponse, CategoryUpdate,
    OptionGroupCreate, OptionGroupResponse, OptionGroupUpdate, OptionItemCreate, OptionItemResponse, OptionItemUpdate,
    ProductCreate, ProductResponse, ProductUpdate,
)
from app.services.audit import write_audit_log
from app.services.default_menu import seed_default_menu
from app.services.platform_settings import AI_IMAGE_GENERATION_ENABLED, get_bool_setting
from app.services.subscriptions import ensure_product_limit_available
from app.models.restaurant import Restaurant

router = APIRouter()

MAX_IMAGE_SIZE = 25 * 1024 * 1024
UPLOAD_ROOT = Path('/app/uploads')
KNOWN_IMAGE_EXTENSIONS = {
    '.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif', '.bmp', '.tif', '.tiff', '.ico', '.heic', '.heif'
}


def ensure_category(db: Session, category_id: int, restaurant_id: int) -> Category:
    category = db.get(Category, category_id)
    if not category or category.restaurant_id != restaurant_id:
        raise HTTPException(status_code=404, detail='Category not found')
    return category


def ensure_product(db: Session, product_id: int, restaurant_id: int) -> Product:
    product = db.get(Product, product_id)
    if not product or product.restaurant_id != restaurant_id:
        raise HTTPException(status_code=404, detail='Product not found')
    return product


def ensure_group(db: Session, group_id: int, restaurant_id: int) -> OptionGroup:
    group = db.get(OptionGroup, group_id)
    if not group or group.restaurant_id != restaurant_id:
        raise HTTPException(status_code=404, detail='Option group not found')
    return group


def ensure_ai_image_generation_enabled(db: Session) -> None:
    if not get_bool_setting(db, AI_IMAGE_GENERATION_ENABLED, default=settings.AI_IMAGE_GENERATION_ENABLED):
        raise HTTPException(status_code=403, detail='AI image generation is disabled from platform settings.')
    if not settings.OPENAI_API_KEY:
        raise HTTPException(status_code=503, detail='AI image generation is not configured. Set OPENAI_API_KEY on the backend.')


def build_category_image_prompt(category: Category, products: list[Product]) -> str:
    item_lines = []
    for product in products[:24]:
        description = product.description_ar or product.description_en or ''
        item_lines.append(f'- {product.name_ar}{f" — {description}" if description else ""}')
    items_text = '\n'.join(item_lines) if item_lines else '- No menu items were added yet'
    return (
        'Create a premium realistic food photography image for a luxury dine-in restaurant digital menu category. '
        'The image must represent the full category, not one single product. '
        'Use elegant restaurant styling, appetizing lighting, clean background, high-end presentation, no text, no logos, no watermark. '
        'Composition should work as a wide category card cover with visible food/drink elements and enough clean space for UI overlay.\n\n'
        f'Category name: {category.name_ar}\n'
        f'Menu items inside this category:\n{items_text}\n'
    )


def build_product_image_prompt(product: Product, category: Category | None, option_groups: list[OptionGroup]) -> str:
    option_lines = []
    for group in option_groups[:8]:
        item_names = ', '.join([item.name_ar for item in group.items[:8]]) if group.items else ''
        option_lines.append(f'- {group.name_ar}{f": {item_names}" if item_names else ""}')
    options_text = '\n'.join(option_lines) if option_lines else '- No visible options'
    description = product.description_ar or product.description_en or ''
    return (
        'Create a premium realistic food photography image for a luxury dine-in restaurant digital menu item. '
        'The image must focus on this exact item, with elegant plating or drink presentation, appetizing lighting, clean premium background, no text, no logos, no watermark. '
        'Composition should work inside a square or rectangular menu item card, clear subject, sharp details, high-end restaurant style.\n\n'
        f'Item name: {product.name_ar}\n'
        f'Category: {category.name_ar if category else "Menu item"}\n'
        f'Description: {description or "No description"}\n'
        f'Available options/add-ons:\n{options_text}\n'
    )


@router.post('/uploads')
async def upload_restaurant_image(
    file: UploadFile = File(...),
    current_user: User = Depends(require_restaurant_manager),
):
    suffix = Path(file.filename or '').suffix.lower()
    guessed_type = mimetypes.guess_type(file.filename or '')[0]
    content_type = file.content_type or guessed_type or ''

    if suffix == '.svg' or content_type in {'image/svg+xml', 'text/xml', 'application/xml'}:
        raise HTTPException(status_code=400, detail='SVG images are disabled for security. Upload PNG, JPG, WEBP, or another raster image.')

    if not content_type.startswith('image/') and suffix not in KNOWN_IMAGE_EXTENSIONS:
        raise HTTPException(status_code=400, detail='Only image files are allowed')

    if not suffix:
        suffix = mimetypes.guess_extension(content_type) or '.jpg'
    suffix = ''.join(ch for ch in suffix.lower() if ch.isalnum() or ch == '.')[:16] or '.jpg'
    if suffix not in KNOWN_IMAGE_EXTENSIONS:
        raise HTTPException(status_code=400, detail='Unsupported image extension')

    content = await file.read()
    if len(content) > MAX_IMAGE_SIZE:
        raise HTTPException(status_code=400, detail='Image size must be less than 25MB')
    if content.lstrip().lower().startswith(b'<svg'):
        raise HTTPException(status_code=400, detail='SVG images are disabled for security')

    folder = UPLOAD_ROOT / str(current_user.restaurant_id)
    folder.mkdir(parents=True, exist_ok=True)
    filename = f'{uuid4().hex}{suffix}'
    (folder / filename).write_bytes(content)
    return {'url': f'/uploads/{current_user.restaurant_id}/{filename}'}


@router.post('/categories/{category_id}/generate-image')
def generate_category_image(category_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_manager)):
    category = ensure_category(db, category_id, current_user.restaurant_id)
    products = list(db.scalars(
        select(Product)
        .where(Product.restaurant_id == current_user.restaurant_id, Product.category_id == category_id)
        .order_by(Product.sort_order, Product.id)
    ))
    if not products:
        raise HTTPException(status_code=400, detail='Add items to this category before generating an AI image')
    ensure_ai_image_generation_enabled(db)

    prompt = build_category_image_prompt(category, products)
    try:
        with httpx.Client(timeout=120) as client:
            response = client.post(
                'https://api.openai.com/v1/images/generations',
                headers={
                    'Authorization': f'Bearer {settings.OPENAI_API_KEY}',
                    'Content-Type': 'application/json',
                },
                json={
                    'model': settings.OPENAI_IMAGE_MODEL,
                    'prompt': prompt,
                    'size': settings.OPENAI_IMAGE_SIZE,
                    'n': 1,
                },
            )
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f'AI image provider connection failed: {exc}') from exc

    if response.status_code >= 400:
        try:
            detail = response.json().get('error', {}).get('message') or response.text
        except Exception:
            detail = response.text
        raise HTTPException(status_code=502, detail=f'AI image provider failed: {detail}')

    data = response.json()
    b64_image = data.get('data', [{}])[0].get('b64_json')
    if not b64_image:
        raise HTTPException(status_code=502, detail='AI image provider returned no image')

    folder = UPLOAD_ROOT / str(current_user.restaurant_id)
    folder.mkdir(parents=True, exist_ok=True)
    filename = f'ai-category-{category.id}-{uuid4().hex}.png'
    try:
        image_bytes = base64.b64decode(b64_image)
    except Exception as exc:
        raise HTTPException(status_code=502, detail='AI image provider returned invalid image data') from exc
    (folder / filename).write_bytes(image_bytes)

    category.image_url = f'/uploads/{current_user.restaurant_id}/{filename}'
    write_audit_log(db, action='category.ai_image_generated', current_user=current_user, entity_type='category', entity_id=category.id, metadata={'prompt': prompt})
    db.commit()
    db.refresh(category)
    return {'url': category.image_url, 'prompt': prompt, 'category': CategoryResponse.model_validate(category)}


@router.post('/products/{product_id}/generate-image')
def generate_product_image(product_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_manager)):
    product = ensure_product(db, product_id, current_user.restaurant_id)
    category = db.get(Category, product.category_id)
    option_groups = list(db.scalars(
        select(OptionGroup)
        .options(selectinload(OptionGroup.items))
        .where(OptionGroup.restaurant_id == current_user.restaurant_id, OptionGroup.product_id == product.id, OptionGroup.is_active == True)  # noqa: E712
        .order_by(OptionGroup.sort_order, OptionGroup.id)
    ))
    ensure_ai_image_generation_enabled(db)

    prompt = build_product_image_prompt(product, category, option_groups)
    try:
        with httpx.Client(timeout=120) as client:
            response = client.post(
                'https://api.openai.com/v1/images/generations',
                headers={
                    'Authorization': f'Bearer {settings.OPENAI_API_KEY}',
                    'Content-Type': 'application/json',
                },
                json={
                    'model': settings.OPENAI_IMAGE_MODEL,
                    'prompt': prompt,
                    'size': settings.OPENAI_IMAGE_SIZE,
                    'n': 1,
                },
            )
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f'AI image provider connection failed: {exc}') from exc

    if response.status_code >= 400:
        try:
            detail = response.json().get('error', {}).get('message') or response.text
        except Exception:
            detail = response.text
        raise HTTPException(status_code=502, detail=f'AI image provider failed: {detail}')

    data = response.json()
    b64_image = data.get('data', [{}])[0].get('b64_json')
    if not b64_image:
        raise HTTPException(status_code=502, detail='AI image provider returned no image')

    folder = UPLOAD_ROOT / str(current_user.restaurant_id)
    folder.mkdir(parents=True, exist_ok=True)
    filename = f'ai-product-{product.id}-{uuid4().hex}.png'
    try:
        image_bytes = base64.b64decode(b64_image)
    except Exception as exc:
        raise HTTPException(status_code=502, detail='AI image provider returned invalid image data') from exc
    (folder / filename).write_bytes(image_bytes)

    product.image_url = f'/uploads/{current_user.restaurant_id}/{filename}'
    write_audit_log(db, action='product.ai_image_generated', current_user=current_user, entity_type='product', entity_id=product.id, metadata={'prompt': prompt})
    db.commit()
    db.refresh(product)
    return {'url': product.image_url, 'prompt': prompt, 'product': ProductResponse.model_validate(product)}


@router.post('/menu/defaults')
def create_default_menu(db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_manager)):
    if not current_user.restaurant_id:
        raise HTTPException(status_code=400, detail='Restaurant account is required')
    result = seed_default_menu(db, current_user.restaurant_id)
    write_audit_log(db, action='menu.defaults_seeded', current_user=current_user, entity_type='menu', entity_id=current_user.restaurant_id)
    db.commit()
    return result


@router.get('/categories', response_model=list[CategoryResponse])
def list_categories(include_inactive: bool = False, db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_user)):
    stmt = select(Category).where(Category.restaurant_id == current_user.restaurant_id).order_by(Category.sort_order, Category.id)
    if not include_inactive:
        stmt = stmt.where(Category.is_active == True)  # noqa: E712
    return list(db.scalars(stmt))


@router.post('/categories', response_model=CategoryResponse)
def create_category(payload: CategoryCreate, db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_manager)):
    category = Category(restaurant_id=current_user.restaurant_id, **payload.model_dump())
    db.add(category)
    db.flush()
    write_audit_log(db, action='category.created', current_user=current_user, entity_type='category', entity_id=category.id)
    db.commit()
    db.refresh(category)
    return category


@router.put('/categories/{category_id}', response_model=CategoryResponse)
def update_category(category_id: int, payload: CategoryUpdate, db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_manager)):
    category = ensure_category(db, category_id, current_user.restaurant_id)
    data = payload.model_dump(exclude_unset=True)
    for field, value in data.items():
        setattr(category, field, value)
    write_audit_log(db, action='category.updated', current_user=current_user, entity_type='category', entity_id=category.id, metadata=data)
    db.commit()
    db.refresh(category)
    return category


@router.delete('/categories/{category_id}')
def delete_category(category_id: int, hard: bool = False, db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_manager)):
    category = ensure_category(db, category_id, current_user.restaurant_id)
    if hard:
        db.delete(category)
        action = 'category.deleted'
    else:
        category.is_active = False
        action = 'category.deactivated'
    write_audit_log(db, action=action, current_user=current_user, entity_type='category', entity_id=category.id)
    db.commit()
    return {'message': 'Category deleted' if hard else 'Category deactivated'}


@router.get('/products', response_model=list[ProductResponse])
def list_products(
    category_id: int | None = None,
    include_inactive: bool = False,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_restaurant_user),
):
    stmt = select(Product).where(Product.restaurant_id == current_user.restaurant_id).order_by(Product.sort_order, Product.id)
    if category_id:
        stmt = stmt.where(Product.category_id == category_id)
    if not include_inactive:
        stmt = stmt.where(Product.is_active == True)  # noqa: E712
    return list(db.scalars(stmt))


@router.post('/products', response_model=ProductResponse)
def create_product(payload: ProductCreate, db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_manager)):
    restaurant = db.get(Restaurant, current_user.restaurant_id)
    if not restaurant:
        raise HTTPException(status_code=404, detail='Restaurant not found')
    ensure_product_limit_available(db, restaurant)
    ensure_category(db, payload.category_id, current_user.restaurant_id)
    product = Product(restaurant_id=current_user.restaurant_id, **payload.model_dump())
    db.add(product)
    db.flush()
    write_audit_log(db, action='product.created', current_user=current_user, entity_type='product', entity_id=product.id)
    db.commit()
    db.refresh(product)
    return product


@router.put('/products/{product_id}', response_model=ProductResponse)
def update_product(product_id: int, payload: ProductUpdate, db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_manager)):
    product = ensure_product(db, product_id, current_user.restaurant_id)
    data = payload.model_dump(exclude_unset=True)
    if 'category_id' in data and data['category_id'] is not None:
        ensure_category(db, data['category_id'], current_user.restaurant_id)
    for field, value in data.items():
        setattr(product, field, value)
    write_audit_log(db, action='product.updated', current_user=current_user, entity_type='product', entity_id=product.id, metadata=data)
    db.commit()
    db.refresh(product)
    return product


@router.delete('/products/{product_id}')
def delete_product(product_id: int, hard: bool = False, db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_manager)):
    product = ensure_product(db, product_id, current_user.restaurant_id)
    if hard:
        db.delete(product)
        action = 'product.deleted'
    else:
        product.is_active = False
        product.is_available = False
        action = 'product.deactivated'
    write_audit_log(db, action=action, current_user=current_user, entity_type='product', entity_id=product.id)
    db.commit()
    return {'message': 'Product deleted' if hard else 'Product deactivated'}


@router.get('/options/groups', response_model=list[OptionGroupResponse])
def list_option_groups(product_id: int | None = None, db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_user)):
    stmt = (
        select(OptionGroup)
        .options(selectinload(OptionGroup.items))
        .where(OptionGroup.restaurant_id == current_user.restaurant_id)
        .order_by(OptionGroup.sort_order, OptionGroup.id)
    )
    if product_id:
        stmt = stmt.where(OptionGroup.product_id == product_id)
    return list(db.scalars(stmt))


@router.post('/options/groups', response_model=OptionGroupResponse)
def create_option_group(payload: OptionGroupCreate, db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_manager)):
    ensure_product(db, payload.product_id, current_user.restaurant_id)
    if payload.min_select > payload.max_select:
        raise HTTPException(status_code=400, detail='min_select cannot be greater than max_select')
    data = payload.model_dump(exclude={'items'})
    group = OptionGroup(restaurant_id=current_user.restaurant_id, **data)
    db.add(group)
    db.flush()
    for item in payload.items:
        db.add(OptionItem(option_group_id=group.id, **item.model_dump()))
    write_audit_log(db, action='option_group.created', current_user=current_user, entity_type='option_group', entity_id=group.id)
    db.commit()
    db.refresh(group)
    return db.scalar(select(OptionGroup).options(selectinload(OptionGroup.items)).where(OptionGroup.id == group.id))


@router.put('/options/groups/{group_id}', response_model=OptionGroupResponse)
def update_option_group(group_id: int, payload: OptionGroupUpdate, db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_manager)):
    group = ensure_group(db, group_id, current_user.restaurant_id)
    data = payload.model_dump(exclude_unset=True)
    min_select = data.get('min_select', group.min_select)
    max_select = data.get('max_select', group.max_select)
    if min_select > max_select:
        raise HTTPException(status_code=400, detail='min_select cannot be greater than max_select')
    for field, value in data.items():
        setattr(group, field, value)
    write_audit_log(db, action='option_group.updated', current_user=current_user, entity_type='option_group', entity_id=group.id, metadata=data)
    db.commit()
    return db.scalar(select(OptionGroup).options(selectinload(OptionGroup.items)).where(OptionGroup.id == group.id))


@router.delete('/options/groups/{group_id}')
def delete_option_group(group_id: int, hard: bool = False, db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_manager)):
    group = ensure_group(db, group_id, current_user.restaurant_id)
    if hard:
        db.delete(group)
        action = 'option_group.deleted'
    else:
        group.is_active = False
        action = 'option_group.deactivated'
    write_audit_log(db, action=action, current_user=current_user, entity_type='option_group', entity_id=group.id)
    db.commit()
    return {'message': 'Option group deleted' if hard else 'Option group deactivated'}


@router.post('/options/groups/{group_id}/items', response_model=OptionItemResponse)
def create_option_item(group_id: int, payload: OptionItemCreate, db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_manager)):
    group = ensure_group(db, group_id, current_user.restaurant_id)
    item = OptionItem(option_group_id=group.id, **payload.model_dump())
    db.add(item)
    db.flush()
    write_audit_log(db, action='option_item.created', current_user=current_user, entity_type='option_item', entity_id=item.id)
    db.commit()
    db.refresh(item)
    return item


@router.put('/options/items/{item_id}', response_model=OptionItemResponse)
def update_option_item(item_id: int, payload: OptionItemUpdate, db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_manager)):
    item = db.get(OptionItem, item_id)
    if not item:
        raise HTTPException(status_code=404, detail='Option item not found')
    group = ensure_group(db, item.option_group_id, current_user.restaurant_id)
    data = payload.model_dump(exclude_unset=True)
    for field, value in data.items():
        setattr(item, field, value)
    write_audit_log(db, action='option_item.updated', current_user=current_user, entity_type='option_item', entity_id=item.id, metadata=data)
    db.commit()
    db.refresh(item)
    return item


@router.delete('/options/items/{item_id}')
def delete_option_item(item_id: int, hard: bool = False, db: Session = Depends(get_db), current_user: User = Depends(require_restaurant_manager)):
    item = db.get(OptionItem, item_id)
    if not item:
        raise HTTPException(status_code=404, detail='Option item not found')
    ensure_group(db, item.option_group_id, current_user.restaurant_id)
    if hard:
        db.delete(item)
        action = 'option_item.deleted'
    else:
        item.is_active = False
        action = 'option_item.deactivated'
    write_audit_log(db, action=action, current_user=current_user, entity_type='option_item', entity_id=item.id)
    db.commit()
    return {'message': 'Option item deleted' if hard else 'Option item deactivated'}
