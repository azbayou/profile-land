import Phaser from 'phaser';
import {
  buildWalkableGrid,
  pickRandomSpiritPositions,
  tileToWorldCenter,
  worldToTile,
} from '../core/BlueprintLoader.js';
import { findPath } from '../core/GridPathfinder.js';
import { ShadowSystem } from '../core/ShadowSystem.js';
import {
  clampCameraZoom,
  computeResponsiveZoom,
  computeTreeSwayConfig,
  evaluateBuildingClick,
  findNearbyBuilding,
  formatBuildingButtonLabel,
  formatBuildingSignpostLabel,
  formatDialogueLines,
  isNearExitTree,
  isPointerOverUI,
  isSwayingTreePropKey,
  sanitizePlayerName,
} from '../core/viewport.js';
import { TreeBreezePipeline } from '../core/TreeBreezePipeline.js';
import { PlayerController } from '../entities/PlayerController.js';
import { VillagerController, measureSpritesheetVisualMetrics } from '../entities/VillagerController.js';
import { GuardController } from '../entities/GuardController.js';
import { AmbientCreatureController } from '../entities/AmbientCreatureController.js';
import { NPC_DIALOGUES } from '../config/npcDialogues.js';
import { buildProfileExitUrl, resolveSavedTheme } from '../core/cloudTransition.js';

export class VillageScene extends Phaser.Scene {
  constructor() {
    super('VillageScene');
  }

  init(data) {
    this.selectedCharacterKey = data?.selectedCharacterKey || 'player_1';
    this.playerName = sanitizePlayerName(data?.playerName || this.registry.get('playerName'));
  }

  create() {
    this.blueprint = this.registry.get('blueprint');
    this.audioManager = this.registry.get('audioManager');
    this.uiHooks = this.registry.get('uiHooks') || {};
    this.tileSize = this.blueprint.meta.tileSize;
    this.worldW = this.blueprint.meta.worldWidth;
    this.worldH = this.blueprint.meta.worldHeight;
    this.walkableGrid = buildWalkableGrid(this.blueprint);

    this.shadowSystem = new ShadowSystem(this);
    this.villagers = [];
    this.guards = [];
    this.creatures = [];
    this.npcRecords = [];
    this.buildingRecords = [];
    this.speechBubbles = new Map();

    this.joystickVector = { x: 0, y: 0 };
    this.activeNpc = null;
    this.nearbyNpc = null;
    this.nearbyBuilding = null;
    this.isOnExitTrigger = false;
    this.isExiting = false;

    this._renderGround();
    this._renderLakes();
    this._renderProps();
    this._renderBuildings();
    this._renderExitTree();
    this._renderAmbientCreatures();
    this._renderNpcs();
    this._renderPlayer();
    this._setupCamera();
    this._setupInput();

    this.events.on('hud:cancelAutoWalk', this._handleCancelAutoWalk, this);
    this.events.on('hud:talk', this._handleTalkAction, this);
    this.events.on('hud:enterBuilding', this._handleEnterBuildingAction, this);
    this.events.on('hud:exitTree', this._handleExitTreeAction, this);
    this.events.on('hud:minimapLandmarkClick', this._handleMinimapLandmarkClick, this);
    this.events.on('hud:zoomStep', this._handleZoomStep, this);
    this.events.on('hud:joystick', (vec) => {
      this.joystickVector = vec || { x: 0, y: 0 };
    });

    this.onResize = (gameSize) => {
      const isPortrait = gameSize.height > gameSize.width;
      const orientationChanged = isPortrait !== this._wasPortrait;
      this._wasPortrait = isPortrait;
      if (orientationChanged || !this.hasCustomZoom) {
        this.hasCustomZoom = false;
        this.targetZoom = computeResponsiveZoom(gameSize.width, gameSize.height);
      }
      this.targetZoom = clampCameraZoom(
        this.targetZoom || computeResponsiveZoom(gameSize.width, gameSize.height),
        gameSize.width,
        gameSize.height,
        this.worldW,
        this.worldH,
      );
      this.cameras.main.setZoom(this.targetZoom);
    };
    this.scale.on('resize', this.onResize);

    this.events.once('shutdown', () => {
      this.scale.off('resize', this.onResize);
      this.events.off('hud:cancelAutoWalk', this._handleCancelAutoWalk, this);
      this.events.off('hud:talk', this._handleTalkAction, this);
      this.events.off('hud:enterBuilding', this._handleEnterBuildingAction, this);
      this.events.off('hud:exitTree', this._handleExitTreeAction, this);
      this.events.off('hud:minimapLandmarkClick', this._handleMinimapLandmarkClick, this);
      this.events.off('hud:zoomStep', this._handleZoomStep, this);
      if (this._onZoomKeyDown) {
        window.removeEventListener('keydown', this._onZoomKeyDown);
        this._onZoomKeyDown = null;
      }
      this.shadowSystem?.destroy();
    });

    // Notify VineCurtainScene that the village is ready to reveal
    this.time.delayedCall(80, () => {
      this.game.events.emit('village:ready');
    });
  }

