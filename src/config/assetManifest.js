/**
 * Hybrid asset manifest mapping blueprint spriteKey / tilesetKey to optional .webp files.
 * Set any entry to null to trigger Garden Story-style procedural fallback generation in BootScene.
 */
export const ASSET_MANIFEST = {
  // Base map (3480x3480) & fallback tileset
  map_base: { type: 'image', path: './assets/map/base-map.webp' },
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
  prop_pen_chicken: { type: 'image', path: './assets/props/pen-chicken.webp' },
  prop_pen_sheep: { type: 'image', path: './assets/props/pen-sheep.webp' },
  prop_pen_cow: { type: 'image', path: './assets/props/pen-cow.webp' },
  prop_farm_orange: { type: 'image', path: './assets/props/farm-orange.webp' },
  prop_farm_pineapple: { type: 'image', path: './assets/props/farm-pineapple.webp' },
  prop_farm_bokchoy: { type: 'image', path: './assets/props/farm-bokchoy.webp' },
  prop_farm_strawberry: { type: 'image', path: './assets/props/farm-strawberry.webp' },
  prop_farm_rice: { type: 'image', path: './assets/props/farm-rice.webp' },

  // Playable Characters (custom .webp sprites; player_2 supports 4-dir front/back/left/right)
  player_1: { type: 'image', path: './assets/characters/player-1.webp' },
  player_2: { type: 'image', path: './assets/characters/player-2.webp' },
  player_2_select: { type: 'image', path: './assets/characters/player-2-select.webp' },
  player_2_back: { type: 'image', path: './assets/characters/player-2-back.webp' },
  player_2_left: { type: 'image', path: './assets/characters/player-2-left.webp' },
  player_2_right: { type: 'image', path: './assets/characters/player-2-right.webp' },

  // Base Roaming Villagers (3x 4-dir) — procedural until supplied; 3 variants generated in BootScene
  villager_base_1: null,
  villager_base_2: null,
  villager_base_3: null,

  // Dungeon Guards (3x static front-facing, duplicated x2 at randomized idle posts)
  guard_1: { type: 'image', path: './assets/npcs/guard-1.webp' },
  guard_2: { type: 'image', path: './assets/npcs/guard-2.webp' },
  guard_3: { type: 'image', path: './assets/npcs/guard-3.webp' },

  // Ambient Forest Monsters & Spirit Elements — procedural until supplied
  monster_slime: null,
  monster_shroom: null,
  spirit_wisp: null,
  spirit_leaf: null,

  // Custom Title, Character Select & NPC Talk UI Assets
  ui_menu_backdrop: { type: 'image', path: './assets/ui/menu-backdrop.webp' },
  ui_title_screen: { type: 'image', path: './assets/ui/title-screen.webp' },
  ui_character_select: { type: 'image', path: './assets/ui/character-select-screen.webp' },
  ui_talk_bubble: { type: 'image', path: './assets/ui/talk-bubble.webp' },

  // Vertical Hanging Vine Curtain Halves — procedural
  vine_curtain_left: null,
  vine_curtain_right: null,
};
