# Генератор карточек RANGE для недельной подготовки постов (1080×1350). Запуск: python3 weeks/<файл>.py
import subprocess, os, json, uuid
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__))
OUT = f'{D}/out'; os.makedirs(OUT, exist_ok=True)
FISH = '/Users/mag/Workspace/Project 1/fish_illustrations'
CH = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
CSS = '''@import url("https://fonts.googleapis.com/css2?family=Manrope:wght@600;800&display=swap");
*{box-sizing:border-box;margin:0;padding:0}
body{width:1080px;height:1350px;overflow:hidden;font-family:Manrope,Helvetica,sans-serif;color:#fff;position:relative}
.logo{position:absolute;left:72px;top:72px;height:72px}
.hex{position:absolute;clip-path:polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%)}
.tag{position:absolute;left:72px;font-weight:800;font-size:34px;letter-spacing:.1em;padding:14px 30px;border-radius:50px}
.h{position:absolute;left:72px;right:72px;font-weight:800;letter-spacing:-.03em;line-height:1.02}
.pill{position:absolute;right:72px;top:76px;font-weight:800;font-size:40px;background:#fff;padding:20px 36px;border-radius:60px}
.fish{position:absolute}
.t{position:absolute;left:72px;right:72px;font-weight:600;line-height:1.28}
'''
def crop(fish):
    src = f'{FISH}/{fish}.png'; dst = f'{OUT}/{fish}_c.png'
    if not os.path.exists(dst):
        im = Image.open(src).convert('RGBA'); im.crop(im.getbbox()).save(dst)
    return f'{fish}_c.png'
