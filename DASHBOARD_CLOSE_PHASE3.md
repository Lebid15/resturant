# Dashboard Close Phase 3 — Reports, Analytics, Orders Closing

هذه المرحلة تغلق جزء التقارير والإحصائيات والطلبات داخل لوحة صاحب المطعم.

## Backend

تم توسيع مسارات التقارير:

- `GET /api/v1/restaurant/reports/summary`
- `GET /api/v1/restaurant/reports/sales`
- `GET /api/v1/restaurant/reports/top-products`
- `GET /api/v1/restaurant/reports/categories`
- `GET /api/v1/restaurant/reports/hourly`
- `GET /api/v1/restaurant/reports/daily`
- `GET /api/v1/restaurant/reports/orders-export`

كل التقارير مربوطة بالمطعم الحالي فقط عبر `restaurant_id` من المستخدم المسجل، ولا تعتمد على حسابات مؤقتة من الواجهة.

## Frontend

تم تحديث الصفحات التالية:

- `/restaurant/reports`
  - تقرير مبيعات مركزي من الباكند.
  - فلترة حسب الفترة.
  - تحليل حالات الطلبات.
  - أفضل الطاولات بالمبيعات.
  - الأصناف الأكثر مبيعاً.
  - مبيعات الأقسام.
  - آخر الطلبات ضمن التقرير.
  - تصدير CSV.
  - طباعة التقرير / حفظ PDF من المتصفح.

- `/restaurant/analytics`
  - ساعات الذروة.
  - المبيعات اليومية.
  - الأصناف الأكثر طلباً.
  - الأقسام الأعلى مبيعاً.
  - مؤشرات جاهزية المنيو التقنية داخل صفحة الإحصائيات فقط.

- `/restaurant/orders`
  - نافذة تفاصيل كاملة للطلب.
  - عرض الإضافات والملاحظات.
  - سجل حالات الطلب.
  - طباعة فاتورة PDF.
  - طباعة تذكرة مطبخ بدون أسعار.

## Notes

- الأرقام تمر عبر `formatNumber`, `formatMoney`, `formatDate`, `formatTime`.
- التقارير الجديدة تعتمد على الباكند وتراعي إلغاء الطلبات  عند احتساب المبيعات.
- لا توجد مكتبات رسومية خارجية، حتى يبقى المشروع خفيف ومستقر.
