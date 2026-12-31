// Local coordinates are meters east and south of the configured center.
export type Point = [number, number];
export type Road = {
  points: Point[];
  width: number;
  name: string;
  side: boolean;
  one: boolean;
  junctions: number[];
};
export type Area = {
  rings: Point[][];
  type: "house" | "green" | "water";
  seed: number;
  height: number;
};
export type Tile = { trees: Point[]; areas: Area[] };
export type Spawn = { x: number; z: number; yaw: number; name: string };
export type Place = { name: string; group: string; rank: number; p: Point };
export type City = {
  places: Place[];
  surfaces: Pick<Area, "rings" | "type">[];
  extents: Record<string, number[]>;
  spawn: Spawn;
  roads: Road[];
  blocks: { name: string; p: Point }[];
  dir: string;
  size: number;
  tiles: string[];
  left: number;
  right: number;
  top: number;
  bottom: number;
  config: { name: string; radius?: number };
};