  _placeRectSprite(key, rect, originY = 1, animStartFrame = 0) {
    const cx = rect.x + rect.w / 2;
    const by = originY === 1 ? rect.y + rect.h : rect.y + rect.h / 2;
    const animKey = `${key}_idle`;
    if (this.anims.exists(animKey)) {
      const sprite = this.add.sprite(cx, by, key, 0).setOrigin(0.5, originY);
      sprite.setDisplaySize(rect.w, rect.h);
      const frameCount = this.anims.get(animKey)?.frames?.length || 1;
      const safeStart = ((animStartFrame % frameCount) + frameCount) % frameCount;
      sprite.play({ key: animKey, startFrame: safeStart });
      return sprite;
    }
    const sprite = this.add.image(cx, by, key).setOrigin(0.5, originY);
    sprite.setDisplaySize(rect.w, rect.h);
    return sprite;
  }

  _renderGround() {
    if (this.textures.exists('map_base')) {
      const mapImg = this.add.image(0, 0, 'map_base').setOrigin(0, 0).setDisplaySize(this.worldW, this.worldH).setDepth(0);
      if (this.renderer?.pipelines && this.textures.exists('map_tree_mask')) {
        try {
          const pipeline =
            this.renderer.pipelines.get('TreeBreeze') ||
            this.renderer.pipelines.add('TreeBreeze', new TreeBreezePipeline(this.game));
          const maskGlTex = this.textures.get('map_tree_mask')?.source?.[0]?.glTexture;
          if (pipeline && maskGlTex) {
            pipeline.setMaskTexture(maskGlTex);
            mapImg.setPipeline('TreeBreeze');
          }
        } catch (err) {
          console.warn('TreeBreezePipeline unavailable, rendering static base map:', err);
        }
      }
      return;
    }

    // Fallback procedural tile grid if map_base fails to load
    const ground = this.blueprint.layers.ground;
    for (let y = 0; y < ground.length; y += 1) {
      for (let x = 0; x < ground[y].length; x += 1) {
        const id = ground[y][x];
        const color = id === 1 ? 0xdfcaa8 : id === 2 ? 0x8be0db : 0x88b366;
        this.add
          .rectangle(x * this.tileSize, y * this.tileSize, this.tileSize, this.tileSize, color)
          .setOrigin(0, 0)
          .setDepth(0);
      }
    }
  }

  _renderLakes() {
    const lakes = this.blueprint.lakes || [];
    for (let i = 0; i < lakes.length; i += 1) {
      const lake = lakes[i];
      if (!this.textures.exists(lake.spriteKey)) continue;
      const r = lake.renderRect;
      if (!r) continue;
      const sprite = this.add
        .sprite(r.x + r.w / 2, r.y + r.h / 2, lake.spriteKey, 0)
        .setOrigin(0.5, 0.5)
        .setDisplaySize(r.w, r.h)
        .setDepth(3);
      const animKey = `${lake.spriteKey}_idle`;
      if (this.anims.exists(animKey)) {
        sprite.play({ key: animKey, startFrame: (i * 8) % 24 });
      }
    }
  }

  _createTalkBubble(x, y, depth, onClick) {
    let bubble;
    if (this.textures.exists('ui_talk_bubble')) {
      bubble = this.add
        .image(x, y, 'ui_talk_bubble')
        .setOrigin(0.5, 1)
        .setDepth(depth)
        .setVisible(false)
        .setInteractive({ useHandCursor: true });
      if (bubble.height > 0) {
        bubble.setScale(46 / bubble.height);
      }
      bubble.on('pointerdown', (pointer) => {
        if (isPointerOverUI(pointer?.event?.target)) return;
        onClick();
      });
    } else {
      bubble = this.add
        .text(x, y, '...', {
          fontSize: '18px',
          color: '#3c2a1a',
          backgroundColor: '#fbf3de',
          padding: { x: 8, y: 2 },
        })
        .setOrigin(0.5, 1)
        .setDepth(depth)
        .setVisible(false);
    }
    return bubble;
  }

  _renderProps() {
    const props = this.blueprint.props || [];
    for (let i = 0; i < props.length; i += 1) {
      const prop = props[i];
      if (!this.textures.exists(prop.spriteKey)) continue;
      const rect = prop.renderRect || {
        x: prop.tileX * this.tileSize,
        y: prop.tileY * this.tileSize,
        w: (prop.footprint?.w || 1) * this.tileSize,
        h: (prop.footprint?.h || 1) * this.tileSize,
      };
      const startFrame = (i * 7) % 20;

      if (prop.flat) {
        const flatImg = this._placeRectSprite(prop.spriteKey, rect, 0.5, startFrame);
        flatImg.setDepth(5);
      } else {
        const tallImg = this._placeRectSprite(prop.spriteKey, rect, 1, startFrame);
        tallImg.setDepth(tallImg.y + (prop.depthOffset || 0));
        if (!prop.noShadow && prop.spriteKey !== 'prop_well') {
          this.shadowSystem.attachShadow(tallImg, 10);
        }
        if (isSwayingTreePropKey(prop.spriteKey)) {
          const sway = computeTreeSwayConfig(tallImg.x, tallImg.y, false);
          tallImg.setAngle(-sway.angleDeg);
          this.tweens.add({
            targets: tallImg,
            angle: sway.angleDeg,
            duration: sway.durationMs,
            delay: sway.delayMs,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
          });
        }

        if (prop.dialogueId) {
          const talkName = prop.talkName || prop.id;
          const bubbleOffsetY = Math.max(100, rect.h + 6);
          const bubble = this._createTalkBubble(
            tallImg.x,
            tallImg.y - bubbleOffsetY,
            tallImg.y + 20,
            () => this._openNpcDialogue(record),
          );
          const record = {
            config: {
              id: prop.id,
              name: talkName,
              role: 'merchant',
              dialogueId: prop.dialogueId,
            },
            sprite: tallImg,
            controller: { setTalking() {}, faceToward() {} },
            bubble,
            bubbleOffsetY,
          };
          this.speechBubbles.set(prop.id, bubble);
          this.npcRecords.push(record);

          tallImg.setInteractive({ useHandCursor: true });
          tallImg.on('pointerdown', (pointer) => {
            if (isPointerOverUI(pointer?.event?.target)) return;
            const dist = Phaser.Math.Distance.Between(
              this.playerSprite.x,
              this.playerSprite.y,
              tallImg.x,
              tallImg.y,
            );
            if (dist <= 240) {
              this._openNpcDialogue(record);
            } else {
              this.uiHooks.showToast?.(`Walk closer to chat with ${talkName}.`);
            }
          });
        }
      }
    }
  }

