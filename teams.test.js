const test = require("node:test");
const assert = require("node:assert");
const t = require("./teams.js");

const row = (team, spec, o = {}) => ({team, prof: spec, spec, squad: false, self: false, here: true, fought: true, ...o});
const TEAMS = [{team: 2, colour: "blue", name: "Blue"}, {team: 5, colour: "red", name: "Red"},
  {team: 9, colour: "green", name: "Green"}];
const around = (players, you = {team: 2}, teams = TEAMS) => ({you, teams, players});
const by = (r, key) => r.groups.find(g => g.key === key);

test("counts_only_fought_rows", () => {
  const r = t.groups(around([
    row(5, "Firebrand"), row(5, "Firebrand"), row(5, "Scourge"),
    row(5, "Scourge", {fought: false}), row(5, "Scourge", {fought: false}),
    row(5, "Firebrand", {here: false}),
  ]));
  assert.strictEqual(by(r, "enemy-a").total, 4);
});

test("groups_squad_allies_enemies", () => {
  const r = t.groups(around([
    row(2, "Firebrand", {squad: true}), row(2, "Scourge"), row(5, "Mirage"), row(9, "Willbender"),
  ]));
  assert.deepStrictEqual(r.groups.map(g => g.key), ["squad", "allies", "enemy-a", "enemy-b"]);
  assert.strictEqual(by(r, "squad").total, 1);
  assert.strictEqual(by(r, "allies").total, 1);
  assert.strictEqual(by(r, "enemy-a").name, "Red");
  assert.strictEqual(by(r, "enemy-a").label, "Red");
  assert.strictEqual(by(r, "enemy-b").name, "Green");
  assert.strictEqual(r.empty, false);
});

test("per_spec_counts_most_first", () => {
  const r = t.groups(around([
    row(5, "Scourge"), row(5, "Firebrand"), row(5, "Firebrand"), row(5, "Firebrand"),
  ]));
  assert.deepStrictEqual(by(r, "enemy-a").specs,
    [{spec: "Firebrand", count: 3, damage: 0}, {spec: "Scourge", count: 1, damage: 0}]);
});

test("specs_tie_by_name_and_fall_back", () => {
  const r = t.groups(around([
    row(5, "Scourge"), row(5, "Firebrand"), row(5, null, {prof: "Guardian"}), row(5, null, {prof: null}),
  ]));
  assert.deepStrictEqual(by(r, "enemy-a").specs.map(s => s.spec),
    ["Firebrand", "Guardian", "Scourge", "Unknown"]);
});

test("enemy_order_is_stable", () => {
  const first = t.groups(around([row(9, "Mirage")]));
  assert.strictEqual(by(first, "enemy-a").team, 9);
  const second = t.groups(around([row(5, "Mirage"), row(9, "Mirage")]), first.memo);
  assert.strictEqual(by(second, "enemy-a").team, 9);
  assert.strictEqual(by(second, "enemy-b").team, 5);
});

test("new_teams_take_free_slots_in_id_order", () => {
  const r = t.groups(around([row(9, "Mirage"), row(5, "Mirage")]));
  assert.strictEqual(by(r, "enemy-a").team, 5);
  assert.strictEqual(by(r, "enemy-b").team, 9);
});

test("order_relearned_after_empty_players", () => {
  const first = t.groups(around([row(9, "Mirage")]));
  const cleared = t.groups(around([]), first.memo);
  assert.deepStrictEqual(cleared.memo, {slots: {}});
  const again = t.groups(around([row(5, "Mirage"), row(9, "Mirage")]), cleared.memo);
  assert.strictEqual(by(again, "enemy-a").team, 5);
});

test("third_enemy_joins_b", () => {
  const teams = [...TEAMS, {team: 7, colour: null, name: "Team 7"}];
  const r = t.groups(around([row(5, "A"), row(9, "B"), row(7, "C")], {team: 2}, teams));
  assert.strictEqual(by(r, "enemy-a").total, 1);
  assert.strictEqual(by(r, "enemy-b").total, 2);
});

test("empty_groups_are_still_returned", () => {
  const r = t.groups(around([row(5, "Mirage")]));
  assert.strictEqual(by(r, "enemy-b").total, 0);
  assert.strictEqual(by(r, "enemy-b").label, "Enemy B");
  assert.deepStrictEqual(by(r, "enemy-b").specs, []);
});

