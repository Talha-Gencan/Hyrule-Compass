"""Hidden quest goals (this fork). Some side and shrine quests only pin the person to report to (or nothing at all),
like the riddle of "Misko, the Great Bandit". The game itself knows where the goal is: a LinkTagAnd/Or placed
there sets the quest's flag when you get there (the step's own flag, or another flag of the quest, such as
MinamihateeluMini_touzoku_FindTreasure at the bandit's cave). Each step whose pins are only the quest giver (or
none) gets `hidden`: [[x, y, z], ...] where those flags are set, more than 150 m from every pin; a quest's other
flags go to the quest itself (`hidden` on the quest, shown at any step). One or two places at most: more means the
flag is set all over and says nothing about where to go.
"""
import math
import zlib

FAR = 150      # m from every pin and from the giver
SAME = 80      # m: one place
SKIP = ('_Activated', '_Ready', '_Finish', '_Finished')
CATEGORIES = ('side_quest', 'shrine')


def _d(a, b):
    return math.hypot(a[0] - b[0], a[2] - b[2])


def _places(ts, ref):
    out = []
    for t in ts:
        if all(_d(t, r) > FAR for r in ref) and all(_d(t, c) > SAME for c in out):
            out.append(t)
    return [[round(c[0], 1), round(c[1], 1), round(c[2], 1)] for c in out]


def add_hidden_goals(quests, objs):
    by_name = {}
    for o in objs:
        f = (o.get('!Parameters') or {}).get('SaveFlag')
        if isinstance(f, str) and f and o['UnitConfigName'] in ('LinkTagAnd', 'LinkTagOr') and 'Translate' in o:
            by_name.setdefault(f, []).append(o['Translate'])
    by_hash = {zlib.crc32(n.encode('utf-8')): ts for n, ts in by_name.items()}
    n = 0
    for q in quests:
        if q['category'] not in CATEGORIES:
            continue
        start = (q.get('start') or {}).get('points') or []
        step_flags = {s.get('flag') for s in q['steps']}
        for s in q['steps'][1:]:
            pins = s['points']
            if pins and not all(any(_d(p, r) < 60 for r in start) for p in pins):
                continue   # the step already pins its goal
            c = _places(by_hash.get(s.get('flag'), []), pins + start)
            if 0 < len(c) <= 2:
                s['hidden'] = c
                n += 1
        other = [t for name, ts in by_name.items() if name.startswith(q['id'] + '_') and not name.endswith(SKIP)
                 and zlib.crc32(name.encode('utf-8')) not in step_flags for t in ts]
        c = _places(other, start + [p for s in q['steps'] for p in s['points']])
        if 0 < len(c) <= 2:
            q['hidden'] = c
            n += 1
    return n
