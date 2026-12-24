/**
 * Hybrid asset manifest mapping blueprint spriteKey / tilesetKey to optional .webp files.
 * Set any entry to null to trigger Garden Story-style procedural fallback generation in BootScene.
 */
export const ASSET_MANIFEST = {
  // Base map (3480x3480), baked tree canopy sway mask, & fallback tileset
  map_base: { type: 'image', path: './assets/map/base-map.webp' },
  map_tree_mask: { type: 'image', path: './assets/map/tree-breeze-mask.webp' },
  tileset_village: null,

  // 4 Main Portfolio Buildings + Giant Tree Exit
  building_education: { type: 'image', path: './assets/buildings/academy.webp' },
  building_experience: { type: 'image', path: './assets/buildings/townhall.webp' },
  building_projects: { type: 'image', path: './assets/buildings/workshop.webp' },
  building_contact: { type: 'image', path: './assets/buildings/watchtower.webp' },
  exit_giant_tree: { type: 'image', path: './assets/buildings/giant-tree.webp' },

  // Village Houses & Market Stalls
  prop_house_1: { type: 'image', path: './assets/village/house-1.webp' },
  prop_house_2: { type: 'image', path: './assets/village/house-2.webp' },
  prop_house_3: { type: 'image', path: './assets/village/house-3.webp' },
  prop_house_4: { type: 'image', path: './assets/village/house-4.webp' },
  prop_house_5: { type: 'image', path: './assets/village/house-5.webp' },
  prop_stall_meat: { type: 'image', path: './assets/village/stall-meat.webp' },
  prop_stall_bakery: { type: 'image', path: './assets/village/stall-bakery.webp' },
  prop_stall_veggie: { type: 'image', path: './assets/village/stall-veggie.webp' },
  prop_stall_souvenir: { type: 'image', path: './assets/village/stall-souvenir.webp' },
  prop_stall_food: { type: 'image', path: './assets/village/stall-food.webp' },

  // Environment Props (wells, pens, farms, archery range)
  prop_well: { type: 'image', path: './assets/props/well.webp' },
  prop_archery_range: { type: 'image', path: './assets/props/archery-range.webp' },
  prop_pen_chicken: { type: 'spritesheet', path: './assets/props/pen-chicken-anim.webp', frameWidth: 384, frameHeight: 384 },
  prop_pen_sheep: { type: 'spritesheet', path: './assets/props/pen-sheep-anim.webp', frameWidth: 384, frameHeight: 384 },
  prop_pen_cow: { type: 'spritesheet', path: './assets/props/pen-cow-anim.webp', frameWidth: 384, frameHeight: 384 },
  prop_farm_orange: { type: 'spritesheet', path: './assets/props/farm-orange-anim.webp', frameWidth: 288, frameHeight: 288 },
  prop_farm_pineapple: { type: 'spritesheet', path: './assets/props/farm-pineapple-anim.webp', frameWidth: 288, frameHeight: 288 },
  prop_farm_bokchoy: { type: 'spritesheet', path: './assets/props/farm-bokchoy-anim.webp', frameWidth: 288, frameHeight: 288 },
  prop_farm_strawberry: { type: 'spritesheet', path: './assets/props/farm-strawberry-anim.webp', frameWidth: 288, frameHeight: 288 },
  prop_farm_rice: { type: 'spritesheet', path: './assets/props/farm-rice-anim.webp', frameWidth: 288, frameHeight: 288 },
  prop_tree_pine_3: { type: 'image', path: './assets/props/tree-cluster-pine-3.webp' },
  prop_tree_pine_4: { type: 'image', path: './assets/props/tree-cluster-pine-4.webp' },
  prop_tree_leafy: { type: 'image', path: './assets/props/tree-cluster-leafy.webp' },
  prop_tree_apple: { type: 'image', path: './assets/props/tree-apple.webp' },
  prop_tree_sakura: { type: 'image', path: './assets/props/tree-sakura.webp' },
  prop_rock_1: { type: 'image', path: './assets/props/rock-1.webp' },
  prop_rock_2: { type: 'image', path: './assets/props/rock-2.webp' },
  prop_pine_well_overlay: { type: 'image', path: './assets/props/pine-well-overlay.webp' },
  prop_pond_anim: { type: 'spritesheet', path: './assets/props/pond-anim.webp', frameWidth: 320, frameHeight: 320 },

  // Playable Characters (custom .webp sprites; both support 4-dir front/back/left/right + select portrait)
  player_1: { type: 'spritesheet', path: './assets/characters/player-1.webp', frameWidth: 296, frameHeight: 408 },
  player_1_select: { type: 'image', path: './assets/characters/player-1-select.webp' },
  player_1_back: { type: 'spritesheet', path: './assets/characters/player-1-back.webp', frameWidth: 296, frameHeight: 408 },
  player_1_left: { type: 'spritesheet', path: './assets/characters/player-1-left.webp', frameWidth: 296, frameHeight: 408 },
  player_1_right: { type: 'spritesheet', path: './assets/characters/player-1-right.webp', frameWidth: 296, frameHeight: 408 },
  player_2: { type: 'spritesheet', path: './assets/characters/player-2.webp', frameWidth: 296, frameHeight: 408 },
  player_2_select: { type: 'image', path: './assets/characters/player-2-select.webp' },
  player_2_back: { type: 'spritesheet', path: './assets/characters/player-2-back.webp', frameWidth: 296, frameHeight: 408 },
  player_2_left: { type: 'spritesheet', path: './assets/characters/player-2-left.webp', frameWidth: 296, frameHeight: 408 },
  player_2_right: { type: 'spritesheet', path: './assets/characters/player-2-right.webp', frameWidth: 296, frameHeight: 408 },

  // Roaming Villagers (5 custom 4-dir NPCs; villager_6 is generated at runtime from villager_3)
  villager_1: { type: 'image', path: './assets/npcs/villager-1.webp' },
  villager_1_back: { type: 'image', path: './assets/npcs/villager-1-back.webp' },
  villager_1_left: { type: 'image', path: './assets/npcs/villager-1-left.webp' },
  villager_1_right: { type: 'image', path: './assets/npcs/villager-1-right.webp' },
  villager_1_walk_left: { type: 'spritesheet', path: './assets/npcs/villager-1-walk-left.webp', frameWidth: 204, frameHeight: 384 },
  villager_1_walk_right: { type: 'spritesheet', path: './assets/npcs/villager-1-walk-right.webp', frameWidth: 204, frameHeight: 384 },
  villager_2: { type: 'image', path: './assets/npcs/villager-2.webp' },
  villager_2_back: { type: 'image', path: './assets/npcs/villager-2-back.webp' },
  villager_2_left: { type: 'image', path: './assets/npcs/villager-2-left.webp' },
  villager_2_right: { type: 'image', path: './assets/npcs/villager-2-right.webp' },
  villager_2_walk_left: { type: 'spritesheet', path: './assets/npcs/villager-2-walk-left.webp', frameWidth: 240, frameHeight: 384 },
  villager_2_walk_right: { type: 'spritesheet', path: './assets/npcs/villager-2-walk-right.webp', frameWidth: 240, frameHeight: 384 },
  villager_3: { type: 'image', path: './assets/npcs/villager-3.webp' },
  villager_3_back: { type: 'image', path: './assets/npcs/villager-3-back.webp' },
  villager_3_left: { type: 'image', path: './assets/npcs/villager-3-left.webp' },
  villager_3_right: { type: 'image', path: './assets/npcs/villager-3-right.webp' },
  villager_3_walk_left: { type: 'spritesheet', path: './assets/npcs/villager-3-walk-left.webp', frameWidth: 216, frameHeight: 384 },
  villager_3_walk_right: { type: 'spritesheet', path: './assets/npcs/villager-3-walk-right.webp', frameWidth: 216, frameHeight: 384 },
  villager_4: { type: 'image', path: './assets/npcs/villager-4.webp' },
  villager_4_back: { type: 'image', path: './assets/npcs/villager-4-back.webp' },
  villager_4_left: { type: 'image', path: './assets/npcs/villager-4-left.webp' },
  villager_4_right: { type: 'image', path: './assets/npcs/villager-4-right.webp' },
  villager_4_walk_left: { type: 'spritesheet', path: './assets/npcs/villager-4-walk-left.webp', frameWidth: 192, frameHeight: 384 },
  villager_4_walk_right: { type: 'spritesheet', path: './assets/npcs/villager-4-walk-right.webp', frameWidth: 192, frameHeight: 384 },
  villager_5: { type: 'image', path: './assets/npcs/villager-5.webp' },
  villager_5_back: { type: 'image', path: './assets/npcs/villager-5-back.webp' },
  villager_5_left: { type: 'image', path: './assets/npcs/villager-5-left.webp' },
  villager_5_right: { type: 'image', path: './assets/npcs/villager-5-right.webp' },
  villager_5_walk_left: { type: 'spritesheet', path: './assets/npcs/villager-5-walk-left.webp', frameWidth: 192, frameHeight: 384 },
  villager_5_walk_right: { type: 'spritesheet', path: './assets/npcs/villager-5-walk-right.webp', frameWidth: 192, frameHeight: 384 },
  // Backwards-compatible base keys
  villager_base_1: { type: 'image', path: './assets/npcs/villager-1.webp' },
  villager_base_2: { type: 'image', path: './assets/npcs/villager-2.webp' },
  villager_base_3: { type: 'image', path: './assets/npcs/villager-3.webp' },

  // Dungeon Guards (3x static front-facing, duplicated x2 at randomized idle posts)
  guard_1: { type: 'image', path: './assets/npcs/guard-1.webp' },
  guard_2: { type: 'image', path: './assets/npcs/guard-2.webp' },
  guard_3: { type: 'image', path: './assets/npcs/guard-3.webp' },
  npc_biel: { type: 'image', path: './assets/npcs/npc-biel.webp' },
  npc_remi_left: { type: 'spritesheet', path: './assets/npcs/npc-remi-left.webp', frameWidth: 296, frameHeight: 408 },
  npc_remi_right: { type: 'spritesheet', path: './assets/npcs/npc-remi-right.webp', frameWidth: 296, frameHeight: 408 },
  npc_professor: { type: 'spritesheet', path: './assets/npcs/npc-professor.webp', frameWidth: 296, frameHeight: 408 },
  npc_kite_kid: { type: 'spritesheet', path: './assets/npcs/npc-kite-kid.webp', frameWidth: 520, frameHeight: 400 },

  // Ambient Forest Monsters & Elemental Spirits
  monster_slime: null,
  monster_shroom: null,
  monster_bat: { type: 'spritesheet', path: './assets/creatures/monster-bat.webp', frameWidth: 160, frameHeight: 128 },
  monster_wolf: { type: 'spritesheet', path: './assets/creatures/monster-wolf.webp', frameWidth: 256, frameHeight: 256 },
  monster_toad: { type: 'image', path: './assets/creatures/monster-toad.webp' },
  monster_spider: { type: 'spritesheet', path: './assets/creatures/monster-spider.webp', frameWidth: 256, frameHeight: 256 },
  spirit_wisp: null,
  spirit_leaf: null,
  spirit_fire: { type: 'spritesheet', path: './assets/creatures/spirit-fire.webp', frameWidth: 128, frameHeight: 128 },
  spirit_blue: { type: 'spritesheet', path: './assets/creatures/spirit-blue.webp', frameWidth: 128, frameHeight: 128 },
  spirit_wind: { type: 'spritesheet', path: './assets/creatures/spirit-wind.webp', frameWidth: 128, frameHeight: 128 },
  spirit_water: { type: 'spritesheet', path: './assets/creatures/spirit-water.webp', frameWidth: 128, frameHeight: 128 },

  // Custom Title, Character Select & NPC Talk UI Assets
  ui_menu_backdrop: { type: 'image', path: './assets/ui/menu-backdrop.webp' },
  ui_title_screen: { type: 'image', path: './assets/ui/title-screen.webp' },
  ui_character_select: { type: 'image', path: './assets/ui/character-select-screen.webp' },
  ui_talk_bubble: { type: 'image', path: './assets/ui/talk-bubble.webp' },

  // Layered Pushing-Through-Foliage Opening Curtain Fronds
  curtain_frond_1: { type: 'image', path: './assets/ui/curtain-frond-1.webp' },
  curtain_frond_2: { type: 'image', path: './assets/ui/curtain-frond-2.webp' },
  curtain_frond_3: { type: 'image', path: './assets/ui/curtain-frond-3.webp' },

  // Vertical Hanging Vine Curtain Halves — procedural fallback
  vine_curtain_left: null,
  vine_curtain_right: null,
};
