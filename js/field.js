// The championship's teams and drivers. All invented.
import { tr } from './lang.js';
/** base, second, trim: the livery. cut: which pattern it uses. */
export const TEAMS = [
  { id: 'VOL', name: 'Volta Ràpida', base: '#a8265c', second: '#a9ccc2', trim: '#b9c43c', cut: 0, sponsor: 'LLAMP ENERGIA' },
  { id: 'GRE', name: 'Gregal', base: '#4a2aa8', second: '#f4f1ea', trim: '#ff5a3c', cut: 1, sponsor: 'GREGAL' },
  { id: 'MES', name: 'Mestral Racing', base: '#123a8c', second: '#ffcf2e', trim: '#e8ecf4', cut: 2, sponsor: 'NÚVOL DADES' },
  { id: 'GAR', name: 'Garbí Motorsport', base: '#ef6a14', second: '#16233f', trim: '#ffffff', cut: 3, sponsor: 'GARBÍ AIR' },
  { id: 'SAR', name: 'Sardana', base: '#0b5b46', second: '#c9e04a', trim: '#f2f2ea', cut: 4, sponsor: 'SARDANA' },
  { id: 'NAC', name: 'Nacella', base: '#d5d9dc', second: '#0a8f94', trim: '#15171b', cut: 4, sponsor: 'NACELLA CAFÈ' },
  { id: 'ONA', name: 'Ona Blava', base: '#2aa7e0', second: '#ffffff', trim: '#e23a7d', cut: 2, sponsor: 'ONA BLAVA' },
  { id: 'PEN', name: 'Penyal', base: '#1a1b20', second: '#c8a24a', trim: '#efe7d2', cut: 3, sponsor: 'PENYAL' },
  { id: 'BOI', name: 'Boira Works', base: '#f2c312', second: '#17181c', trim: '#ffffff', cut: 1, sponsor: 'BOIRA' },
  { id: 'MON', name: 'Montsec', base: '#ecebe6', second: '#c3281f', trim: '#1c3c78', cut: 4, sponsor: 'AIGUA MONTSEC' }];
/** team, number, code. pace: outright speed, 1 the best. rain, start, care (tyres), nerve (attack), steady (few mistakes), guard (defence): 0..1. */
const D = (name, code, team, no, pace, rain, start, care, nerve, steady, guard) => ({ name, code, team, no, pace, rain, start, care, nerve, steady, guard });
export const DRIVERS = [
  D('Vidal', 'VID', 1, 7, 1, .7, .8, .6, .8, .9, .7), D('Okafor', 'OKA', 2, 12, .97, .9, .7, .7, .9, .7, .8), D('Lindqvist', 'LIN', 3, 21, .93, 1, .5, .9, .5, 1, .4), D('Marchetti', 'MAR', 1, 16, .9, .5, .9, .4, 1, .5, .9), D('Tanaka', 'TAN', 4, 3, .86, .8, .8, .8, .7, .8, .5),
  D('Duarte', 'DUA', 5, 25, .82, .9, .6, .6, .8, .6, .6), D('Kowalski', 'KOW', 3, 34, .78, .6, .6, .7, .5, .8, .9), D('Moreau', 'MOR', 2, 40, .74, .7, .9, .8, .4, .9, .4), D('Reyes', 'REY', 0, 8, .70, .6, .7, .5, .6, .6, .5), D('Haddad', 'HAD', 6, 52, .64, .3, .8, .9, .7, .7, .6),
  D('Novotny', 'NOV', 4, 17, .58, .8, .4, .6, .6, .7, .7), D('Brandt', 'BRA', 7, 61, .53, .7, .6, .7, .9, .4, .8), D('Achterberg', 'ACH', 5, 28, .47, 1, .5, .5, .5, .8, .5), D('Ferrer', 'FER', 6, 19, .41, .5, .9, .4, .8, .5, .6), D('Quiroga', 'QUI', 8, 43, .35, .8, .6, .8, .7, .6, .9),
  D('Larsen', 'LAR', 7, 5, .28, .9, .5, .9, .3, 1, .3), D('Mbeki', 'MBE', 9, 71, .22, .5, 1, .6, 1, .3, .7), D('Ustinov', 'UST', 8, 66, .14, .6, .4, .5, .6, .6, .8), D('Ishikawa', 'ISH', 9, 30, .06, .7, .7, .7, .5, .7, .5)];
/** What the engineer knows about somebody, if there is anything to know. behind: he is the one attacking. */
export function trait(d, behind, wet) {
  if (behind) return d.nerve >= .85 ? tr('Dives late, cover the inside.') : d.nerve <= .4 ? tr('Careful driver. Hold your line.') : wet && d.rain >= .9 ? tr('Very quick in the rain.') : '';
  return wet && d.rain <= .5 ? tr('Weak in the rain.') : d.guard >= .85 ? tr('Always covers the inside. Try round the outside.') : d.guard <= .4 ? tr('Leaves the door open.') : d.steady <= .5 ? tr('Makes mistakes under pressure.') : d.care <= .45 ? tr('Hard on the tyres. Wait for the end.') : '';
}
export const ME = { name: tr('You'), code: 'YOU', team: 0, no: 24 };
/** With friends every car on the grid is a seat, 0 to 19. The first nineteen are the drivers above; the last is the second car of the player's own team, and somebody has to drive it when nobody sits there. */
export const SEATS = [...DRIVERS.map(d => ({ ...d })), D('Canals', 'CNL', 0, 24, .62, .6, .6, .7, .5, .8, .5)], SEAT = 19;
/** The seats of one team, the slower driver's first: that is the one a friend takes over. */
export const seatsOf = team => SEATS.map((d, i) => [d, i]).filter(q => q[0].team === team).sort((a, b) => a[0].pace - b[0].pace).map(q => q[1]);
let mine = null;
/** Puts friends into the cars. seat: where this player sits; men: { seat: name } of everybody who is not a computer. Without a seat everything is as it was. */
export function cast(seat = null, men = {}) {
  mine = seat; SEATS.forEach((d, i) => { if (i < SEAT) Object.assign(DRIVERS[i], d, { man: false }); }); Object.assign(ME, { team: 0, code: 'YOU' }); if (seat === null) return; ME.team = SEATS[seat].team; ME.no = SEATS[seat].no; ME.row = undefined;
  for (let g = 0; g <= SEAT; g++) { if (g === seat) continue; const n = men[g]; Object.assign(DRIVERS[local(g)], SEATS[g], n ? { name: n, code: n.slice(0, 3).toUpperCase(), man: true } : { man: false }); }
}
/** The cast this device plays with now, for whoever has to know whether the cars have to be painted anew. */
export const cast0 = () => mine === null ? '' : 's' + mine;
/** From the seat to how this device calls the car, and back. The player is always 'me', and the seat without a number of its own takes the place that leaves free. */
export const local = g => g === mine ? 'me' : g === SEAT ? mine : g, seatOf = id => id === 'me' ? mine : id === mine ? SEAT : id;
export const POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
