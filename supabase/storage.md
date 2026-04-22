# Supabase Storage buckets

Create these buckets in the Supabase dashboard (Storage → New bucket) after running migration 0001.

## `avatars` — public
- Purpose: profile pictures.
- Public: **yes** (read). Uploads restricted to own folder.
- Policies (SQL → Storage policies):

```sql
create policy "avatars read"
  on storage.objects for select
  using (bucket_id = 'avatars');

create policy "avatars write own"
  on storage.objects for insert
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "avatars update own"
  on storage.objects for update
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
```

## `progress-photos` — private
- Purpose: body progress photos; visible only to owner.
- Public: **no**.

```sql
create policy "progress_photos own read"
  on storage.objects for select
  using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "progress_photos own write"
  on storage.objects for insert
  with check (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "progress_photos own delete"
  on storage.objects for delete
  using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text);
```

## `post-images` — public read
- Purpose: images attached to social posts.
- Public: **yes** (read). RLS on `posts` table handles feed-level visibility.

```sql
create policy "post_images read"
  on storage.objects for select
  using (bucket_id = 'post-images');

create policy "post_images write own"
  on storage.objects for insert
  with check (bucket_id = 'post-images' and (storage.foldername(name))[1] = auth.uid()::text);
```

File path convention for all buckets: `{auth.uid()}/{uuid}.{ext}`
