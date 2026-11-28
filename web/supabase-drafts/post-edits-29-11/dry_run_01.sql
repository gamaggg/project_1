do $$
declare r text[];
begin
  update storage.buckets set allowed_mime_types = array['video/mp4','video/quicktime','video/webm','image/png','image/jpeg'] where id = 'social-videos';
  select allowed_mime_types into r from storage.buckets where id = 'social-videos';
  raise exception 'DRY RUN OK: %', r;
end $$;
