import React from 'react';

// An original Art Deco booster wrapper drawn in CSS: no real pack art or logos.
// Five blue-and-gold colourways, staggered so neighbours in the 5 x 5 grid differ.
const PALETTES = ['lapis', 'gilt', 'midnight', 'royal', 'ivory'];

const prettyType = (t) => (t ? t.replace(/-/g, ' ') : '');

let BoosterPack = function BoosterPack(props) {
  const { set, index } = props;
  const palette = PALETTES[(index + Math.floor(index / 5) * 2) % PALETTES.length];
  const booster = ['play', 'draft', 'set', 'default'].find((t) => set.boosterTypes.indexOf(t) >= 0) || set.boosterTypes[0];

  return (
    <button
      className={'Deco-pack Deco-pack-' + palette}
      onClick={() => props.onPick(set)}
      disabled={props.disabled}
      title={`Open a ${prettyType(booster)} booster of ${set.name}`}
    >
      <span className="Deco-pack-crimp Deco-pack-crimp-top" />
      <span className="Deco-pack-body">
        <span className="Deco-pack-fan" />
        <span className="Deco-pack-year">{set.releaseDate.slice(0, 4)}</span>
        <span className="Deco-pack-medallion">
          <span>{set.code}</span>
        </span>
        <span className="Deco-pack-name">{set.name}</span>
        <span className="Deco-pack-type">{prettyType(booster)} booster</span>
        <span className="Deco-pack-chevrons" />
      </span>
      <span className="Deco-pack-crimp Deco-pack-crimp-bottom" />
    </button>
  );
};

export default BoosterPack;
