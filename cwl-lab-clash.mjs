// Simulierte Clash-Antworten für den Simulationsclan – NUR im TEST-Bundle (scripts/staging/build.cjs), nie auf LIVE.
// TEST hat weder die CWL-Dienste noch einen Clash-Schlüssel. Hier entstehen aus der gespeicherten Simulation
// (Gruppen- und Aufstellungsarchiv, Planerprofil) Antworten im Format der Clash-API; ausgewertet werden sie mit der
// unveränderten Statuslogik des Servers (cwl-lab-cwl-status.mjs ist beim Build aus coc-cwl-status kopiert). So laufen
// Plan, Live-Ansicht, Angriffsstatus und strategischer Planer über ihre regulären Wege. Kein echter Abruf, kein Schreiben.
const ALPHA = "0289PYLQGRJCUV";
const HOUR = 3600_000;
export const isSimTag = t => /^#2PP[0289PYLQGRJCUV]$/.test(String(t || ""));
const clashTime = ms => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, ".000Z");
const warTag = (day, i) => "#8PP" + ALPHA[day] + (i ? ALPHA[i] : "");
// Gleiche Position, gleiches Rathaus: so entstehen vergleichbare Angriffe für die Gegner-Einschätzung.
const townHall = i => 12 + (i % 6);
// Feste, gültige Spieler-Tags der simulierten Gegner (je Clan eigener Bereich).
const foeTag = (clan, i) => "#8" + ALPHA[clan] + ALPHA[Math.floor(i / ALPHA.length)] + ALPHA[i % ALPHA.length] + "Y";
const foeMembers = (clan, count) => Array.from({ length: count }, (_, i) => ({ tag: foeTag(clan, i), name: `Gegner ${clan}-${i + 1}`, townHallLevel: townHall(i) }));

/** Verteilt eine Kriegssumme (Angriffe, Sterne) auf die ersten Angreifer; jeder greift ein eigenes Ziel an. */
function spread(attackers, targets, attacks, stars) {
  const n = Math.max(0, Math.min(attacks ?? 0, attackers.length));
  let left = Math.max(0, Math.min(stars ?? 0, n * 3));
  return attackers.map((m, i) => {
    if (i >= n) return [];
    const s = Math.min(3, Math.ceil(left / (n - i)));
    left -= s;
    return [{ attackerTag: m.tag, defenderTag: targets[i % targets.length].tag, stars: s, destructionPercentage: s === 3 ? 100 : 25 + s * 25 }];
  });
}
const sideOf = (info, roster, attacks) => {
  const members = roster.map((m, i) => ({ tag: m.tag, name: m.name, townhallLevel: m.townHallLevel, mapPosition: i + 1, attacks: attacks[i] || [] }));
  const all = members.flatMap(m => m.attacks);
  return {
    tag: info.tag, name: info.name, clanLevel: 10, badgeUrls: {},
    stars: all.reduce((s, a) => s + a.stars, 0), attacks: all.length,
    destructionPercentage: roster.length ? Math.round(all.reduce((s, a) => s + a.destructionPercentage, 0) / roster.length * 100) / 100 : 0,
    members,
  };
};

/**
 * @param {{clanTag:string, group:object|null, lineups:Array, members:Array, now:number}} w
 * @returns {(path:string)=>object|null} Antwort je API-Pfad; null = 404.
 */
