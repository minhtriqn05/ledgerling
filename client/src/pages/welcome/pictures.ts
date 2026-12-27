import coinTall from '../../assets/welcome/coin-tall.webp';
import coinWide from '../../assets/welcome/coin-wide.webp';
import dawnTall from '../../assets/welcome/dawn-tall.webp';
import dawnWide from '../../assets/welcome/dawn-wide.webp';
import duskTall from '../../assets/welcome/dusk-tall.webp';
import duskWide from '../../assets/welcome/dusk-wide.webp';
import latePanel from '../../assets/welcome/late-panel.webp';
import mapTall from '../../assets/welcome/map-tall.webp';
import mapWide from '../../assets/welcome/map-wide.webp';
import nightTall from '../../assets/welcome/night-tall.webp';
import nightWide from '../../assets/welcome/night-wide.webp';
import noonTall from '../../assets/welcome/noon-tall.webp';
import noonWide from '../../assets/welcome/noon-wide.webp';

// The same valley at four hours, drawn by client/scripts/terraces.mjs. wide: 2560 x 1440, tall: 1080 x 1920.
// map: red is how far away a point is (for the mist), green is where the water is (for the glitter).
export const FILM_PICTURES = {
  night: { wide: nightWide, tall: nightTall },
  dawn: { wide: dawnWide, tall: dawnTall },
  noon: { wide: noonWide, tall: noonTall },
  dusk: { wide: duskWide, tall: duskTall },
  map: { wide: mapWide, tall: mapTall },
};

// Eleven at night, for the last moment of the day. The other ones are the scenes of the app (components/Scene).
export const LATE = latePanel;

// The coin of the film as a picture with nothing around it
export const COIN = { wide: coinWide, tall: coinTall };
