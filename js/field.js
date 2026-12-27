// The championship's teams and drivers. All invented.
import { tr } from './lang.js';
/** base, second, trim: the livery, always colours that a dictionary of colour combinations from 1933 puts side by side. cut: which pattern it uses. fin: what the paint is, [how much metal is in it, how rough it is, how much it glitters]. */
export const TEAMS = [
  { id: 'VOL', name: 'Volta Ràpida', cut: 0, sponsor: 'LLAMP ENERGIA' },
  { id: 'GRE', name: 'Gregal', base: '#6450a1', second: '#b2b73e', trim: '#a7d4e4', cut: 1, sponsor: 'GREGAL' },
  { id: 'MES', name: 'Mestral Racing', base: '#1c4286', second: '#e2b540', trim: '#ebd3a2', cut: 2, sponsor: 'NÚVOL DADES' },
  { id: 'GAR', name: 'Garbí Motorsport', base: '#f37420', second: '#ffefae', trim: '#97acc8', cut: 3, sponsor: 'GARBÍ AIR' },
  { id: 'SAR', name: 'Sardana', base: '#004f46', second: '#ffdd00', trim: '#00b49b', cut: 4, sponsor: 'SARDANA' },
  { id: 'NAC', name: 'Nacella', base: '#b6bfc1', second: '#9a72aa', trim: '#fdc57e', cut: 4, sponsor: 'NACELLA CAFÈ', fin: [.62, .30, .5] },
  { id: 'ONA', name: 'Ona Blava', base: '#78cdd0', second: '#f48067', trim: '#fdbf68', cut: 2, sponsor: 'ONA BLAVA' },
  { id: 'PEN', name: 'Penyal', base: '#111314', second: '#eb5324', trim: '#489b6e', cut: 3, sponsor: 'PENYAL' },
  { id: 'BOI', name: 'Boira Works', base: '#fff200', second: '#111314', trim: '#1a7444', cut: 1, sponsor: 'BOIRA' },
  { id: 'MON', name: 'Montsec', base: '#f5ecc2', second: '#f15a30', trim: '#87c540', cut: 4, sponsor: 'AIGUA MONTSEC', mark: '#87c540' }];
/** What the player's own team can wear. The first is what it wears until somebody chooses. */
export const LIVERIES = [
  { id: 'red', name: tr('Red'), base: '#e31f26', second: '#ebd3a2', trim: '#00978d', cut: 2, fin: [.22, .30, .25] },
  { id: 'blue', name: tr('Blue'), base: '#006eb8', second: '#1e0e3f', trim: '#fff200', cut: 0, fin: [.40, .28, .5] },
  { id: 'silver', name: tr('Silver@paint'), base: '#b6bfc1', second: '#111314', trim: '#f15a30', cut: 3, fin: [.38, .25, 1] },
  { id: 'black', name: tr('Black'), base: '#111314', second: '#f37f94', trim: '#afd472', cut: 1, fin: [.30, .20, .6] },
  { id: 'orange', name: tr('Orange'), base: '#f37420', second: '#111314', trim: '#b73f74', cut: 4, fin: [.18, .32, .2] },
  { id: 'yellow', name: tr('Yellow'), base: '#ffdd00', second: '#007190', trim: '#b5decc', cut: 2, fin: [.10, .34, 0] },
  { id: 'green', name: tr('Green'), base: '#009465', second: '#f8ed43', trim: '#bce4e5', cut: 2, fin: [.40, .28, .5] },
  { id: 'turquoise', name: tr('Turquoise'), base: '#00b49b', second: '#bce4e5', trim: '#f15a30', cut: 0, fin: [.25, .30, .3] },
  { id: 'violet', name: tr('Violet'), base: '#4f4086', second: '#dd4027', trim: '#fcb315', cut: 1, fin: [.45, .27, .7] },
  { id: 'magenta', name: tr('Magenta'), base: '#b73f74', second: '#b5decc', trim: '#c7d14f', cut: 0, fin: [.30, .30, .4] }];
/** Every coat of paint there is: the teams' first, then the player's choice of ten. */
export const COATS = [...TEAMS, ...LIVERIES];
let worn = 0;
/** Which coat somebody's car wears. The player's team wears what the player chose; among friends each of them brings a choice along. */
export const coatOf = d => d.team ? d.team : TEAMS.length + (d.paint ?? worn);
/** The player's team changes its colours. */
export function wear(n) { worn = LIVERIES[n] ? n : 0; const { base, second, trim, fin } = LIVERIES[worn]; Object.assign(TEAMS[0], { base, second, trim, fin }); return worn; }
export const wearing = () => worn;
wear(0);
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
/** Puts friends into the cars. seat: where this player sits; men: { seat: name } of everybody who is not a computer; paint: { seat: livery }. Without a seat everything is as it was. */
export function cast(seat = null, men = {}, paint = {}) {
  mine = seat; SEATS.forEach((d, i) => { if (i < SEAT) Object.assign(DRIVERS[i], d, { man: false, paint: undefined }); }); Object.assign(ME, { team: 0, code: 'YOU' }); if (seat === null) return; ME.team = SEATS[seat].team; ME.no = SEATS[seat].no; ME.row = undefined;
  for (let g = 0; g <= SEAT; g++) { if (g === seat) continue; const n = men[g]; Object.assign(DRIVERS[local(g)], SEATS[g], { paint: paint[g] }, n ? { name: n, code: n.slice(0, 3).toUpperCase(), man: true } : { man: false }); }
}
/** The cast this device plays with now, for whoever has to know whether the cars have to be painted anew. */
export const cast0 = () => mine === null ? '' : 's' + mine;
/** From the seat to how this device calls the car, and back. The player is always 'me', and the seat without a number of its own takes the place that leaves free. */
export const local = g => g === mine ? 'me' : g === SEAT ? mine : g, seatOf = id => id === 'me' ? mine : id === mine ? SEAT : id;
export const POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
