"""This fork's extra map layers, read from the game files like everything in build_mapdata.py:

- memories: the 13 spots of the Captured Memories quest (RememberTag actors), with the album photo of each
  (UI/Album/pict_NNN.jpg, copied next to the map data) and the save flag that says it was recalled
- zora_monuments: the 10 stone monuments of the Zora Stone Monuments side quest (FldObj_RockZoraRelief_A_M_NN_ma),
  numbered, with their titles and the ZoraRelief_Check_NN flag set when one is read
- tech_labs: the Ancient Tech Labs of Hateno and Akkala (not tracked: places to use)
- horse_gods: Malanya, the Horse God (not tracked)
"""
import re
import shutil
import zlib
from pathlib import Path

# Captured Memories: the place each album photo shows (gamedata's MemoryPhotoSaveLocationName/DistrictName,
# read from the flag list) decides which spot is which photo. For the three photos with only a region, the spot is
# the one left in that region (rough centres of Eldin Canyon, West Necluda and Hyrule Field, in map units).
REGION_HINT = {'MapArea_EldinCanyon': (1500, -1500), 'MapArea_WestHateru': (300, 1900),
               'MapArea_CentralHyrule': (600, 300)}
# Recalled: Event/RememberTag.sbeventpack plays Demo309_2 at entry Demo<126+N>_309 for photo N and then sets
# IsPlayed_Demo<126+N>_0 (Demo138: the 13th memory). IsGet_MemoryPhoto_NNN only says the photo is in the album.
MEMORY_FLAG = 'IsPlayed_Demo{}_0'
FIRST_DEMO = 126
LAST_DEMO = 138


def crc(name):
    return zlib.crc32(name.encode('utf-8'))


def pos(t):
    if isinstance(t, dict):
        t = (t['X'], t['Y'], t['Z'])
    return {'x': round(t[0], 2), 'y': round(t[1], 2), 'z': round(t[2], 2)}


def _d2(a, b):
    return (a[0] - b[0]) ** 2 + (a[-1] - b[-1]) ** 2


def _xz(t):
    if isinstance(t, dict):
        return (t['X'], t['Z'])
    return (t[0], t[2])


def place_positions(rf, static):
    """{MessageID: (x, z)} of every named place: the map's markers and pointers and the place names of
    Map/MainField/Location.smubin."""
    import gamefiles
    out = {}
    for m in static.get('LocationMarker', []) + static.get('LocationPointer', []):
        if m.get('MessageID') and 'Translate' in m:
            out.setdefault(m['MessageID'], _xz(m['Translate']))
    try:
        boot = rf.pack('Pack/Bootup.pack', dlc=False)
        for m in gamefiles.byml(gamefiles.yaz0(boot['Map/MainField/Location.smubin'])):
            if m.get('MessageID') and 'Translate' in m:
                out.setdefault(m['MessageID'], _xz(m['Translate']))
    except (KeyError, OSError, ValueError):
        pass
    return out


def _flag_values(flags_full, name):
    e = flags_full.get(name)
    if not e:
        return []
    v = e.get('InitValue')
    if isinstance(v, list) and v and isinstance(v[0], dict):
        v = v[0].get('Values')
    return v if isinstance(v, list) else []


