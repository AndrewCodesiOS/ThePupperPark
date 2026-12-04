import { describe, expect, it, vi } from 'vitest';
import {
  ParkExpansionCutscene,
  buildExpansionWaveSchedule,
  shortestAngleDelta
} from '../render/expansionCutscene';

describe('ParkExpansionCutscene', () => {
  it('builds a symmetric 15-tile outer-rim wave culminating at keystone (7,7)', () => {
    const wave = buildExpansionWaveSchedule(0.95, 0.21, 0.62);
    expect(wave).toHaveLength(15);

    const keys = new Set(wave.map(w => `${w.gx},${w.gy}`));
    expect(keys.size).toBe(15);
    for (const item of wave) {
      expect(item.gx === 7 || item.gy === 7).toBe(true);
    }

    const keystone = wave.find(w => w.gx === 7 && w.gy === 7);
    expect(keystone?.isKeystone).toBe(true);
    expect(keystone?.waveIndex).toBe(7);

    // Keystone starts strictly after all non-keystone tiles
    const maxOtherStart = Math.max(...wave.filter(w => !w.isKeystone).map(w => w.startSec));
    expect(keystone!.startSec).toBeGreaterThan(maxOtherStart);
  });

  it('wraps shortestAngleDelta across the -PI / PI seam', () => {
    expect(shortestAngleDelta(Math.PI * 0.9, -Math.PI * 0.9)).toBeCloseTo(Math.PI * 0.2, 4);
    expect(shortestAngleDelta(-Math.PI * 0.9, Math.PI * 0.9)).toBeCloseTo(-Math.PI * 0.2, 4);
    expect(shortestAngleDelta(0.5, 0)).toBeCloseTo(-0.5, 4);
  });

  it('progresses cleanly through anticipation -> rising -> celebration -> outro -> idle and fires all 15 tile callbacks', () => {
    const cutscene = new ParkExpansionCutscene();
    const onTileStart = vi.fn();
    const onTileLand = vi.fn();
    const onCelebrationStart = vi.fn();
    const onOutroStart = vi.fn();
    const onFinish = vi.fn();
    const callbacks = { onTileStart, onTileLand, onCelebrationStart, onOutroStart, onFinish };

    cutscene.start({
      startAngle: 1.2,
      startZoom: 1.25,
      targetAngle: 0,
      targetZoom: 1,
      parkName: 'Sunny Meadow'
    });

    expect(cutscene.isActive()).toBe(true);
    expect(cutscene.getPhase()).toBe('anticipation');
    expect(cutscene.getBaseIslandSize()).toBe(7);
    expect(cutscene.getGridCenterCoordinate()).toBeCloseTo(3.5, 2);

    // Outer tiles are hidden during anticipation, interior tiles remain visible at rest
    expect(cutscene.getTileRiseState(7, 7, 1).visible).toBe(false);
    expect(cutscene.getTileRiseState(3, 3, 1)).toMatchObject({
      isNewTile: false,
      visible: true,
      offsetY: 0,
      alpha: 1,
      landed: true
    });

    const seenPhases = new Set<string>([cutscene.getPhase()]);
    for (let i = 0; i < 80; i++) {
      cutscene.step(0.1, callbacks);
      seenPhases.add(cutscene.getPhase());
    }

    expect(seenPhases.has('anticipation')).toBe(true);
    expect(seenPhases.has('rising')).toBe(true);
    expect(seenPhases.has('celebration')).toBe(true);
    expect(seenPhases.has('outro')).toBe(true);
    expect(cutscene.isActive()).toBe(false);
    expect(cutscene.getPhase()).toBe('idle');
    expect(cutscene.getBaseIslandSize()).toBe(8);
    expect(cutscene.getGridCenterCoordinate()).toBe(4);

    expect(onTileStart).toHaveBeenCalledTimes(15);
    expect(onTileLand).toHaveBeenCalledTimes(15);
    expect(onCelebrationStart).toHaveBeenCalledTimes(1);
    expect(onOutroStart).toHaveBeenCalledTimes(1);
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it('supports immediate skip and reduced-motion condensed timeline with zero screen shake', () => {
    const cutscene = new ParkExpansionCutscene();
    const onFinish = vi.fn();

    cutscene.start({ startAngle: 0.4, startZoom: 1.1, reducedMotion: true });
    expect(cutscene.getTotalDuration()).toBeLessThan(3.2);

    cutscene.step(0.1, { onFinish });
    const cam = cutscene.getCameraState();
    expect(cam.shakeX).toBe(0);
    expect(cam.shakeY).toBe(0);

    cutscene.skip({ onFinish });
    expect(cutscene.isActive()).toBe(false);
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(cutscene.getTileRiseState(7, 7, 1).landed).toBe(true);
  });
});
