import React from 'react';

const money = (n) => '$' + n.toFixed(2);

// One card. In slow mode a card starts face down and flips when clicked.
// card: { src, foilValue, name, tcgplayerId, price, foilPrice }
let Card = function DecoCard(props) {
  const card = props.card;
  const faceDown = !!props.faceDown;
  const price = card.foilValue ? card.foilPrice : card.price;
  const tcgUrl = card.tcgplayerId ? `https://www.tcgplayer.com/product/${card.tcgplayerId}` : null;

  return (
    <figure className={'Deco-card' + (card.foilValue ? ' is-foil' : '') + (faceDown ? ' is-down' : '')}>
      <div
        className="Deco-card-flip"
        onClick={faceDown ? props.onReveal : undefined}
        title={faceDown ? 'Click to reveal' : card.name || ''}
      >
        <div className="Deco-card-face Deco-card-front">
          <img src={card.src} alt={card.name || ''} />
          {card.foilValue && <span className="Deco-foil-sheen" />}
        </div>
        <div className="Deco-card-face Deco-card-back" aria-hidden="true">
          <span className="Deco-back-fan" />
          <span className="Deco-back-diamond" />
        </div>
      </div>
      <figcaption className="Deco-caption">
        {faceDown ? (
          <span className="Deco-caption-hidden">&#9670; &#9670; &#9670;</span>
        ) : tcgUrl ? (
          <a href={tcgUrl} target="_blank" rel="noopener noreferrer">
            {card.foilValue && <span className="Deco-foil-tag">Foil</span>}
            {card.foilValue ? '' : 'TCGplayer '}{price !== undefined ? money(price) : '·  view'}
          </a>
        ) : (
          <span className="Deco-caption-hidden">{card.foilValue ? 'Foil' : ' '}</span>
        )}
      </figcaption>
    </figure>
  );
};

export { money };
export default Card;
