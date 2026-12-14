import React, { Component } from 'react';
import BoosterPack from './BoosterPack.js';

// A hall of fame across Magic's history, oldest first (28 sets). Sets missing from the data are skipped.
export const FEATURED = [
  'LEA', 'ARN', 'LEG', 'ICE', 'MIR', 'TMP', 'USG', 'INV', 'ODY', 'ONS', 'MRD', 'RAV', 'TSP',
  'LRW', 'ALA', 'ZEN', 'ISD', 'RTR', 'KTK', 'DOM', 'ELD', 'MH2', 'NEO', '2X2', 'DMU', 'BLB', 'MKM', 'TRK',
];

const era = (year) =>
  year < 2000 ? 'The Golden Age'
    : year < 2010 ? 'The Silver Age'
    : year < 2020 ? 'The Modern Age'
    : year >= 2022 && year <= 2023 ? 'The Junk Wax Era'
    : 'The Present Day';

const AUTO_MS = 3800;
const VISIBLE = 4; // packs shown on each side of the centre

// Coverflow-style carousel of booster packs. Click the centre pack to open it,
// a side pack to bring it forward; arrows, keys and the diamonds also move it.
class PackCarousel extends Component {
  constructor(props) {
    super(props);
    this.state = { active: Math.max(0, props.sets.length - 1), paused: false };
  }

  componentDidMount() {
    this.timer = setInterval(() => {
      if (!this.state.paused) this.move(-1);
    }, AUTO_MS);
    document.addEventListener('keydown', this.handleKey);
  }

  componentWillUnmount() {
    clearInterval(this.timer);
    document.removeEventListener('keydown', this.handleKey);
  }

  componentWillReceiveProps(next) {
    if (next.sets.length !== this.props.sets.length) this.setState({ active: Math.max(0, next.sets.length - 1) });
  }

  handleKey = (e) => {
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === 'ArrowLeft') this.userMove(-1);
    else if (e.key === 'ArrowRight') this.userMove(1);
  };

  move = (step) => {
    const n = this.props.sets.length;
    if (n) this.setState((s) => ({ active: (s.active + step + n) % n }));
  };

  // Any user action stops the auto-rotation for good.
  userMove = (step) => {
    this.setState({ paused: true });
    this.move(step);
  };

  goTo = (i) => this.setState({ active: i, paused: true });

  openCentre = () => {
    const set = this.props.sets[this.state.active];
    if (set && !this.props.disabled) this.props.onPick(set, this.state.active);
  };

  pick = (set) => {
    const i = this.props.sets.indexOf(set);
    if (i === this.state.active) this.props.onPick(set, i);
    else this.goTo(i);
  };

  render() {
    const { sets, disabled, onPick, onSurprise } = this.props;
    const { active } = this.state;
    const n = sets.length;
    if (!n) return null;
    const current = sets[active];

    return (
      <section className="Deco-carousel" onMouseEnter={() => this.setState({ paused: true })}>
        <h2 className="Deco-shelf-title">The Hall of Packs</h2>
        <div className="Deco-stage">
          <button className="Deco-arrow Deco-arrow-left" onClick={() => this.userMove(-1)} aria-label="Previous pack"><span>&#10094;</span></button>
          <div className="Deco-stage-inner">
            {sets.map((set, i) => {
              let d = i - active;
              if (d > n / 2) d -= n;
              if (d < -n / 2) d += n;
              const abs = Math.abs(d);
              const style = {
                transform: `translateX(${d === 0 ? 0 : Math.sign(d) * (90 + abs * 115)}px) translateZ(${-abs * 140}px) rotateY(${d === 0 ? 0 : d > 0 ? -38 : 38}deg) scale(${d === 0 ? 1.12 : 1})`,
                zIndex: 100 - abs,
                opacity: abs > VISIBLE ? 0 : 1 - abs * 0.14,
                pointerEvents: abs > VISIBLE ? 'none' : 'auto',
              };
              return (
                <div key={set.code} className={'Deco-slot' + (d === 0 ? ' is-centre' : '')} style={style}>
                  <BoosterPack set={set} index={i} art={(this.props.art || {})[set.code]} onPick={this.pick} disabled={disabled} />
                </div>
              );
            })}
          </div>
          <button className="Deco-arrow Deco-arrow-right" onClick={() => this.userMove(1)} aria-label="Next pack"><span>&#10095;</span></button>
          <div className="Deco-spotlight" aria-hidden="true" />
        </div>

        <div className="Deco-plaque">
          <p className="Deco-plaque-era">{era(+current.releaseDate.slice(0, 4))} &middot; {current.releaseDate.slice(0, 4)}</p>
          <p className="Deco-plaque-name">{current.name}</p>
          <div className="Deco-plaque-actions">
            <button className="Deco-button" onClick={() => onPick(current, active)} disabled={disabled}>Open this pack</button>
            <button className="Deco-button Deco-button-ghost" onClick={onSurprise} disabled={disabled}>Surprise me</button>
          </div>
        </div>

        <div className="Deco-dots">
          {sets.map((set, i) => (
            <button
              key={set.code}
              className={'Deco-dot' + (i === active ? ' is-active' : '')}
              onClick={() => this.goTo(i)}
              aria-label={set.name}
              title={`${set.name} (${set.releaseDate.slice(0, 4)})`}
            />
          ))}
        </div>
      </section>
    );
  }
}

export default PackCarousel;
