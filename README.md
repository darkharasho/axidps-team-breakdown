# Team Breakdown

An [axidps](https://github.com/darkharasho/axidps) plugin that shows how many players fought, by
team, and once the fight ends, by specialization.

## What it does

- **Team Summary**: one bar, 300px wide, split into squad, allies and each enemy team, sized by
  how many of each fought. Every segment shows its count, and its team name where it fits (the
  tooltip always has it), so the colours are never the only cue. Click a team to open its
  breakdown beside the bar; click it again to close it (needs axidps 0.2.0-rc.22 or later).
  Opened this way, it closes by itself when the fight is reset and the bar goes away, or when
  the next fight is against other teams (needs axidps 0.2.0-rc.37 or later).
- **Team Breakdown**: a list of the same groups with each specialization's icon and count, once
  the fight ends. Each
  team also shows its damage, downs and deaths this fight, and each specialization its damage
  (needs axidps 1.2.11 or later; older versions show the counts only). A long list scrolls. In the plugin's cog in the hub you can hide Squad, Allies, Enemy A or
  Enemy B.

Both windows start set to **Only in WvW** (each window's page in the hub, axidps 1.2.4 or later);
switch that off to see them everywhere.

Damage is what a team dealt to players on other teams: every strike, plus the condition damage
the game reports to you or your squad mates share over the relay. Downs and deaths are how many
times the team's players went down or died.

Only players who fought this fight are counted: they hit a player on another team, or applied a
condition to one. Players who are merely nearby are not. Enemy teams keep their place (A or B)
for the whole fight; a team that isn't in the next fight drops out and its place is free again. Before axidps knows your
team, everyone who isn't in your squad is shown as Unknown.

While a fight is running, the bar and each team's count, damage, downs and deaths are live, but
which specializations each team brought shows only once the fight ends: a team's make-up is
never shown live (see the [AxiDPS tenets](https://dps.axi.link/docs/tenets/)). Between fights the
windows show the last fight, until the next one starts.

## Why it needs `enemies`

The player list, with each player's team and specialization, is how the plugin counts anyone
outside your squad. axidps only sends it to plugins that ask for `enemies`, shown to you as
"Reads players around you, enemies included". The list is anonymous: no character or account
names, no ids and no positions. The plugin has no network access and stores nothing but the
window toggles above.

It needs a version of axidps that sends the players feed; the windows say "Needs a newer axidps"
when it doesn't.

## Developing

`node --test` runs the tests of `teams.js`, the logic both windows share.
