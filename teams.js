// Team Breakdown: who fought, grouped as squad / allies / enemy teams (pure, tested with node).
// Loaded in a page it sets `teamBreakdown`; under node it is the module's export.
(function (root) {
  "use strict";

  const GREY = "#8b8f98";
  // Fixed colours: the enemy teams use `base`; squad and allies on your team use `dark` and `light`.
  const COLOURS = {
    red: {base: "#d9534f", dark: "#a8312d", light: "#ef8a86"},
    blue: {base: "#3b82d9", dark: "#255c9f", light: "#7fb2ee"},
    green: {base: "#4caf5c", dark: "#2f7a3b", light: "#8bd698"},
  };

  function colourOf(colour, shade) {
    const c = COLOURS[colour];
    if (!c) return GREY;
    return shade === "dark" ? c.dark : shade === "light" ? c.light : c.base;
  }

  function needsNewer(readyAt, gotPlayers, now) {
    return !gotPlayers && now - readyAt >= 5000;
  }

  const num = v => (typeof v === "number" && v > 0 ? v : 0);

  function specsOf(rows) {
    const by = new Map();
    for (const r of rows) {
      const spec = r.spec || r.prof || "Unknown";
      const s = by.get(spec) || {spec, count: 0, damage: 0};
      s.count += 1;
      s.damage += num(r.damage);
      by.set(spec, s);
    }
    return [...by.values()].sort((a, b) => b.count - a.count || b.damage - a.damage
      || (a.spec < b.spec ? -1 : a.spec > b.spec ? 1 : 0));
  }

  // live: a fight is running. Team counts show live; which specializations a team brought
  // (its make-up) shows only once the fight ends (the AxiDPS tenets: no enemy make-up during the
  // fight), so `specs` is empty until then. The same holds for your own side, to keep one rule.
  function group(key, label, team, name, colour, rows, live) {
    const sum = f => rows.reduce((n, r) => n + num(r[f]), 0);
    return {key, label, team, name, colour, total: rows.length, specs: live ? [] : specsOf(rows),
      damage: sum("damage"), downs: sum("downs"), deaths: sum("deaths")};
  }

  // Whether the feed carries damage, downs and deaths (axidps 1.2.11 and later).
  function hasStats(around) {
    const ps = (around && around.players) || [];
    return ps.some(p => typeof p.damage === "number");
  }

  // 352.7k, 1.2M: short enough for a narrow column.
  function short(n) {
    if (n >= 999950) return (n / 1e6).toFixed(1) + "M";
    if (n >= 1e3) return (n / 1e3).toFixed(1) + "k";
    return String(Math.round(n));
  }

  // around: the `players` feed (or null). memo: {slots: {[teamId]: "a" | "b"}} or undefined.
  function groups(around, memo) {
    const players = (around && around.players) || [];
    const slots = players.length ? Object.assign({}, memo && memo.slots) : {};
    const you = (around && around.you && around.you.team) ?? null;
    const teams = (around && around.teams) || [];
    const info = id => teams.find(t => t.team === id);
    const fought = players.filter(p => p.fought === true);
    const live = !!(around && around.fight && around.fight.active === true);

    const squad = fought.filter(p => p.squad);
    const rest = fought.filter(p => !p.squad);
    const mine = you === null ? [] : rest.filter(p => p.team === you);
    const foes = you === null ? [] : rest.filter(p => p.team !== you);

    // Enemy teams keep their slot while they are in the fight; one nobody fought this fight (the
    // last fight's foe, once the next starts) frees it. New ones take the free slots in team-id
    // order, a third joins b.
    const inFight = new Set(foes.map(p => p.team));
    for (const id of Object.keys(slots)) if (!inFight.has(Number(id))) delete slots[id];
    const fresh = [...inFight]
      .filter(id => id !== null && !slots[id]).sort((a, b) => a - b);
    for (const id of fresh) {
      const taken = Object.values(slots);
      slots[id] = !taken.includes("a") ? "a" : "b";
    }

    const yourColour = you === null ? null : (info(you) || {}).colour ?? null;
    const out = [
      group("squad", "Squad", you, "Squad", colourOf(yourColour, "dark"), squad, live),
      group("allies", "Allies", you, "Allies", colourOf(yourColour, "light"), mine, live),
    ];
    for (const slot of ["a", "b"]) {
      // The team that owns the slot (its lowest id); any further team joins b's counts.
      const id = Object.keys(slots).map(Number).sort((a, b) => a - b).find(t => slots[t] === slot);
      const t = id === undefined ? null : info(id);
      const rows = foes.filter(p => slots[p.team] === slot);
      // A slot with no team yet (or a team that left) keeps the generic name.
      out.push(group("enemy-" + slot,
        t && t.name ? t.name : "Enemy " + slot.toUpperCase(),
        id === undefined ? null : id,
        id === undefined ? "Enemy " + slot.toUpperCase() : (t && t.name) || "Team " + id,
        colourOf(t && t.colour), rows, live));
    }
    if (you === null) out.push(group("unknown", "Unknown", null, "Unknown", GREY, rest, live));
    return {groups: out, memo: {slots}, empty: fought.length === 0, live};
  }

  // The groups the breakdown lists: just `focus` when it was opened for that team (and the team is
  // listed), else those its settings show, with Unknown only when it has anyone.
  // focus: {team: key, id: team id} from the summary (or just the key, from 0.1.1). Each window
  // gives enemy teams their slots in the order it saw them, so an enemy team is found by its id.
  function shown(gs, settings, focus) {
    const key = focus && typeof focus === "object" ? focus.team : focus;
    const id = focus && typeof focus === "object" && typeof focus.id === "number" ? focus.id : null;
    const byId = id !== null && typeof key === "string" && key.startsWith("enemy-")
      ? gs.filter(g => g.key.startsWith("enemy-") && g.team === id) : [];
    const one = byId.length ? byId : key ? gs.filter(g => g.key === key) : [];
    if (one.length) return one;
    const s = settings || {};
    return gs.filter(g => g.key === "unknown" ? g.total > 0 : s[g.key] !== false);
  }

  // The breakdown, opened for one team from the summary, closes once the fight it showed is over
  // (the summary's bar is gone then, so there is nothing left to click to close it), or once the
  // enemy team it was opened for is no longer in the fight (a new fight against another team).
  function closesNow(focus, hadFight, empty, gs) {
    if (!focus || !hadFight) return false;
    if (empty) return true;
    const id = typeof focus === "object" && typeof focus.id === "number" ? focus.id : null;
    const key = typeof focus === "object" ? focus.team : focus;
    if (id === null || typeof key !== "string" || !key.startsWith("enemy-") || !gs) return false;
    return !gs.some(g => g.key.startsWith("enemy-") && g.team === id && g.total > 0);
  }

  const api = {groups, colourOf, needsNewer, shown, closesNow, hasStats, short};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.teamBreakdown = api;
})(typeof window !== "undefined" ? window : globalThis);
