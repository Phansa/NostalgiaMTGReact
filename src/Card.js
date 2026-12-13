import React from 'react';

// One card image. source is a full URL (Scryfall CDN) or a path under public/.
// Foil cards get a hue rotation.
let Card = function statelessFunctionComponentClass(props) {
  let style = {
    margin: '10px 5px 0px 5px',
    width: '213px',
    height: '297px',
    borderRadius: '10px',
  };
  if (props.foil) {
    style.filter = 'hue-rotate(90deg)';
  }

  return (
    <img src={props.source} style={style} alt={props.name || ''} title={props.name || ''}/>
  );
};

export default Card;
