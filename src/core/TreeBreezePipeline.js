import Phaser from 'phaser';

const TREE_BREEZE_FRAG = [
  '#define SHADER_NAME PHASER_TREE_BREEZE_FS',
  '#ifdef GL_FRAGMENT_PRECISION_HIGH',
  'precision highp float;',
  '#else',
  'precision mediump float;',
  '#endif',
  'uniform sampler2D uMainSampler;',
  'uniform sampler2D uMaskSampler;',
  'uniform float uTime;',
  'varying vec2 outTexCoord;',
  'varying float outTintEffect;',
  'varying vec4 outTint;',
  'void main ()',
  '{',
  '    vec2 uv = outTexCoord;',
  '    float w = texture2D(uMaskSampler, outTexCoord).r;',
  '    if (w > 0.004)',
  '    {',
  '        float wave1 = sin(uTime * 1.55 + outTexCoord.x * 26.0 + outTexCoord.y * 14.0);',
  '        float wave2 = sin(uTime * 2.55 - outTexCoord.x * 17.0 + outTexCoord.y * 23.0);',
  '        float dx = (wave1 * 0.72 + wave2 * 0.28) * 0.00068 * w;',
  '        float dy = cos(uTime * 1.35 + outTexCoord.x * 20.0 - outTexCoord.y * 16.0) * 0.00016 * w;',
  '        uv = clamp(outTexCoord - vec2(dx, dy), 0.0, 1.0);',
  '    }',
  '    vec4 texture = texture2D(uMainSampler, uv);',
  '    vec4 texel = vec4(outTint.bgr * outTint.a, outTint.a);',
  '    vec4 color = texture * texel;',
  '    if (outTintEffect == 1.0)',
  '    {',
  '        color.rgb = mix(texture.rgb, outTint.bgr * outTint.a, texture.a);',
  '    }',
  '    else if (outTintEffect == 2.0)',
  '    {',
  '        color = texel;',
  '    }',
  '    gl_FragColor = color;',
  '}',
].join('\n');

/**
 * Custom SinglePipeline WebGL shader that gently sways baked village tree canopies
 * on base-map.webp using a downscaled grayscale sway mask (uMaskSampler), while
 * keeping roads, jagged grass fringes, tree trunks, rocks, and lakes completely still.
 */
export class TreeBreezePipeline extends Phaser.Renderer.WebGL.Pipelines.SinglePipeline {
  constructor(game) {
    super({
      game,
      fragShader: TREE_BREEZE_FRAG,
    });
    this.maskGlTexture = null;
  }

  setMaskTexture(glTexture) {
    this.maskGlTexture = glTexture || null;
  }

  onBind() {
    super.onBind();
    this.set1f('uTime', (this.game?.loop?.time || 0) * 0.001);
    if (this.maskGlTexture?.webGLTexture) {
      this.bindTexture(this.maskGlTexture, 1);
      this.set1i('uMaskSampler', 1);
      this.gl.activeTexture(this.gl.TEXTURE0);
    }
  }
}
