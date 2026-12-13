-- مجلد تخزين خاص لصور الإنذارات: بلا أي سياسة => لا يصل إليه إلا مفتاح الخادم (دالة cg-api).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cg-alert-images', 'cg-alert-images', false, 2097152, array['image/jpeg'])
on conflict (id) do nothing;
