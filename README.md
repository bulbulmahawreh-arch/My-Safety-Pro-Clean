# My Safety Pro Final

نسخة منظمة وموحدة بالكامل بدون مجلدات متداخلة أو ملفات نسخ احتياطية زائدة.

## خطوات التشغيل السريعة
1. انقل مجلد `My-Safety-Pro-Final` إلى سطح المكتب (بعد إزالة المجلد القديم إذا رغبت).
2. افتح PowerShell داخل مجلد `My-Safety-Pro-Final` ونفّذ:
   ```powershell
   Remove-Item -Recurse -Force .next,node_modules -ErrorAction SilentlyContinue
   npm install
   npm run dev
   ```
3. افتح المتصفح على `http://localhost:3000` واضغط `Ctrl + Shift + R`.