  _createMedievalSignpost(x, y, label, depth) {
    const text = this.add
      .text(0, 0, label, {
        fontFamily: 'Georgia, Cambria, "Times New Roman", serif',
        fontSize: '14.5px',
        fontStyle: 'bold',
        color: '#382212',
        resolution: 2,
      })
      .setOrigin(0.5);

    const w = Math.ceil(text.width) + 38;
    const h = Math.ceil(text.height) + 18;
    const x0 = -w / 2;
    const y0 = -h / 2;

    const gfx = this.add.graphics();
    // 1. Soft warm drop shadow
    gfx.fillStyle(0x24160a, 0.36);
    gfx.fillRoundedRect(x0, y0 + 3, w, h, 4);

    // 2. Outer dark-ink outline & weathered bronze/wood rail
    gfx.fillStyle(0x75583a, 1);
    gfx.lineStyle(3, 0x281a0f, 1);
    gfx.fillRoundedRect(x0, y0, w, h, 4);
    gfx.strokeRoundedRect(x0, y0, w, h, 4);

    // 3. Two-tone aged cream parchment interior & fine inner double-rail line
    gfx.fillStyle(0xfaf0d6, 1);
    gfx.fillRoundedRect(x0 + 3.5, y0 + 3.5, w - 7, h - 7, 2);
    gfx.fillStyle(0xefe0be, 1);
    gfx.fillRect(x0 + 3.5, 0, w - 7, h / 2 - 3.5);
    gfx.lineStyle(1, 0x6b4f34, 0.68);
    gfx.strokeRoundedRect(x0 + 6, y0 + 6, w - 12, h - 12, 2);

    // 4. Four small bronze corner rivet plates
    const corners = [
      [x0 + 2, y0 + 2],
      [x0 + w - 10, y0 + 2],
      [x0 + 2, y0 + h - 10],
      [x0 + w - 10, y0 + h - 10],
    ];
    for (const [cx, cy] of corners) {
      gfx.fillStyle(0x8c7656, 1);
      gfx.lineStyle(1, 0x281a0f, 1);
      gfx.fillRect(cx, cy, 8, 8);
      gfx.strokeRect(cx, cy, 8, 8);
      gfx.fillStyle(0x3d3126, 1);
      gfx.fillCircle(cx + 4, cy + 4, 1.4);
    }

    // 5. Small botanical ivy leaf sprigs at TL and BR corners
    const drawSprig = (sx, sy, dir) => {
      gfx.lineStyle(1.5, 0x3b5323, 1);
      gfx.lineBetween(sx, sy + 2, sx + dir * 11, sy - 3);
      gfx.fillStyle(0x7fa352, 1);
      gfx.lineStyle(1, 0x261a10, 1);
      gfx.fillEllipse(sx + dir * 5, sy - 2, 9, 5);
      gfx.strokeEllipse(sx + dir * 5, sy - 2, 9, 5);
      gfx.fillStyle(0x5f803c, 1);
      gfx.fillEllipse(sx + dir * 10, sy - 0.5, 7.5, 4.5);
      gfx.strokeEllipse(sx + dir * 10, sy - 0.5, 7.5, 4.5);
    };
    drawSprig(x0 + 8, y0 + 1, 1);
    drawSprig(x0 + w - 8, y0 + h - 1, -1);

    return this.add.container(x, y, [gfx, text]).setDepth(depth);
  }

  _renderBuildings() {
    for (const b of this.blueprint.buildings || []) {
      const rect = b.renderRect || {
        x: b.tileX * this.tileSize,
        y: b.tileY * this.tileSize,
        w: (b.footprint?.w || 3) * this.tileSize,
        h: (b.footprint?.h || 3) * this.tileSize,
      };

      const sprite = this._placeRectSprite(b.spriteKey, rect, 1);
      sprite.setDepth(sprite.y);
      sprite.setInteractive({ useHandCursor: true });
      this.shadowSystem.attachShadow(sprite, 10);

      // Medieval parchment & bronze signpost (Option B)
      const badge = this._createMedievalSignpost(
        sprite.x,
        rect.y + 18,
        formatBuildingSignpostLabel(b),
        sprite.y + 10,
      );

      sprite.on('pointerdown', (pointer) => {
        if (isPointerOverUI(pointer?.event?.target)) return;
        this._handleBuildingClick(b);
      });

      this.buildingRecords.push({ data: b, sprite, badge });
    }
  }

