import React from 'react';
import BoosterPack from './BoosterPack.js';

// The tear line: a jagged edge about 16% down the pack.
const TEAR = [0, 16.5, 6, 14.5, 12, 17.5, 19, 15, 26, 17, 33, 14.2, 40, 16.8, 47, 15.1, 54, 17.6, 61, 14.6,
  68, 16.9, 75, 15.2, 82, 17.4, 89, 14.8, 95, 16.6, 100, 15.4];
const tearPoints = () => {
  const pts = [];
  for (let i = 0; i < TEAR.length; i += 2) pts.push(`${TEAR[i]}% ${TEAR[i + 1]}%`);
  return pts;
};
const TOP_CLIP = `polygon(0 0, 100% 0, ${tearPoints().reverse().join(', ')})`;
const BODY_CLIP = `polygon(${tearPoints().join(', ')}, 100% 100%, 0 100%)`;

// Full-screen moment before a pack from the carousel opens: the pack shakes, its top
// strip tears off along a jagged edge and flies away, then the body drops out of view.
// Click or Space skips it (handled by App).
let RipOverlay = function RipOverlay(props) {
  const { set, art, index } = props;
  const pack = <BoosterPack set={set} art={art} index={index || 0} onPick={() => {}} disabled />;
  return (
    <div className="Rip-overlay" role="presentation">
      <div className="Rip-stage">
        <div className="Rip-pack">
          <div className="Rip-half Rip-top" style={{ clipPath: TOP_CLIP, WebkitClipPath: TOP_CLIP }}>{pack}</div>
          <div className="Rip-half Rip-body" style={{ clipPath: BODY_CLIP, WebkitClipPath: BODY_CLIP }}>{pack}</div>
          <div className="Rip-flash" />
        </div>
      </div>
      <p className="Rip-hint">Opening {set.name}&hellip; click or press Space to skip</p>
    </div>
  );
};

export const RIP_MS = 1450;
export default RipOverlay;