def memories(rf, objs, static, places, flags_full, out_dir, log):
    tags = [o for o in objs if o['UnitConfigName'] == 'RememberTag' and 'Translate' in o]
    if not tags:
        return []
    # the 13th spot: created by the LinkTag that waits for PictureMemory_Last1 (after the twelve)
    by_hash = {o.get('HashId'): o for o in objs}
    last = set()
    for o in objs:
        if (o.get('!Parameters') or {}).get('SaveFlag') == 'PictureMemory_Last1':
            for link in o.get('LinksToObj') or ():
                d = by_hash.get(link.get('DestUnitHashId'))
                if d and d['UnitConfigName'] == 'RememberTag':
                    last.add(d['HashId'])
    names = _flag_values(flags_full, 'MemoryPhotoSaveLocationName')
    districts = _flag_values(flags_full, 'MemoryPhotoSaveDistrictName')
    n = max(len(names), len(districts))
    where = place_positions(rf, static)
    free = [o for o in tags if o['HashId'] not in last]
    photo_of = {}
    # photos named after a place first (nearest spot), then the ones with only a region
    order = sorted(range(n), key=lambda i: 0 if i < len(names) and names[i] in where else 1)
    for i in order:
        if not free:
            break
        name = names[i] if i < len(names) else ''
        anchor = where.get(name) or REGION_HINT.get(districts[i] if i < len(districts) else '')
        if anchor is None:
            continue
        best = min(free, key=lambda o: _d2(_xz(o['Translate']), anchor))
        free.remove(best)
        photo_of[best['HashId']] = i
    out = []
    album = Path(out_dir) / 'memories'
    for o in tags:
        i = photo_of.get(o['HashId'])
        if o['HashId'] in last:
            entry = {'display_name': 'The final memory', 'number': 13, 'photo': None,
                     'completion_hash': crc(MEMORY_FLAG.format(LAST_DEMO)), 'last': True}
        elif i is None:
            continue
        else:
            place = names[i] if i < len(names) else ''
            region = districts[i] if i < len(districts) else ''
            entry = {'display_name': places.get(place) or places.get(region) or f'Memory {i + 1}', 'number': i + 1,
                     'photo': i, 'completion_hash': crc(MEMORY_FLAG.format(FIRST_DEMO + i))
                     if MEMORY_FLAG.format(FIRST_DEMO + i) in flags_full else None}
        entry['position'] = pos(o['Translate'])
        out.append(entry)
    out.sort(key=lambda e: e['number'])
    # the album photos, for the popups
    copied = 0
    for e in out:
        if e['photo'] is None:
            continue
        rel = f"UI/Album/pict_{e['photo']:03d}.jpg"
        p = rf.path(rel, dlc=False)
        if p:
            album.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(p, album / f"pict_{e['photo']:03d}.jpg")
            copied += 1
        else:
            e['photo'] = None
    log(f'map data: {len(out)} memory spots, {copied} album photos')
    return out


def zora_monuments(objs, text, flags_full):
    msgs = text('EventFlowMsg/FldObj_RockZoraRelief_A_M_01_ma')
    out = []
    for o in objs:
        m = re.fullmatch(r'FldObj_RockZoraRelief_A_M_(\d\d)_ma', o['UnitConfigName'])
        if not m or 'Translate' not in o:
            continue
        n = int(m.group(1))
        flag = f'ZoraRelief_Check_{n:02d}'
        title = (msgs.get(f'Talk_ZoraRelief_Mess_{n:02d}') or '').split('\n', 1)[0].strip()
        out.append({'display_name': title or f'Stone Monument {n}', 'number': n, 'position': pos(o['Translate']),
                    'completion_hash': crc(flag) if flag in flags_full else None})
    out.sort(key=lambda e: e['number'])
    return out


def tech_labs(objs, static, places):
    labs = [m for m in static.get('LocationMarker', []) if m.get('Icon') == 'Labo']
    out = []
    for o in objs:
        if re.fullmatch(r'TwnObj_AncientCivilLabo_[A-Z]_01', o['UnitConfigName']) and 'Translate' in o:
            t = _xz(o['Translate'])
            m = min(labs, key=lambda m: _d2(_xz(m['Translate']), t)) if labs else None
            out.append({'display_name': places.get(m['MessageID']) if m else 'Ancient Tech Lab',
                        'position': pos(o['Translate'])})
    return out


def horse_gods(objs, actors):
    return [{'display_name': actors.get(f"{o['UnitConfigName']}_Name") or 'Malanya',
             'subtitle': 'Revives a horse that died', 'position': pos(o['Translate'])}
            for o in objs if re.fullmatch(r'HorseGod\d+', o['UnitConfigName']) and 'Translate' in o]


def build(rf, objs, static, text, flags, out, log=print):
    """The extra layers for map_data.json. `flags`: {name: kind} of build_mapdata.game_flags; the full entries
    (with their initial values) are read again here for the memory photos' places."""
    import gamefiles
    flags_full = {}
    try:
        boot = rf.pack('Pack/Bootup.pack', dlc=False)
        for data in gamefiles.sarc(boot['GameData/gamedata.ssarc']).values():
            for lst in gamefiles.byml(data).values():
                for e in lst:
                    flags_full[e['DataName']] = e
    except (KeyError, OSError, ValueError):
        flags_full = {k: {} for k in flags}
    places = text('StaticMsg/LocationMarker')
    actors = text.actors()
    extra = {}
    for key, fn in (('memories', lambda: memories(rf, objs, static, places, flags_full, Path(out).parent, log)),
                    ('zora_monuments', lambda: zora_monuments(objs, text, flags_full)),
                    ('tech_labs', lambda: tech_labs(objs, static, places)),
                    ('horse_gods', lambda: horse_gods(objs, actors))):
        try:
            extra[key] = fn()
        except Exception as e:   # one layer failing never stops the map
            log(f'map data: {key} skipped ({type(e).__name__}: {e})')
            extra[key] = []
    return extra
