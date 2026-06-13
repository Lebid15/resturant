# Orders Sidebar Status Navigation

تم تعديل السايدبار ليحتوي على روابط مباشرة لفلاتر الطلبات التشغيلية:

- طلبات جديدة
- طلبات قيد التجهيز
- طلبات جاهزة
- طلبات مسلمة
- كل الطلبات

كل رابط يفتح صفحة الطلبات مع فلتر الحالة المناسب عبر query parameter:

```txt
/restaurant/orders?status=new
/restaurant/orders?status=preparing
/restaurant/orders?status=ready
/restaurant/orders?status=delivered
/restaurant/orders?status=all
```

صفحة الطلبات تقرأ الحالة من الرابط مباشرة، وعند تغيير الفلتر من داخل الصفحة يتم تحديث الرابط أيضاً حتى يبقى السايدبار والصفحة متزامنين.

سياسة العرض ما زالت تعتمد على ترتيب التشغيل:

1. جديد
2. قيد التجهيز
3. جاهز
4. تم التسليم
5. ملغية

وداخل كل حالة يتم ترتيب الطلبات من الأقدم إلى الأحدث.