  _renderExitTree() {
    const tree = this.blueprint.exitTree;
    if (!tree) return;
    const rect = tree.renderRect || {
      x: tree.tileX * this.tileSize,
      y: tree.tileY * this.tileSize,
      w: (tree.footprint?.w || 4) * this.tileSize,
      h: (tree.footprint?.h || 7) * this.tileSize,
    };

    this.exitTreeSprite = this._placeRectSprite(tree.spriteKey, rect, 1);
    this.exitTreeSprite.setDepth(this.exitTreeSprite.y);
    this.shadowSystem.attachShadow(this.exitTreeSprite, 10);
    const exitSway = computeTreeSwayConfig(this.exitTreeSprite.x, this.exitTreeSprite.y, true);
    this.exitTreeSprite.setAngle(-exitSway.angleDeg);
    this.tweens.add({
      targets: this.exitTreeSprite,
      angle: exitSway.angleDeg,
      duration: exitSway.durationMs,
      delay: exitSway.delayMs,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Medieval parchment & bronze exit plaque near trunk base (Option B)
    const labelY = rect.y + rect.h - 46;
    this.exitBadge = this._createMedievalSignpost(
      this.exitTreeSprite.x,
      labelY,
      'Exit · bay.is-a.dev',
      this.exitTreeSprite.y + 12,
    );
  }

  _renderAmbientCreatures() {
    const TARGET_SPIRIT_HEIGHT = 54;
    const allCreatures = this.blueprint.ambientCreatures || [];
    const spirits = allCreatures.filter((c) => c.type === 'spirit');
    const spiritPositions = pickRandomSpiritPositions(spirits, this.blueprint);
    let spiritIdx = 0;

    for (let i = 0; i < allCreatures.length; i += 1) {
      const c = allCreatures[i];
      let x;
      let y;
      if (c.type === 'spirit') {
        const sp = spiritPositions[spiritIdx] || tileToWorldCenter(c.tileX, c.tileY, this.tileSize);
        spiritIdx += 1;
        x = sp.x;
        y = sp.y;
      } else if (c.worldPos && Number.isFinite(c.worldPos.x) && Number.isFinite(c.worldPos.y)) {
        x = c.worldPos.x;
        y = c.worldPos.y;
      } else {
        const pos = tileToWorldCenter(c.tileX, c.tileY, this.tileSize);
        x = pos.x;
        y = pos.y + 20;
      }

      const sprite = this.add.sprite(x, y, c.spriteKey, 0).setOrigin(0.5, 1);
      if (c.type === 'spirit' && sprite.height > 0) {
        sprite.setScale(TARGET_SPIRIT_HEIGHT / sprite.height);
      } else if (c.type === 'monster' && sprite.height > 0) {
        const desiredH = c.heightPx || 96;
        sprite.setScale(desiredH / sprite.height);
      } else {
        sprite.setScale(c.type === 'monster' ? 1.05 : 0.92);
      }
      sprite.setDepth(sprite.y + (c.depthOffset || 0));
      this.shadowSystem.attachShadow(sprite, 10);
      this.creatures.push(
        new AmbientCreatureController({
          config: c,
          sprite,
          shadowSystem: this.shadowSystem,
          phaseOffset: i * 1.17,
        }),
      );
    }
  }

  _renderNpcs() {
    const TARGET_GUARD_HEIGHT = 135;
    const TARGET_VILLAGER_HEIGHT = 135;
    const allNpcs = this.blueprint.npcs || [];
    const walkMetricsCache = new Map();
    const getWalkMetrics = (spriteKey) => {
      const walkKey = this.textures.exists(`${spriteKey}_walk_left`)
        ? `${spriteKey}_walk_left`
        : this.textures.exists(`${spriteKey}_walk_right`)
          ? `${spriteKey}_walk_right`
          : null;
      if (!walkKey) return null;
      if (walkMetricsCache.has(walkKey)) return walkMetricsCache.get(walkKey);
      const tex = this.textures.get(walkKey);
      const f0 = tex?.frames?.[0] || tex?.frames?.['0'];
      const srcImg = tex?.getSourceImage?.();
      const metrics =
        srcImg && f0?.width && f0?.height
          ? measureSpritesheetVisualMetrics(srcImg, f0.width, f0.height)
          : null;
      walkMetricsCache.set(walkKey, metrics);
      return metrics;
    };

    for (let i = 0; i < allNpcs.length; i += 1) {
      const npc = allNpcs[i];
      const pos =
        (npc.role === 'guard' || npc.role === 'stationary' || npc.role === 'flyer') && npc.worldPos
          ? { x: npc.worldPos.x, y: npc.worldPos.y }
          : (() => {
              const p = tileToWorldCenter(npc.spawnTile.tileX, npc.spawnTile.tileY, this.tileSize);
              return { x: p.x, y: p.y + 26 };
            })();

      const initialTexKey =
        npc.role === 'flyer' && this.textures.exists(`${npc.spriteKey}_right`)
          ? `${npc.spriteKey}_right`
          : npc.spriteKey;
      const sprite = this.add.sprite(pos.x, pos.y, initialTexKey, 0).setOrigin(0.5, 1);
      if ((npc.role === 'guard' || npc.role === 'stationary') && sprite.height > 0) {
        const desiredH = npc.heightPx || TARGET_GUARD_HEIGHT;
        sprite.setScale(desiredH / sprite.height);
      } else if (npc.role === 'flyer' && sprite.height > 0) {
        const desiredH = npc.heightPx || 164;
        sprite.setScale(desiredH / sprite.height);
      } else if (npc.role === 'villager' && sprite.height > 0) {
        sprite.setScale(TARGET_VILLAGER_HEIGHT / sprite.height);
      }
      sprite.setDepth(sprite.y);
      sprite.setInteractive({ useHandCursor: true });
      if (npc.role === 'stationary' && this.anims.exists(`${npc.spriteKey}_idle`)) {
        sprite.play(`${npc.spriteKey}_idle`);
      }
      if (!npc.noShadow) {
        const ovalOpts =
          npc.spriteKey === 'npc_kite_kid'
            ? { radiusX: 26, radiusY: 7.6, offsetX: -2, offsetY: -4 }
            : npc.role === 'flyer'
              ? { radiusX: 34, radiusY: 9.5, offsetY: -2 }
              : npc.spriteKey === 'villager_2'
                ? { radiusX: 34, radiusY: 9.5, offsetY: -3 }
                : npc.spriteKey === 'villager_1'
                  ? { radiusX: 30, radiusY: 8.8, offsetY: -3 }
                  : { radiusX: 31, radiusY: 9.0, offsetY: -3 };
        this.shadowSystem.attachOvalShadow(sprite, 10, ovalOpts);
      }

      // Custom wooden-vine speech bubble icon shown when player enters proximity
      const bubbleOffsetY =
        npc.bubbleOffsetY ??
        (npc.role === 'flyer' ? 136 : Math.max(84, (sprite.displayHeight || 112) + 8));
      const bubble = this._createTalkBubble(
        sprite.x,
        sprite.y - bubbleOffsetY,
        sprite.y + 20,
        () => this._openNpcDialogue(record),
      );
      this.speechBubbles.set(npc.id, bubble);

      let controller;
      if (npc.role === 'villager') {
        controller = new VillagerController({
          config: npc,
          sprite,
          tileSize: this.tileSize,
          speed: npc.walkSpeed || 92,
          shadowSystem: this.shadowSystem,
          walkVisualMetrics: getWalkMetrics(npc.spriteKey),
        });
        this.villagers.push(controller);
      } else if (npc.role === 'flyer') {
        controller = new VillagerController({
          config: npc,
          sprite,
          tileSize: this.tileSize,
          speed: 115,
          shadowSystem: this.shadowSystem,
          horizontalOnly: Boolean(npc.horizontalOnly),
          lockedFacing: npc.lockedFacing || null,
          hoverConfig: npc.hoverConfig || {
            baseLiftPx: 17,
            idleBobPx: 2.4,
            moveBobPx: 4.8,
            idleBobSpeed: 2.2,
            moveBobSpeed: 5.2,
            idlePitchDeg: 1.0,
            movePitchDeg: 1.8,
          },
        });
        this.villagers.push(controller);
      } else {
        controller = new GuardController({
          config: npc,
          sprite,
          shadowSystem: this.shadowSystem,
        });
        this.guards.push(controller);
      }

      sprite.on('pointerdown', (pointer) => {
        if (isPointerOverUI(pointer?.event?.target)) return;
        const dist = Phaser.Math.Distance.Between(this.playerSprite.x, this.playerSprite.y, sprite.x, sprite.y);
        if (dist <= 240) {
          this._openNpcDialogue(record);
        } else {
          this.uiHooks.showToast?.(`Walk closer to chat with ${npc.name}.`);
        }
      });

      const record = { config: npc, sprite, controller, bubble, bubbleOffsetY };
      this.npcRecords.push(record);
    }
  }

  _renderPlayer() {
    const TARGET_PLAYER_HEIGHT = 112;
    const isBroomRider =
      this.selectedCharacterKey === 'player_1' || this.selectedCharacterKey === 'player_2';
    const targetPlayerHeight = isBroomRider ? 164 : TARGET_PLAYER_HEIGHT;
    const spawn = tileToWorldCenter(
      this.blueprint.playerSpawn.tileX,
      this.blueprint.playerSpawn.tileY,
      this.tileSize,
    );
    this.playerSprite = this.add.sprite(spawn.x, spawn.y + 24, this.selectedCharacterKey, 0).setOrigin(0.5, 1);
    if (this.playerSprite.height > 0) {
      this.playerSprite.setScale(targetPlayerHeight / this.playerSprite.height);
    }
    this.playerSprite.setDepth(this.playerSprite.y);
    this.shadowSystem.attachOvalShadow(this.playerSprite, 10, {
      radiusX: isBroomRider ? 34 : 30,
      radiusY: isBroomRider ? 9.5 : 8.8,
      offsetY: isBroomRider ? -2 : -3,
    });

    // Floating parchment-and-ink pill nameplate matching the Talk button style
    this.playerNameOffsetY = isBroomRider
      ? 146
      : (this.playerSprite.displayHeight || targetPlayerHeight) + 22;
    const nameText = this.add
      .text(0, 0, this.playerName, {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#3c2a1a',
      })
      .setOrigin(0.5);
    const pillW = Math.max(54, nameText.width + 28);
    const pillH = Math.max(26, nameText.height + 10);
    const pillR = pillH / 2;

    const pillGfx = this.add.graphics();
    // Subtle drop shadow matching .hud-btn-talk
    pillGfx.fillStyle(0x2f2014, 0.28);
    pillGfx.fillRoundedRect(-pillW / 2, -pillH / 2 + 3, pillW, pillH, pillR);
    // Warm parchment fill + dark-ink stroke
    pillGfx.fillStyle(0xfbf1dc, 1);
    pillGfx.lineStyle(3, 0x3c2a1a, 1);
    pillGfx.fillRoundedRect(-pillW / 2, -pillH / 2, pillW, pillH, pillR);
    pillGfx.strokeRoundedRect(-pillW / 2, -pillH / 2, pillW, pillH, pillR);
    // Soft top inner highlight line
    pillGfx.lineStyle(1, 0xffffff, 0.65);
    pillGfx.strokeRoundedRect(-pillW / 2 + 3, -pillH / 2 + 3, pillW - 6, pillH - 6, Math.max(4, pillR - 3));

    this.playerNameLabel = this.add
      .container(this.playerSprite.x, this.playerSprite.y - this.playerNameOffsetY, [pillGfx, nameText])
      .setDepth(this.playerSprite.y + 25);

    this.player = new PlayerController({
      sprite: this.playerSprite,
      spriteKey: this.selectedCharacterKey,
      walkableGrid: this.walkableGrid,
      tileSize: this.tileSize,
      speed: 270,
      audioManager: this.audioManager,
      shadowSystem: this.shadowSystem,
      onAutoWalkCancel: () => {
        this.game.events.emit('hud:autoWalkState', false);
      },
      hoverConfig: isBroomRider
        ? {
            baseLiftPx: 17,
            idleBobPx: 1.2,
            moveBobPx: 2.4,
            idleBobSpeed: 2.2,
            moveBobSpeed: 5.2,
            idlePitchDeg: 0.5,
            movePitchDeg: 0.9,
          }
        : null,
    });
  }

  _setupCamera() {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.worldW, this.worldH);
    this.hasCustomZoom = false;
    this._wasPortrait = this.scale.height > this.scale.width;
    this.targetZoom = clampCameraZoom(
      computeResponsiveZoom(this.scale.width, this.scale.height),
      this.scale.width,
      this.scale.height,
      this.worldW,
      this.worldH,
    );
    cam.setZoom(this.targetZoom);
    cam.centerOn(this.playerSprite.x, this.playerSprite.y);
    cam.startFollow(this.playerSprite, true, 0.12, 0.12);
    this.input.addPointer(1);
    this._pinchPrevDist = null;
  }

  _adjustZoom(delta) {
    this.hasCustomZoom = true;
    const base = this.targetZoom ?? this.cameras.main.zoom;
    this.targetZoom = clampCameraZoom(
      base + delta,
      this.scale.width,
      this.scale.height,
      this.worldW,
      this.worldH,
    );
  }

  _resetZoom() {
    this.hasCustomZoom = false;
    this.targetZoom = clampCameraZoom(
      computeResponsiveZoom(this.scale.width, this.scale.height),
      this.scale.width,
      this.scale.height,
      this.worldW,
      this.worldH,
    );
  }

  _handleZoomStep(delta) {
    if (delta === 0) this._resetZoom();
    else this._adjustZoom(delta);
  }

  _setupInput() {
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys({
      w: Phaser.Input.Keyboard.KeyCodes.W,
      a: Phaser.Input.Keyboard.KeyCodes.A,
      s: Phaser.Input.Keyboard.KeyCodes.S,
      d: Phaser.Input.Keyboard.KeyCodes.D,
      e: Phaser.Input.Keyboard.KeyCodes.E,
      enter: Phaser.Input.Keyboard.KeyCodes.ENTER,
      space: Phaser.Input.Keyboard.KeyCodes.SPACE,
      esc: Phaser.Input.Keyboard.KeyCodes.ESC,
    });

    const onInteractKeyDown = (event) => {
      const tag = event?.originalEvent?.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || event?.originalEvent?.target?.isContentEditable) {
        return;
      }
      if (this._isUiPaused()) return;
      if (this._lastDialogueClosedAt && performance.now() - this._lastDialogueClosedAt < 180) {
        return;
      }
      this._handleInteractKey();
    };

    this.keys.e.on('down', onInteractKeyDown);
    this.keys.enter.on('down', onInteractKeyDown);
    this.keys.space.on('down', onInteractKeyDown);
    this.keys.esc.on('down', () => {
      this.uiHooks.closeAllModals?.();
    });

    this.input.on('wheel', (pointer, _objs, _dx, deltaY) => {
      if (this._isUiPaused() || isPointerOverUI(pointer?.event?.target) || !deltaY) return;
      this._adjustZoom(deltaY > 0 ? -0.12 : 0.12);
    });

    this._onZoomKeyDown = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || e.target?.isContentEditable) return;
      if (this._isUiPaused()) return;
      if (e.key === '+' || e.key === '=') {
        this._adjustZoom(0.14);
      } else if (e.key === '-' || e.key === '_') {
        this._adjustZoom(-0.14);
      } else if (e.key === '0') {
        this._resetZoom();
      }
    };
    window.addEventListener('keydown', this._onZoomKeyDown);
  }

  _isUiPaused() {
    return Boolean(
      this.isExiting ||
        this.uiHooks.isPortfolioOpen?.() ||
        this.uiHooks.isDialogueOpen?.() ||
        this.uiHooks.isExitConfirmOpen?.(),
    );
  }

  _handleInteractKey() {
    if (this._isUiPaused()) return;
    if (this.isOnExitTrigger) {
      this._handleExitTreeAction();
    } else if (this.nearbyBuilding) {
      this._handleEnterBuildingAction();
    } else if (this.nearbyNpc) {
      this._openNpcDialogue(this.nearbyNpc);
    }
  }

  _handleBuildingClick(building) {
    if (this._isUiPaused()) return;
    const playerTile = worldToTile(this.playerSprite.x, this.playerSprite.y - 12, this.tileSize);
    const check = evaluateBuildingClick(playerTile, building, 20);
    if (!check.allowed) {
      this.audioManager?.playSfx('typewriter');
      this.uiHooks.showToast?.(check.message);
      return;
    }

    this.audioManager?.playSfx('buildingClick');

    // Already standing at the entrance tile
    if (
      playerTile.tileX === building.entranceTile.tileX &&
      playerTile.tileY === building.entranceTile.tileY
    ) {
      this._openPortfolioBuilding(building.id);
      return;
    }

    const path = findPath(this.walkableGrid, playerTile, building.entranceTile);
    if (path.length === 0) {
      this.uiHooks.showToast?.(`Cannot find a clear path to ${building.label}.`);
      return;
    }

    this.game.events.emit('hud:autoWalkState', true);
    this.player.setAutoWalkPath(path, () => {
      this.game.events.emit('hud:autoWalkState', false);
      this._openPortfolioBuilding(building.id);
    });
  }

  _handleMinimapLandmarkClick({ id, kind } = {}) {
    if (this._isUiPaused()) return;
    if (kind === 'building') {
      const building = this.blueprint.buildings?.find((b) => b.id === id);
      if (building) this._handleBuildingClick(building);
      return;
    }

    if (kind === 'exit' && this.blueprint.exitTree?.triggerTiles?.length) {
      const playerTile = worldToTile(this.playerSprite.x, this.playerSprite.y - 12, this.tileSize);
      let closest = this.blueprint.exitTree.triggerTiles[0];
      let bestDist = Infinity;
      for (const t of this.blueprint.exitTree.triggerTiles) {
        const d = Math.hypot(t.tileX - playerTile.tileX, t.tileY - playerTile.tileY);
        if (d < bestDist) {
          bestDist = d;
          closest = t;
        }
      }
      const check = evaluateBuildingClick(
        playerTile,
        { label: 'Giant Tree', entranceTile: closest },
        20,
      );
      if (!check.allowed) {
        this.audioManager?.playSfx('typewriter');
        this.uiHooks.showToast?.(check.message);
        return;
      }
      this.audioManager?.playSfx('buildingClick');
      if (playerTile.tileX === closest.tileX && playerTile.tileY === closest.tileY) {
        this._handleExitTreeAction();
        return;
      }
      const path = findPath(this.walkableGrid, playerTile, closest);
      if (path.length === 0) {
        this.uiHooks.showToast?.('Cannot find a clear path to Giant Tree.');
        return;
      }
      this.game.events.emit('hud:autoWalkState', true);
      this.player.setAutoWalkPath(path, () => {
        this.game.events.emit('hud:autoWalkState', false);
        this._handleExitTreeAction();
      });
    }
  }

  _openPortfolioBuilding(sectionId) {
    const data = this.registry.get('portfolioData');
    this.uiHooks.openPortfolioModal?.(sectionId, data);
  }

  _handleCancelAutoWalk() {
    this.player?.cancelAutoWalk(true);
    this.game.events.emit('hud:autoWalkState', false);
  }

  _handleEnterBuildingAction() {
    if (!this.nearbyBuilding || this._isUiPaused()) return;
    this.audioManager?.playSfx('buildingClick');
    this._openPortfolioBuilding(this.nearbyBuilding.id);
  }

  _handleTalkAction() {
    if (!this.nearbyNpc || this._isUiPaused()) return;
    this._openNpcDialogue(this.nearbyNpc);
  }

  _openNpcDialogue(record) {
    if (!record || this._isUiPaused()) return;
    this.activeNpc = record;
    record.controller.setTalking(true);
    record.controller.faceToward(this.playerSprite.x, this.playerSprite.y);
    this.player.cancelAutoWalk(true);

    const script = NPC_DIALOGUES[record.config.dialogueId] || {
      speakerName: record.config.name,
      role: record.config.role === 'guard' ? 'Dungeon Guard' : 'Villager',
      lines: ['Welcome to the village!'],
    };

    this.uiHooks.openDialogue?.({
      ...script,
      lines: formatDialogueLines(script.lines, this.playerName),
      onClose: () => {
        this._lastDialogueClosedAt = performance.now();
        if (this.activeNpc) {
          this.activeNpc.controller.setTalking(false);
          this.activeNpc = null;
        }
      },
    });
  }

  _handleExitTreeAction() {
    if (this.isExiting || !this.blueprint.exitTree) return;
    this.isExiting = true;
    this.game.events.emit('hud:contextUpdate', {
      showTalk: false,
      showEnter: false,
      showExit: false,
      autoWalking: false,
    });
    this.audioManager?.playSfx('buildingClick');

    this.exitTheme = resolveSavedTheme({
      storage: window.localStorage,
      prefersDark: window.matchMedia?.('(prefers-color-scheme: dark)')?.matches,
    });
    const exitUrl = buildProfileExitUrl({ theme: this.exitTheme });

    const tree = this.blueprint.exitTree;
    const rect = tree.renderRect;
    const targetX = rect ? rect.x + rect.w / 2 : this.exitTreeSprite.x;
    const targetY = this.playerSprite.y - (tree.climbDistancePx || 520);

    const climbDepth = Math.max(this.exitTreeSprite?.depth || 0, this.exitBadge?.depth || 0) + 20;
    this.playerNameLabel?.setVisible(false);
    this.uiHooks.startCloudAscent?.({ theme: this.exitTheme, mode: 'ascent' });

    this.player.startClimbExit(
      targetX,
      targetY,
      () => {
        if (this.uiHooks.completeCloudAscent) {
          this.uiHooks.completeCloudAscent(this.exitTheme, () => {
            window.location.href = exitUrl;
          });
        } else {
          window.location.href = exitUrl;
        }
      },
      climbDepth,
    );
  }

  _readInputVector() {
    let x = this.joystickVector.x || 0;
    let y = this.joystickVector.y || 0;

    if (this.cursors.left.isDown || this.keys.a.isDown) x -= 1;
    if (this.cursors.right.isDown || this.keys.d.isDown) x += 1;
    if (this.cursors.up.isDown || this.keys.w.isDown) y -= 1;
    if (this.cursors.down.isDown || this.keys.s.isDown) y += 1;

    return { x, y };
  }

  update(_time, delta) {
    const dt = Math.min(0.05, delta / 1000);
    const paused = this._isUiPaused();
    const input = paused ? { x: 0, y: 0 } : this._readInputVector();

    // Multi-touch pinch zoom on touch devices
    const p1 = this.input?.pointer1;
    const p2 = this.input?.pointer2;
    if (
      !paused &&
      p1?.isDown &&
      p2?.isDown &&
      !isPointerOverUI(p1.event?.target) &&
      !isPointerOverUI(p2.event?.target)
    ) {
      const dist = Phaser.Math.Distance.Between(p1.x, p1.y, p2.x, p2.y);
      if (this._pinchPrevDist && dist > 10) {
        const ratio = dist / this._pinchPrevDist;
        this.targetZoom = clampCameraZoom(
          (this.targetZoom ?? this.cameras.main.zoom) * ratio,
          this.scale.width,
          this.scale.height,
          this.worldW,
          this.worldH,
        );
      }
      this._pinchPrevDist = dist;
    } else {
      this._pinchPrevDist = null;
    }

    // Smooth camera zoom interpolation
    const zoomCam = this.cameras.main;
    if (Number.isFinite(this.targetZoom)) {
      if (Math.abs(zoomCam.zoom - this.targetZoom) > 0.002) {
        zoomCam.setZoom(Phaser.Math.Linear(zoomCam.zoom, this.targetZoom, Math.min(1, dt * 12)));
      } else if (zoomCam.zoom !== this.targetZoom) {
        zoomCam.setZoom(this.targetZoom);
      }
    }

    this.player?.update(dt, input, paused && !this.isExiting);
    if (this.isExiting && this.player?.climbing) {
      this.uiHooks.updateCloudAscent?.(this.player.climbProgress, this.exitTheme);
    }
    if (this.playerNameLabel && this.playerSprite && !this.isExiting) {
      this.playerNameLabel.setPosition(
        this.playerSprite.x,
        this.playerSprite.y - (this.playerNameOffsetY || 124) - (this.player?.hoverLiftPx || 0),
      );
      this.playerNameLabel.setDepth(this.playerSprite.y + 25);
    }

    for (const v of this.villagers) {
      v.stepState(dt);
    }
    for (const g of this.guards) {
      g.update(dt);
    }
    for (const c of this.creatures) {
      c.update(dt);
    }

    this.game.events.emit('hud:playerPos', {
      x: this.playerSprite.x,
      y: this.playerSprite.y,
      worldW: this.worldW,
      worldH: this.worldH,
    });

    if (this.isExiting) return;

    // Proximity checks for NPCs (1.8 tiles = 216 px)
    let closestNpc = null;
    let closestDist = 216;
    for (const rec of this.npcRecords) {
      const dist = Phaser.Math.Distance.Between(
        this.playerSprite.x,
        this.playerSprite.y,
        rec.sprite.x,
        rec.sprite.y,
      );
      const isNear = dist <= 216;
      const offsetY = rec.bubbleOffsetY ?? 118;
      rec.bubble.setPosition(
        rec.sprite.x,
        rec.sprite.y - offsetY - (rec.sprite.hoverLiftPx || 0) + Math.sin(_time * 0.006) * 4,
      );
      rec.bubble.setDepth(rec.sprite.y + 30);
      rec.bubble.setVisible(isNear && !paused);
      if (dist <= closestDist) {
        closestDist = dist;
        closestNpc = rec;
      }
    }
    this.nearbyNpc = closestNpc;

    // Proximity checks for main portfolio buildings & Exit Tree
    this.nearbyBuilding = findNearbyBuilding(
      this.playerSprite.x,
      this.playerSprite.y,
      this.blueprint.buildings,
      this.tileSize,
    );

    this.isOnExitTrigger = isNearExitTree(
      this.playerSprite.x,
      this.playerSprite.y,
      this.blueprint.exitTree,
      this.tileSize,
    );

    const cam = this.cameras.main;
    const screenX = (this.playerSprite.x - cam.worldView.x) * cam.zoom;
    const screenY = (this.playerSprite.y - 46 - cam.worldView.y) * cam.zoom;

    this.game.events.emit('hud:contextUpdate', {
      showTalk: Boolean(this.nearbyNpc) && !paused,
      talkLabel: this.nearbyNpc ? `Talk: ${this.nearbyNpc.config.name}` : 'Talk',
      showEnter: Boolean(this.nearbyBuilding) && !this.player.isAutoWalking() && !paused,
      enterLabel: this.nearbyBuilding ? formatBuildingButtonLabel(this.nearbyBuilding) : 'Enter',
      showExit: this.isOnExitTrigger && !paused,
      autoWalking: this.player.isAutoWalking(),
      anchor: { x: screenX, y: screenY },
    });
  }
}