export function simUpstream({ clanTag, group, lineups = [], members = [], now }) {
  const rows = new Map(lineups.filter(r => r.season === group?.season).map(r => [r.day, r]));
  const last = Math.max(0, ...rows.keys());
  if (!group || !last || !Array.isArray(group.clans) || group.clans.length !== 8) {
    return path => path.endsWith("/currentwar") ? { state: "notInWar" } : null;
  }
  const running = rows.get(last).state === "inWar";
  const next = last < 7 ? last + 1 : 0;                       // der folgende Tag ist wie in Clash in der Vorbereitung
  const endLast = running ? now + 9 * HOUR : now - HOUR;
  const nextStart = running ? endLast : now + 6 * HOUR;
  const clans = group.clans.map(c => ({ tag: c.tag, name: c.name }));
  const own = members.filter(m => m.playerTag).map(m => ({ tag: m.playerTag, name: m.name, townHallLevel: m.townHall ?? null }));
  const size = rows.get(last).team_size;
  const rosters = clans.map((c, i) => c.tag === clanTag ? own : foeMembers(i, size + 3));

  // Paarungen: gespielte Tage aus dem Archiv, der nächste Tag nach derselben Rotation.
  const pairsOf = day => {
    const round = group.rounds?.find(r => r.day === day);
    if (day <= last) return (round?.matches || []).map(m => m.available ? { warTag: m.warTag, match: m, a: clans.findIndex(c => c.tag === m.clan.tag), b: clans.findIndex(c => c.tag === m.opponent.tag) } : null).filter(Boolean);
    const rot = [1, 2, 3, 4, 5, 6, 7].map((_, i) => 1 + ((i + day - 1) % 7));
    return [[0, rot[0]], [rot[1], rot[6]], [rot[2], rot[5]], [rot[3], rot[4]]].map(([a, b], i) => ({ warTag: warTag(day, i), match: null, a, b }));
  };
  const wars = new Map();
  for (let day = 1; day <= (next || last); day++) {
    const state = day > last ? "preparation" : day < last || !running ? "warEnded" : "inWar";
    const end = day <= last ? endLast - (last - day) * 24 * HOUR : nextStart + 24 * HOUR;
    const start = day <= last ? end - 24 * HOUR : nextStart;
    for (const p of pairsOf(day)) {
      const rosterFor = (ci, rival) => {
        if (clans[ci].tag !== clanTag) return { roster: rosters[ci].slice(0, size), lineup: null };
        const row = rows.get(Math.min(day, last));
        let roster = row.lineup_json.members.map(m => ({ tag: m.tag, name: m.name, townHallLevel: m.townhallLevel ?? m.townHallLevel ?? null }));
        // Vorbereitung: Clash-Aufstellung wie gestern, ein Platz getauscht – so gibt es etwas abzugleichen.
        const bench = own.find(m => !roster.some(r => r.tag === m.tag));
        if (day > last && bench) roster = [...roster.slice(0, -1), bench];
        return { roster, lineup: day <= last ? row.lineup_json.members : null };
      };
      const A = rosterFor(p.a, p.b), B = rosterFor(p.b, p.a);
      const attacksFor = (side, other, totals) => {
        if (state === "preparation") return [];
        if (side.lineup) return side.lineup.map((m, i) => (m.attacks || []).map(a => ({ attackerTag: m.tag, defenderTag: other.roster[i % other.roster.length].tag, stars: a.stars, destructionPercentage: a.destructionPercentage })));
        return spread(side.roster, other.roster, totals?.attacks, totals?.stars);
      };
      const hits = [attacksFor(A, B, p.match?.clan), attacksFor(B, A, p.match?.opponent)];
      // Wie bei Clash: die Angriffsreihenfolge ist im ganzen Krieg eindeutig und lückenlos.
      let order = 0;
      for (let i = 0; i < size; i++) for (const side of hits) for (const hit of side[i] || []) hit.order = ++order;
      wars.set(p.warTag, {
        state, teamSize: size, attacksPerMember: 1,
        preparationStartTime: clashTime(start - 24 * HOUR), startTime: clashTime(start), endTime: clashTime(end),
        clan: sideOf(clans[p.a], A.roster, hits[0]), opponent: sideOf(clans[p.b], B.roster, hits[1]),
      });
    }
  }
  const league = {
    state: last === 7 && !running ? "ended" : "inWar", season: group.season,
    clans: clans.map((c, i) => ({ tag: c.tag, name: c.name, clanLevel: 10, badgeUrls: {}, members: rosters[i] })),
    rounds: Array.from({ length: 7 }, (_, i) => ({ warTags: i + 1 <= (next || last) ? pairsOf(i + 1).map(p => p.warTag) : ["#0", "#0", "#0", "#0"] })),
  };
  return path => {
    if (path.endsWith("/currentwar/leaguegroup")) return league;
    if (path.endsWith("/currentwar")) return { state: "notInWar" };
    const m = /\/clanwarleagues\/wars\/(.+)$/.exec(path);
    return m ? wars.get(decodeURIComponent(m[1])) || null : null;
  };
}

const fetchFrom = upstream => async url => {
  const body = upstream(new URL(url).pathname.replace(/^\/v1/, ""));
  return body ? Response.json(body) : new Response("{}", { status: 404 });
};

async function readSim(sb, clanId) {
  const { data: clan } = await sb.from("cwl_clans").select("clash_tag").eq("id", clanId).maybeSingle();
  if (!isSimTag(clan?.clash_tag)) return null;
  const [profile, groups, lineups] = await Promise.all([
    sb.from("cwl_cloud_profiles").select("profile_json").eq("clan_id", clanId).maybeSingle(),
    sb.from("cwl_group_archives").select("season,group_json").eq("clan_id", clanId).order("season", { ascending: false }).limit(1),
    sb.from("cwl_own_lineup_archives").select("season,day,state,team_size,lineup_json").eq("clan_id", clanId),
  ]);
  for (const r of [profile, groups, lineups]) if (r.error) throw r.error;
  return {
    clanTag: clan.clash_tag, members: profile.data?.profile_json?.members || [],
    group: groups.data?.[0]?.group_json || null, lineups: lineups.data || [],
  };
}

/** Antwort im Format von sb.functions.invoke, nur für den Simulationsclan; sonst null (dann läuft der echte Aufruf). */
export async function simInvoke(sb, name, body) {
  const clanId = body?.clanId;
  if (!clanId) return null;
  const world = await readSim(sb, clanId);
  if (!world) return null;
  const tag = world.clanTag;
  if (name === "coc-clan-members") {
    // The scenario defines the roster. An automatic sync would change the open plan and collide with the next
    // lab write, so the first call on a device switches it off; syncing by hand works afterwards.
    const key = "cwl_auto_roster_" + clanId, store = globalThis.localStorage;
    if (store && store.getItem(key) === null) {
      store.setItem(key, "off");
      return { data: null, error: { message: "Im Simulationsclan legt das Szenario den Kader fest. Für einen Abgleich bitte noch einmal tippen." } };
    }
    return { data: { ok: true, clanTag: tag, members: world.members.filter(m => m.playerTag).map(m => ({ tag: m.playerTag, name: m.name, townHallLevel: m.townHall ?? null, role: "member", donations: null })) }, error: null };
  }
  const strategic = name === "coc-cwl-strategy-beta" || body.strategic === true;
  if (name === "coc-cwl-strategy-beta" && body.action === "capability") return { data: { ok: true, enabled: true, clanTag: tag }, error: null };
  const server = await import("./cwl-lab-cwl-status.mjs");
  server.setUpstream(fetchFrom(simUpstream({ ...world, now: Date.now() })));
  const data = await server.loadStatus(tag, "simulation", strategic, strategic ? { clanId } : null);
  return { data: strategic && !(data.active && data.strategic) ? { ok: true, active: false, clanTag: tag, strategic: null } : data, error: null };
}
