// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** The catalog's ammunition, particle effects, explosions and ped flags: kinds a script names or numbers, with no picture. */
import type { CatalogKindSpec } from './catalog-kinds.ts';

/** Entries a page: rows of names. */
const PAGE = 100;

const ROWS = { rows: 'names', pageSize: PAGE, picture: 'photo' } as const;

export const EFFECT_KIND_SPECS: CatalogKindSpec[] = [
  {
    ...ROWS,
    kind: 'ammo',
    title: 'Ammunition',
    singular: 'kind of ammunition',
    note: 'hash',
    search: true,
    section: 'game',
    placeholder: 'A kind (rifle, rubber…), a weapon or a hash (0x…)',
    about:
      'Every kind of ammunition the game has: bullets, rubber bullets, shells, rockets and what is thrown. A page lists the weapons whose own data names the kind, and what one shot sends off: pellets, penetration, launch speed and the explosion it makes. Weapons that take the same kind share it.',
    api: ['ref:method/Player:GiveAmmo', 'ref:method/Player:GetAllAmmo'],
    use: {
      kind: 'code',
      needsFits: true,
      code: "Command.Register('rounds', function(player)\n    if not player then return end\n    player:GiveAmmo('{fits}', 30)\n    player:Notify('Rounds: ' .. (player:GetAllAmmo()[{hash}] ?? 0))\nend)",
      note: 'Ammunition is given by a weapon that takes it; what a player has is listed by the kind’s hash.',
    },
  },
  {
    ...ROWS,
    kind: 'particles',
    title: 'Particle effects',
    singular: 'particle effect',
    note: 'hash',
    search: false,
    section: 'effects',
    classTitle: 'Asset',
    placeholder: 'Part of a name (smoke, spark, blood…), an asset or a hash (0x…)',
    about:
      'Every particle effect in the game’s files, with the asset it is in: a script gives both. A looped effect goes on until it is stopped; the others end by themselves. Whether one loops is read from the effect’s own data; what it looks like is known from its name only, and some show little by themselves.',
    api: ['ref:class/ParticleEffect'],
    use: {
      kind: 'code',
      code: "Command.Register('effect', function(player)\n    if not player then return end\n    ParticleEffect.Play('{class}', {key}, player:GetPosition())\nend)",
      note: 'Plays the effect once where the player stands, for every player near.',
      looped: {
        code: "Command.Register('effect', function(player)\n    if not player then return end\n    local effect = ParticleEffect.Create('{class}', {key}, player:GetPosition())\n    Thread.Wait(10000)\n    effect:Stop()\nend)",
        note: 'Starts the effect where the player stands, for every player near, and stops it after ten seconds.',
      },
    },
  },
  {
    ...ROWS,
    kind: 'explosions',
    title: 'Explosions',
    singular: 'explosion type',
    note: 'number',
    search: true,
    section: 'effects',
    takes: ['ADD_EXPLOSION', 'ADD_OWNED_EXPLOSION', 'ADD_EXPLOSION_WITH_USER_VFX', 'IS_EXPLOSION_IN_AREA', 'IS_EXPLOSION_IN_SPHERE', 'IS_EXPLOSION_ACTIVE_IN_AREA'],
    placeholder: 'A name (grenade, gas…) or a number',
    about:
      'The game’s explosion types by number, with the radius, damage and force the game’s data gives each, and what it harms. Types whose name is not known are listed by number; their data shows what they do. A server hurts players by these radii and damages, unless a resource sets others with World.SetExplosionDamage.',
    api: ['ref:function/World.CreateExplosion', 'ref:function/World.SetExplosionAllowed', 'ref:function/World.SetExplosionDamage', 'ref:hook/World.OnExplosion'],
    use: {
      kind: 'code',
      code: "Command.Register('blast', function(player)\n    if not player then return end\n    local at = player:GetPosition()\n    World.CreateExplosion(Vector3(at.x + 15.0, at.y, at.z), {number})\nend)",
      note: 'Sets it off 15 metres from the player, in every game near.',
    },
  },
  {
    ...ROWS,
    kind: 'ped_flags',
    title: 'Ped flags',
    singular: 'ped flag',
    note: 'number',
    search: false,
    section: 'effects',
    takes: ['SET_PED_CONFIG_FLAG', 'GET_PED_CONFIG_FLAG'],
    placeholder: 'A word (helmet, ragdoll, vehicle…) or a number',
    about:
      'What a ped is like, as switches a script turns on or off by number. A config flag stays until it is changed. A reset flag lasts one frame; no native of this build is known to take one, so they are listed for their names only. What a flag does is known from its name; a number without one has a meaning not known yet, and its page says how often the game’s own scripts use it.',
    use: {
      kind: 'code',
      code: "local set = InGameFunction(function(on)\n    Native.Ped.SET_PED_CONFIG_FLAG(Native.Player.PLAYER_PED_ID(), {number}, on)\nend)\n\nCommand.Register('flag', function(player)\n    if player then set:Run(player, true) end\nend)",
      note: 'Turns the flag on for the player’s own ped, in their game; false turns it off again.',
    },
  },
];
