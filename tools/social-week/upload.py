# После вставки строк (status=changes) в базу: python3 upload.py <week.json> <id-map.json>
# id-map.json: [{"id":N,"key":"<_edit_key>"}...] — результат select id, captions->>'_edit_key' из базы. Печатает SQL для финиша.
import json, sys, subprocess, os
D = os.path.dirname(os.path.abspath(__file__))
w = json.load(open(sys.argv[1])); ids = {m['pl']+'|'+m['at'][:16]: m['id'] for m in json.load(open(sys.argv[2]))}  # pl: платформа, at: время UTC 'YYYY-MM-DD HH:MM'
urls = {}; sql = []
for r in w['rows']:
    if not r['card'] or str(w['cards'][r['card']]).startswith('http'): continue
    pid = ids[r['platform']+'|'+r['at'][:16]]
    if r['card'] not in urls:
        s = json.loads(subprocess.check_output(['curl','-s',f"https://catchrange.com/api/social-bot/post-slot?post={pid}&t={r['key']}"]))
        subprocess.check_call(['curl','-sS','-o','/dev/null','-X','PUT',s['url'],'-H','Content-Type: image/png','-H','x-upsert: true','--data-binary',f"@{w['cards'][r['card']]}"])
        urls[r['card']] = 'https://yhgdcdkfkerzuhnzjzrz.supabase.co/storage/v1/object/public/social-videos/' + s['path']
    sql.append(f"update public.social_posts set status='draft', media='[{{\"url\":\"{urls[r['card']]}\",\"type\":\"photo\"}}]'::jsonb, captions=captions-'_edit_key'-'_working', updated_at=now() where id={pid} and status='changes';")
open(f"{D}/out/finish.sql",'w').write('\n'.join(sql)); print(len(sql),'→ out/finish.sql')
