import { LAND_BITS, LAND_POINTS } from "./land";

/** Point placé au milieu de chaque pays vendu : [latitude, longitude]. */
export const COUNTRY_POS: Record<string, [number, number]> = {
  US: [39.5, -98.5], CA: [54, -100], MX: [23.6, -102.5], BR: [-10, -52], CO: [4, -73], AR: [-35, -65], CL: [-33.5, -70.7],
  GB: [53.5, -1.6], IE: [53.2, -8], FR: [46.6, 2.4], ES: [40, -3.7], PT: [39.6, -8.2], DE: [51, 10.2], NL: [52.2, 5.4], BE: [50.6, 4.6], LU: [49.8, 6.1],
  CH: [46.8, 8.2], AT: [47.6, 14.2], IT: [42.8, 12.6], DK: [56, 9.5], SE: [62, 15.5], NO: [61.5, 9], FI: [63.5, 26], PL: [52, 19.3], CZ: [49.8, 15.4],
  SK: [48.7, 19.6], SI: [46.1, 14.8], HR: [45.3, 16.2], RS: [44.2, 20.9], HU: [47.2, 19.4], RO: [45.9, 25], BG: [42.7, 25.3], GR: [39.3, 22], EE: [58.7, 25.6],
  LV: [56.9, 25], LT: [55.3, 23.9], MD: [47.2, 28.5], UA: [49, 31.4], TR: [39, 35], JP: [36.5, 138], KR: [36.4, 127.9], HK: [22.3, 114.2], SG: [1.35, 103.8],
  TH: [15.5, 101], TW: [23.7, 121], AU: [-25.5, 134], NZ: [-41.8, 172.5], IN: [22, 79], ZA: [-29, 24.5], AE: [24, 54],
};

/** Villes africaines d'où partent les arcs : Dakar, Abidjan, Lagos, Douala, Kinshasa, Casablanca. */
export const ORIGINS: [number, number][] = [[14.7, -17.4], [5.3, -4], [6.5, 3.4], [4.05, 9.7], [-4.3, 15.3], [33.6, -7.6]];

const RAD = Math.PI / 180;
/** Coordonnées sur la sphère de rayon r. La longitude 0 fait face à l'axe z. */
export function onSphere(lat: number, lng: number, r = 1): [number, number, number] {
  const c = Math.cos(lat * RAD) * r;
  return [c * Math.sin(lng * RAD), Math.sin(lat * RAD) * r, c * Math.cos(lng * RAD)];
}

/** Points des terres, dépliés depuis le masque compact : [x, y, z, x, y, z…]. */
export function landPositions(): Float32Array {
  const raw = atob(LAND_BITS);
  const golden = Math.PI * (3 - Math.sqrt(5));
  const out: number[] = [];
  for (let i = 0; i < LAND_POINTS; i++) {
    if (!(raw.charCodeAt(i >> 3) & (1 << (i & 7)))) continue;
    const y = 1 - (2 * (i + 0.5)) / LAND_POINTS;
    const r = Math.sqrt(1 - y * y);
    out.push(Math.sin(i * golden) * r, y, Math.cos(i * golden) * r);
  }
  return new Float32Array(out);
}
