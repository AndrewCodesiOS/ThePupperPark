import { describe, expect, it, vi } from 'vitest';
import {
  ParkPrestigeCutscene,
  computePrestigeFlashAlpha
} from '../render/prestigeCutscene';

describe('ParkPrestigeCutscene', () => {
  it('computes a smooth warm flash envelope peaking at apexCommit and capped in reduced-motion mode', () => {
    expect(computePrestigeFlashAlpha(1.0, 3.35, false)).toBe(0);
    expect(computePrestigeFlashAlpha(3.35, 3.35, false)).toBeCloseTo(0.94, 4);
    expect(computePrestigeFlashAlpha(3.35, 3.35, true)).toBeCloseTo(0.42, 4);
    expect(computePrestigeFlashAlpha(3.8, 3.35, false)).toBeGreaterThan(0);
    expect(computePrestigeFlashAlpha(3.8, 3.35, false)).toBeLessThan(0.94);
    expect(computePrestigeFlashAlpha(5.0, 3.35, false)).toBe(0);
  });

  it('progresses cleanly through ascension -> apex -> rebirth -> outro -> idle and fires commit exactly once', () => {
    const cutscene = new ParkPrestigeCutscene();
    const onApexStart = vi.fn();
    const onApexCommit = vi.fn();
    const onRebirthStart = vi.fn();
    const onOutroStart = vi.fn();
    const onFinish = vi.fn();
    const callbacks = { onApexStart, onApexCommit, onRebirthStart, onOutroStart, onFinish };

    cutscene.start({
      startAngle: 0.4,
      startZoom: 1.15,
      targetAngle: 0,
      targetZoom: 1,
      parkName: 'Starlight Grove',
      targetRank: 2,
      boneMult: 1.25,
      magicMult: 1.25,
      boneCapLabel: '75M',
      shinyBoost: 1.25,
      carriedShiniesCount: 3
    });

    expect(cutscene.isActive()).toBe(true);
    expect(cutscene.getPhase()).toBe('ascension');
    expect(cutscene.hasCommitted()).toBe(false);

    const seenPhases = new Set<string>([cutscene.getPhase()]);
    for (let i = 0; i < 90; i++) {
      cutscene.step(0.1, callbacks);
      seenPhases.add(cutscene.getPhase());
    }

    expect(seenPhases.has('ascension')).toBe(true);
    expect(seenPhases.has('apex')).toBe(true);
    expect(seenPhases.has('rebirth')).toBe(true);
    expect(seenPhases.has('outro')).toBe(true);
    expect(cutscene.isActive()).toBe(false);
    expect(cutscene.getPhase()).toBe('idle');
    expect(cutscene.hasCommitted()).toBe(true);

    expect(onApexStart).toHaveBeenCalledTimes(1);
    expect(onApexCommit).toHaveBeenCalledTimes(1);
    expect(onRebirthStart).toHaveBeenCalledTimes(1);
    expect(onOutroStart).toHaveBeenCalledTimes(1);
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it('guarantees onApexCommit still executes immediately when skipped early', () => {
    const cutscene = new ParkPrestigeCutscene();
    const onApexCommit = vi.fn();
    const onFinish = vi.fn();

    cutscene.start({
      startAngle: 0,
      startZoom: 1,
      targetRank: 1,
      boneMult: 1.1,
      magicMult: 1.1,
      boneCapLabel: '50M',
      shinyBoost: 1.1,
      carriedShiniesCount: 0
    });

    cutscene.step(0.4, { onApexCommit, onFinish });
    expect(onApexCommit).not.toHaveBeenCalled();

    cutscene.skip({ onApexCommit, onFinish });
    expect(cutscene.isActive()).toBe(false);
    expect(cutscene.hasCommitted()).toBe(true);
    expect(onApexCommit).toHaveBeenCalledTimes(1);
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it('uses a calm condensed timeline with zero screen shake in reduced-motion mode', () => {
    const cutscene = new ParkPrestigeCutscene();
    cutscene.start({
      startAngle: 0.6,
      startZoom: 1.1,
      reducedMotion: true,
      isPreview: true,
      targetRank: 1,
      boneMult: 1.05,
      magicMult: 1.05,
      boneCapLabel: '50M',
      shinyBoost: 1.05,
      carriedShiniesCount: 1
    });

    expect(cutscene.getTotalDuration()).toBeLessThan(3.6);
    expect(cutscene.getIsPreview()).toBe(true);

    for (let i = 0; i < 15; i++) {
      cutscene.step(0.1);
      const cam = cutscene.getCameraState();
      expect(cam.shakeX).toBe(0);
      expect(cam.shakeY).toBe(0);
    }
  });
});
