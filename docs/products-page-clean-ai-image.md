# Products Page Clean Close

This update simplifies the restaurant products/items page for actual restaurant operation.

## Removed from the UI

- Item card preview section.
- English item name field.
- English item description field.
- SKU/item code field.
- Calories field.
- Tags field.
- Allergens field.
- Missing English readiness counter.

The backend schema still supports these fields for future expansion, but the restaurant owner dashboard no longer asks for them.

## Kept in the UI

- Category.
- Arabic item name.
- Arabic description.
- Item image upload.
- Price.
- Discount price.
- Preparation time.
- Sort order.
- Availability.
- Visibility.
- Featured item.

## Added

- AI image generation for an existing product:
  - Reads the item name.
  - Reads the item category.
  - Reads the Arabic description.
  - Reads option groups/add-ons when available.
  - Generates a premium food/drink image and saves it as the product image.

Backend endpoint:

```txt
POST /api/v1/restaurant/products/{product_id}/generate-image
```

Frontend service:

```txt
generateProductImage(id)
```

Required backend environment variables:

```env
OPENAI_API_KEY=your_api_key_here
OPENAI_IMAGE_MODEL=gpt-image-1
OPENAI_IMAGE_SIZE=1024x1024
```