test("unknown_team_until_known", () => {
  const r = t.groups(around([row(null, "Mirage"), row(5, "Scourge"), row(2, "Firebrand", {squad: true})],
    {team: null}));
  assert.strictEqual(by(r, "unknown").total, 2);
  assert.strictEqual(by(r, "squad").total, 1);
  assert.strictEqual(by(r, "allies").total, 0);
  assert.strictEqual(by(r, "enemy-a").total, 0);
  const known = t.groups(around([row(5, "Scourge")]));
  assert.strictEqual(by(known, "unknown"), undefined);
});

test("empty_until_someone_fought", () => {
  const r = t.groups(around([row(5, "Mirage", {fought: false}), row(2, "Scourge", {fought: false})]));
  assert.strictEqual(r.empty, true);
  assert.strictEqual(t.groups(around([row(5, "Mirage")])).empty, false);
  assert.strictEqual(t.groups(null).empty, true);
});

test("uncoloured_team_gets_a_fallback", () => {
  assert.strictEqual(t.colourOf(null), "#8b8f98");
  const r = t.groups(around([row(5, "Mirage")], {team: 2}, [{team: 5, colour: null, name: "Team 5"}]));
  assert.strictEqual(by(r, "enemy-a").name, "Team 5");
  assert.strictEqual(by(r, "enemy-a").colour, "#8b8f98");
});

test("colours_by_team_and_shade", () => {
  for (const c of ["red", "blue", "green"]) {
    assert.notStrictEqual(t.colourOf(c), t.colourOf(null));
    assert.notStrictEqual(t.colourOf(c, "dark"), t.colourOf(c, "light"));
  }
  const r = t.groups(around([row(2, "A", {squad: true}), row(2, "B"), row(5, "C")]));
  assert.strictEqual(by(r, "squad").colour, t.colourOf("blue", "dark"));
  assert.strictEqual(by(r, "allies").colour, t.colourOf("blue", "light"));
  assert.strictEqual(by(r, "enemy-a").colour, t.colourOf("red"));
});

test("needs_newer_after_5s_without_players", () => {
  assert.strictEqual(t.needsNewer(1000, false, 5999), false);
  assert.strictEqual(t.needsNewer(1000, false, 6000), true);
  assert.strictEqual(t.needsNewer(1000, true, 60000), false);
});

test("shown: opened for one team, only that team, whatever the settings", () => {
  const r = t.groups(around([row(2, "Firebrand", {squad: true}), row(5, "Scourge"), row(9, "Herald")]));
  const keys = gs => gs.map(g => g.key);
  assert.deepStrictEqual(keys(t.shown(r.groups, {"enemy-a": false}, "enemy-a")), ["enemy-a"]);
  // Opened from the hub (no team): the settings decide, and an empty Unknown stays out.
  assert.deepStrictEqual(keys(t.shown(r.groups, {allies: false}, null)), ["squad", "enemy-a", "enemy-b"]);
  // A team that isn't there any more: everything, as from the hub.
  assert.deepStrictEqual(keys(t.shown(r.groups, {}, "nope")), ["squad", "allies", "enemy-a", "enemy-b"]);
});

test("shown: opened for an enemy team, that team even when this window slotted it differently", () => {
  // The summary saw Red (5) first, so Red is its enemy-a; this window saw both at once: Red is b.
  const r = t.groups(around([row(5, "Scourge"), row(7, "Herald")]), {slots: {7: "a", 5: "b"}});
  assert.strictEqual(by(r, "enemy-a").team, 7);
  const one = t.shown(r.groups, {}, {team: "enemy-a", id: 5});
  assert.deepStrictEqual(one.map(g => [g.key, g.team]), [["enemy-b", 5]]);
  // Squad and allies, and older summaries that send just the key, still go by the key.
  assert.deepStrictEqual(t.shown(r.groups, {}, {team: "squad", id: 2}).map(g => g.key), ["squad"]);
  assert.deepStrictEqual(t.shown(r.groups, {}, "enemy-a").map(g => g.key), ["enemy-a"]);
});

test("closesNow: opened for a team, once its fight has ended", () => {
  assert.strictEqual(t.closesNow({team: "enemy-a"}, true, true), true);
  // Before it has shown a fight (just opened, players not here yet): stays.
  assert.strictEqual(t.closesNow({team: "enemy-a"}, false, true), false);
  // Still fighting, or opened from the hub: stays.
  assert.strictEqual(t.closesNow({team: "enemy-a"}, true, false), false);
  assert.strictEqual(t.closesNow(null, true, true), false);
});

