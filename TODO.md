# FleetIQ - TODO

## Goal
تجهيز خط تصنيف المركبات + جعل السستيم قابل للتشغيل بدون مفاجآت.

## Steps
- [ ] 1) (تم) فهم الملفات ذات العلاقة وسلسلة dependency
- [x] 2) إنشاء `backend/scripts/validate-system.js` للتحقق المسبق قبل أي seed
- [x] 3) تحديث `backend/package.json` بإضافة scripts:
  - [ ] `npm run validate`
  - [ ] `npm run seed:categories`
- [x] 4) (اختياري) إضافة script شامل `seed:all`
- [x] 5) تشغيل `validate-system.js` والتأكد
- [x] 6) تشغيل `npm run seed:categories` للتأكد من chain