def card(name, bg, body):
    p = f'{OUT}/{name}.html'
    open(p, 'w').write(f'<!doctype html><meta charset=utf-8><style>{CSS}body{{background:{bg}}}</style>{body}')
    if not os.path.exists(f'{OUT}/logo_white.svg'): os.system(f'cp "{D}/logo_white.svg" "{OUT}/"')
    subprocess.run([CH,'--headless=new','--disable-gpu','--hide-scrollbars','--allow-file-access-from-files','--window-size=1080,1350','--virtual-time-budget=6000',f'--screenshot={OUT}/{name}.png',f'file://{p}'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=120)
    return f'{OUT}/{name}.png'
def use(fish):
    f = crop(fish)
    if not os.path.exists(f'{OUT}/{f}'): raise SystemExit(f)
    return f
def hexes(cols, x0, y0, W):
    H = W*.866; o = ''
    for dx, dy, c in cols:
        o += f'<div class="hex" style="left:{x0+dx*.75*W-W/2:.0f}px;top:{y0+dy*H-H/2:.0f}px;width:{W}px;height:{H:.0f}px;background:{c}"></div>'
    return o
HEAD = lambda ink='#fff', pillbg='#fff', pillc='#17181B': f'<img class=logo style="filter:{"brightness(0)" if ink=="#17181B" else "none"}" src=logo_white.svg><div class=pill style="background:{pillbg};color:{pillc}">catchrange.com</div>'

def fact(name, tag, h_lines, text, fish, rot=-6):
    f = use(fish)
    return card(name, 'linear-gradient(170deg,#0B2B45 0%,#0E4466 55%,#0A6E8C 100%)', HEAD(pillc='#0B2B45') +
      f'<div class=tag style="top:200px;background:#B5E254;color:#0B2B45">{tag}</div>'
      f'<div class=h style="top:290px;font-size:104px">{h_lines}</div>'
      f'<div class=t style="top:720px;font-size:40px">{text}</div>'
      f'<img class=fish src={f} style="width:936px;left:72px;top:900px;transform:rotate({rot}deg);filter:drop-shadow(0 20px 30px rgba(0,0,0,.35))">')
def myth(name, statement, fish, size=88):
    f = use(fish)
    return card(name, '#17181B', HEAD(pillc='#17181B') +
      '<div class=tag style="top:200px;background:#FC5200;color:#fff">ПРАВДА ИЛИ МИФ</div>'
      f'<div class=h style="top:290px;font-size:{size}px">{statement}</div>'
      '<div style="position:absolute;left:72px;right:72px;top:830px;display:flex;gap:28px">'
      '<div style="flex:1;height:240px;border-radius:40px;background:#B5E254;color:#17181B;font-weight:800;font-size:76px;display:flex;align-items:center;justify-content:center">ПРАВДА</div>'
      '<div style="flex:1;height:240px;border-radius:40px;background:#FC5200;color:#fff;font-weight:800;font-size:76px;display:flex;align-items:center;justify-content:center">МИФ</div></div>'
      '<div style="position:absolute;left:72px;top:1130px;font-weight:600;font-size:38px;line-height:1.3;opacity:.85">Пиши в комментариях.<br>Ответ завтра</div>'
      f'<img class=fish src={f} style="width:520px;right:72px;top:1120px">')
def guess(name, hints, fish):
    f = use(fish)
    hs = '<br>'.join(f'{"①②③④"[i]} {h}' for i, h in enumerate(hints))
    return card(name, '#B5E254', HEAD('#17181B', '#17181B', '#B5E254') +
      '<div class=tag style="top:200px;background:#17181B;color:#B5E254">УГАДАЙ РЫБУ</div>'
      '<div class=h style="top:290px;font-size:104px;color:#17181B">Что за рыба?</div>'
      f'<img class=fish src={f} style="width:936px;left:72px;top:450px;filter:brightness(0);opacity:.92">'
      f'<div style="position:absolute;left:72px;right:72px;top:830px;color:#17181B;font-weight:800;font-size:46px;line-height:1.45">{hs}</div>'
      '<div style="position:absolute;left:72px;bottom:72px;font-weight:800;font-size:44px;color:#17181B">Ответ пишите в комментариях</div>')
def answer(name, tag, h_lines, text, fish, light=False):
    f = use(fish)
    if light:
        return card(name, '#B5E254', HEAD('#17181B', '#17181B', '#B5E254') +
          f'<div class=tag style="top:200px;background:#17181B;color:#B5E254">{tag}</div>'
          f'<div class=h style="top:290px;font-size:120px;color:#17181B">{h_lines}</div>'
          f'<div class=t style="top:470px;font-weight:800;font-size:46px;color:#17181B">{text}</div>'
          f'<img class=fish src={f} style="width:936px;left:72px;top:800px;filter:drop-shadow(0 18px 24px rgba(0,0,0,.3))">')
    return card(name, 'linear-gradient(170deg,#17181B 0%,#2A1410 100%)', HEAD(pillc='#17181B') +
      f'<div class=tag style="top:200px;background:#B5E254;color:#17181B">{tag}</div>'
      f'<div class=h style="top:290px;font-size:104px">{h_lines}</div>'
      f'<div class=t style="top:620px;font-size:42px">{text}</div>'
      f'<img class=fish src={f} style="width:936px;height:400px;object-fit:contain;left:72px;top:890px;transform:rotate(-3deg);filter:drop-shadow(0 20px 30px rgba(0,0,0,.45))">')
def rare(name, num, line, fish, foot='Поймаешь свою редкую?'):
    f = use(fish)
    return card(name, 'linear-gradient(160deg,#2B1B5C 0%,#4B2A9A 60%,#7A4BE0 100%)', HEAD(pillc='#2B1B5C') +
      hexes([(0,0,'rgba(255,255,255,.10)'),(1,-.5,'rgba(255,255,255,.07)'),(1,.5,'rgba(255,255,255,.12)'),(0,1,'rgba(255,255,255,.07)')],900,420,420) +
      '<div class=tag style="top:200px;background:#FFD23F;color:#2B1B5C">РЕДКАЯ ДОБЫЧА</div>'
      f'<div class=h style="top:280px;font-size:200px;color:#FFD23F;line-height:.95">{num}</div>'
      f'<div class=h style="top:490px;font-size:66px">{line}</div>'
      f'<img class=fish src={f} style="width:780px;left:150px;top:690px;filter:drop-shadow(0 16px 24px rgba(0,0,0,.4))">'
      f'<div style="position:absolute;left:72px;bottom:72px;font-weight:800;font-size:44px">{foot}</div>')
def rare_photo(name, num, line, photo, foot='Поймаешь свою редкую?', pos='center'):
    """РЕДКАЯ ДОБЫЧА с настоящим фото улова (catches.photo_url). photo: путь к скачанному JPG/PNG. pos: object-position (что оставить в кадре).
    Владелец (07.12.2026): согласие игроков есть, не спрашивать. Перед этим проверь глазами, что на фото та самая рыба."""
    import shutil
    from PIL import ImageOps
    dst = f'{OUT}/{name}_photo.jpg'
    ImageOps.exif_transpose(Image.open(photo)).convert('RGB').save(dst, quality=92)
    return card(name, 'linear-gradient(160deg,#2B1B5C 0%,#4B2A9A 60%,#7A4BE0 100%)', HEAD(pillc='#2B1B5C') +
      '<div class=tag style="top:200px;background:#FFD23F;color:#2B1B5C">РЕДКАЯ ДОБЫЧА</div>'
      f'<div style="position:absolute;left:72px;top:285px;display:flex;align-items:center;gap:36px"><div style="font-weight:800;font-size:170px;color:#FFD23F;line-height:1">{num}</div>'
      f'<div style="font-weight:800;font-size:58px;line-height:1.08;letter-spacing:-.02em">{line}</div></div>'
      f'<img src={name}_photo.jpg style="position:absolute;left:72px;right:72px;width:936px;top:510px;height:680px;object-fit:cover;object-position:{pos};border-radius:40px;box-shadow:0 20px 40px rgba(0,0,0,.35)">'
      f'<div style="position:absolute;left:72px;bottom:60px;font-weight:800;font-size:44px">{foot}</div>')
def choose(name, title, a, b, foot='Пиши свой вариант в комментариях', bg='linear-gradient(170deg,#FC5200 0%,#C7430B 100%)'):
    return card(name, bg, HEAD(pillc='#C7430B') +
      '<div class=tag style="top:200px;background:rgba(255,255,255,.22);color:#fff">ВЫБЕРИ ОДНО</div>'
      f'<div class=h style="top:290px;font-size:112px">{title}</div>'
      '<div style="position:absolute;left:72px;right:72px;top:640px;display:flex;flex-direction:column;gap:28px">'
      f'<div style="background:#fff;color:#17181B;border-radius:40px;padding:36px 44px"><div style="font-weight:800;font-size:80px">{a[0]}</div><div style="font-weight:600;font-size:40px;opacity:.7">{a[1]}</div></div>'
      f'<div style="background:#17181B;color:#fff;border-radius:40px;padding:36px 44px"><div style="font-weight:800;font-size:80px">{b[0]}</div><div style="font-weight:600;font-size:40px;opacity:.7">{b[1]}</div></div></div>'
      f'<div style="position:absolute;left:72px;bottom:72px;font-weight:800;font-size:44px">{foot}</div>')
def rows(name, tag, title, items, foot='', bg='linear-gradient(170deg,#0B1030 0%,#1B2A6B 100%)', accent='#4CC9F0'):
    # Один акцент на карточку (владелец 07.12.2026): плашка и выделенные числа одного цвета, без третьего.
    rh = ''.join(f'<div style="display:flex;align-items:baseline;gap:32px;height:150px"><div style="font-weight:800;font-size:104px;width:330px;flex:none;white-space:nowrap;color:{accent if i==0 else "#fff"}">{n}</div><div style="font-weight:700;font-size:44px;flex:1">{l}</div></div>' for i,(n,l) in enumerate(items))
    return card(name, bg, HEAD(pillc='#0B1030') +
      f'<div class=tag style="top:200px;background:{accent};color:#0B1030">{tag}</div>'
      f'<div class=h style="top:290px;font-size:96px">{title}</div>'
      f'<div style="position:absolute;left:72px;right:72px;top:560px">{rh}</div>'
      f'<div style="position:absolute;left:72px;bottom:72px;font-weight:600;font-size:38px;opacity:.85">{foot}</div>')

# ---- викторины и игры (с 07.12.2026) ----
def who(name, clues, options):
    """КТО Я? Загадка от лица рыбы: 3 подсказки и 3 варианта (А/Б/В), ответ завтра карточкой answer.
    Без силуэта и картинки рыбы (владелец: силуэт сразу выдаёт ответ)."""
    cl = ''.join(f'<div style="margin-bottom:26px">«{c}»</div>' for c in clues)
    op = ''.join(f'<div style="flex:1;background:#fff;color:#0B2B45;border-radius:36px;padding:26px 0;text-align:center"><div style="font-size:34px;opacity:.55">{"АБВ"[i]}</div><div style="font-size:44px">{o}</div></div>' for i, o in enumerate(options))
    return card(name, 'linear-gradient(170deg,#0E4466 0%,#0A6E8C 100%)', HEAD(pillc='#0E4466') +
      '<div class=tag style="top:200px;background:#FFD23F;color:#0B2B45">КТО Я?</div>'
      f'<div class=t style="top:340px;font-size:58px;font-weight:800;line-height:1.22">{cl}</div>'
      f'<div style="position:absolute;left:72px;right:72px;top:930px;display:flex;gap:20px;font-weight:800">{op}</div>'
      '<div style="position:absolute;left:72px;bottom:72px;font-weight:800;font-size:44px">Пиши букву в комментариях. Ответ завтра</div>')
def zoom(name, fish, x=50, y=50, scale=6.0, hint='Угадаешь по кадру?'):
    """ПО КАДРУ: в круге сильно увеличенный фрагмент рыбы (чешуя, узор, край плавника). x/y — точка фрагмента в % картинки, scale — увеличение 5–7 (сильнее мыльно: картинки рыб ~900 px).
    Ответ завтра карточкой answer. Проверь глазами: в круге только кусочек (без целой головы, глаза с мордой или целого плавника —
    по ним рыбу видно сразу, владелец просил так не делать), но и не пустой фон."""
    f = use(fish)
    w, h = Image.open(f'{OUT}/{f}').size
    R = 560  # круг; по центру между заголовком и нижней строкой, с воздухом вокруг
    W_ = R * scale
    return card(name, '#17181B', HEAD(pillc='#17181B') +
      '<div class=tag style="top:200px;background:#B5E254;color:#17181B">ПО КАДРУ</div>'
      f'<div class=h style="top:290px;font-size:96px">{hint}</div>'
      f'<div style="position:absolute;left:{(1080 - R) // 2}px;top:600px;width:{R}px;height:{R}px;border-radius:50%;overflow:hidden;background:#fff;box-shadow:0 0 0 12px #B5E254">'
      f'<img src={f} style="position:absolute;width:{W_:.0f}px;left:{R / 2 - W_ * x / 100:.0f}px;top:{R / 2 - W_ * h / w * y / 100:.0f}px"></div>'
      '<div style="position:absolute;left:72px;bottom:72px;font-weight:800;font-size:40px">Пиши в комментариях. Ответ завтра</div>')
def versus(name, title, a, b, foot='Как думаешь? Ответ завтра'):
    """КТО КОГО: две рыбы друг против друга (кто тяжелее, кого ловят чаще). a, b: (подпись, рыба). Ответ с числами из базы завтра карточкой rows или answer.
    Рыбы одна под другой, VS ровно по центру между ними."""
    def one(label, fish):
        return (f'<div style="display:flex;flex-direction:column;align-items:center;gap:6px">'
                f'<img src={use(fish)} style="height:210px;max-width:860px;object-fit:contain;filter:drop-shadow(0 14px 20px rgba(0,0,0,.35))">'
                f'<div style="font-weight:800;font-size:56px">{label}</div></div>')
    return card(name, 'linear-gradient(170deg,#FC5200 0%,#C7430B 100%)', HEAD(pillc='#C7430B') +
      '<div class=tag style="top:200px;background:#17181B;color:#fff">КТО КОГО</div>'
      f'<div class=h style="top:290px;font-size:96px">{title}</div>'
      '<div style="position:absolute;left:72px;right:72px;top:450px;bottom:150px;display:flex;flex-direction:column;align-items:center;justify-content:space-between">'
      + one(*a) +
      '<div style="width:120px;height:120px;flex:none;border-radius:50%;background:#17181B;font-weight:800;font-size:50px;display:flex;align-items:center;justify-content:center">VS</div>'
      + one(*b) + '</div>'
      f'<div style="position:absolute;left:72px;bottom:60px;font-weight:800;font-size:40px">{foot}</div>')
def you_are(name, title, pairs, foot='Отметь друга, пусть узнает свою'):
    """КАКАЯ ТЫ РЫБА: шуточная таблица (месяц рождения → рыба и черта характера). pairs: 12 пар (ключ, текст).
    Не факт, а игра: пост зовёт написать свою рыбу в комментариях и отметить друга."""
    cells = ''.join(f'<div style="background:rgba(255,255,255,.12);border-radius:28px;padding:18px 22px"><div style="font-size:28px;opacity:.7">{k}</div><div style="font-size:36px;line-height:1.15">{v}</div></div>' for k, v in pairs)
    return card(name, 'linear-gradient(160deg,#2B1B5C 0%,#4B2A9A 60%,#7A4BE0 100%)', HEAD(pillc='#2B1B5C') +
      '<div class=tag style="top:200px;background:#FFD23F;color:#2B1B5C">КАКАЯ ТЫ РЫБА</div>'
      f'<div class=h style="top:290px;font-size:84px">{title}</div>'
      f'<div style="position:absolute;left:72px;right:72px;top:470px;display:grid;grid-template-columns:1fr 1fr 1fr;gap:18px;font-weight:800">{cells}</div>'
      f'<div style="position:absolute;left:72px;bottom:60px;font-weight:800;font-size:40px">{foot}</div>')

# ---- сборка недели ----
SLOTS = {  # (платформа, слот): время UTC (Батуми = UTC+4)
 ('facebook',1):'07:00', ('instagram',1):'08:00', ('threads',1):'08:30',
 ('telegram',0):'07:00', ('telegram',1):'14:00',  # 0: утро в Telegram с 17.12.2026
 ('facebook',2):'14:00', ('instagram',2):'15:00', ('threads',2):'16:00',
 ('facebook',3):'17:00', ('instagram',3):'17:30', ('threads',3):'18:00', ('telegram',3):'17:00',  # 3: новогодние допы 22–30.12
 ('facebook','ny'):'20:00', ('instagram','ny'):'20:00', ('threads','ny'):'20:00', ('telegram','ny'):'20:00'}  # 'ny': 31.12 20:00 UTC = полночь в Батуми
class Week:
    def __init__(s): s.rows = []; s.cards = {}
    def add_card(s, key, path): s.cards[key] = path
    def post(s, date, platform, slot, body, card=None, ka=None, ru=None, tags=''):
        """card: ключ карточки; ka/ru: для facebook (грузинский текст в captions.facebook, русский в facebook_ru)."""
        cap = {}
        if platform == 'instagram': cap = {'instagram': body}
        if platform == 'facebook' and ka: cap = {'facebook': ka, 'facebook_ru': ru or body}  # с 07.12.2026 ka=None: Facebook по-русски (body)
        s.rows.append(dict(date=date, platform=platform, slot=slot, body=body, card=card, captions=cap))
    def write(s, title):
        for r in s.rows:
            r['at'] = f"{r['date']} {SLOTS[(r['platform'], r['slot'])]}:00+00"
            r['key'] = str(uuid.uuid4())
        json.dump(dict(rows=s.rows, cards={k: v for k, v in s.cards.items()}), open(f'{OUT}/{title}.json','w'), ensure_ascii=False, indent=1)
        q = lambda x: "'" + str(x).replace("'", "''") + "'"
        sql = []
        for r in s.rows:
            cap = dict(r['captions'])
            local = r['card'] and not str(s.cards[r['card']]).startswith('http')
            if local: cap['_edit_key'] = r['key']; cap['_working'] = 'week'
            media = [] if not r['card'] or local else [dict(url=s.cards[r['card']], type='photo')]
            sql.append(f"insert into public.social_posts(platforms,kind,scheduled_at,status,body,captions,media) values (array[{q(r['platform'])}],'post',{q(r['at'])},{q('changes' if local else 'draft')},{q(r['body'])},{q(json.dumps(cap, ensure_ascii=False))}::jsonb,{q(json.dumps(media))}::jsonb);")
        open(f'{OUT}/{title}.sql','w').write('\n'.join(sql))
        print(len(s.rows), 'постов,', len(s.cards), 'карточек →', f'{OUT}/{title}.sql')