test("a team nobody fought this fight frees its slot", () => {
  // Fought Red, then out of combat a new fight with Green only: Red's players are still around
  // but didn't fight this one, so Green takes a and Red is gone.
  const first = t.groups(around([row(5, "Scourge")]));
  assert.strictEqual(by(first, "enemy-a").label, "Red");
  const next = t.groups(around([row(5, "Scourge", {fought: false}), row(9, "Herald")]), first.memo);
  assert.strictEqual(by(next, "enemy-a").label, "Green");
  assert.strictEqual(by(next, "enemy-a").total, 1);
  assert.strictEqual(by(next, "enemy-b").label, "Enemy B");
  assert.strictEqual(by(next, "enemy-b").total, 0);
  assert.deepStrictEqual(next.memo, {slots: {9: "a"}});
});

test("closesNow: opened for an enemy team, once that team is out of the fight", () => {
  const fight = t.groups(around([row(5, "Scourge")]));
  const focus = {team: "enemy-a", id: 5};
  assert.strictEqual(t.closesNow(focus, true, false, fight.groups), false);
  const next = t.groups(around([row(5, "Scourge", {fought: false}), row(9, "Herald")]), fight.memo);
  assert.strictEqual(t.closesNow(focus, true, false, next.groups), true);
  // Squad, allies and old summaries without an id stay open while there is a fight.
  assert.strictEqual(t.closesNow({team: "squad", id: 2}, true, false, next.groups), false);
  assert.strictEqual(t.closesNow("enemy-a", true, false, next.groups), false);
});

test("damage_downs_deaths_sum_per_team_and_spec", () => {
  const r = t.groups(around([
    row(5, "Firebrand", {damage: 1000, downs: 1, deaths: 0}),
    row(5, "Firebrand", {damage: 500, downs: 1, deaths: 1}),
    row(5, "Scourge", {damage: 2500, downs: 0, deaths: 1}),
    row(5, "Scourge", {damage: 9999, fought: false}),
  ]));
  const g = by(r, "enemy-a");
  assert.deepStrictEqual([g.damage, g.downs, g.deaths], [4000, 2, 2]);
  assert.deepStrictEqual(g.specs.map(s => [s.spec, s.count, s.damage]),
    [["Firebrand", 2, 1500], ["Scourge", 1, 2500]]);
});

test("equal_counts_rank_by_damage", () => {
  const r = t.groups(around([row(5, "Scourge", {damage: 10}), row(5, "Firebrand", {damage: 900})]));
  assert.deepStrictEqual(by(r, "enemy-a").specs.map(s => s.spec), ["Firebrand", "Scourge"]);
});

test("older_feed_has_no_stats", () => {
  assert.strictEqual(t.hasStats(around([row(5, "Scourge")])), false);
  assert.strictEqual(t.hasStats(around([row(5, "Scourge", {damage: 0})])), true);
  assert.strictEqual(t.hasStats(null), false);
  const g = by(t.groups(around([row(5, "Scourge")])), "enemy-a");
  assert.deepStrictEqual([g.damage, g.downs, g.deaths], [0, 0, 0]);
});

test("short_numbers", () => {
  assert.deepStrictEqual([41, 871, 3600, 15300, 352700, 999990, 1234567, 12345678].map(t.short),
    ["41", "871", "3.6k", "15.3k", "352.7k", "1.0M", "1.2M", "12.3M"]);
});

test("counts_live_make_up_after_the_fight", () => {
  const players = [row(2, "Firebrand", {squad: true}), row(5, "Firebrand", {damage: 10}), row(5, "Scourge", {damage: 5})];
  const live = t.groups({...around(players), fight: {active: true}});
  assert.strictEqual(live.live, true);
  assert.strictEqual(by(live, "enemy-a").total, 2, "team counts show live");
  assert.strictEqual(by(live, "enemy-a").damage, 15, "team stats show live");
  for (const g of live.groups) assert.deepStrictEqual(g.specs, [], "no make-up during the fight: " + g.key);
  const after = t.groups({...around(players), fight: {active: false}}, live.memo);
  assert.strictEqual(after.live, false);
  assert.deepStrictEqual(by(after, "enemy-a").specs.map(s => s.spec), ["Firebrand", "Scourge"], "shown once it ends");
});
