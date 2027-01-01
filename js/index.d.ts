/** Degrees to the north and to the east. */
export interface Place { latitude: number; longitude: number }

/** The opening that the sheets fill, in metres. It is in the middle of its wall, and the wall is taken as 25 cm thick. */
export interface Window {
  width: number;
  height: number;
  /** From the floor to the lower edge. 0.9 if left out. */
  sill?: number;
  /** Where the window looks, in degrees from north over east: 90 is east, 180 south, 270 west. */
  facing: number;
}

/** The room behind the window, in metres. */
export interface Room {
  /** From the window to the wall opposite. 4 if left out. */
  depth?: number;
  width?: number;
  height?: number;
}

export interface Where { place: Place; window: Window; room?: Room }

/** The wall opposite the window, the floor, or the walls to the left and right as seen when looking in from outside. */
export type Surface = "back" | "floor" | "left" | "right";

/** Light is 255 and dark is 0, row by row from the top left. */
export interface Grey { width: number; height: number; data: Uint8Array }

/** One value for each pixel, or red, green, blue and alpha as in the `ImageData` of a canvas. */
export interface Picture { width: number; height: number; data: ArrayLike<number> }

/**
 * Where the sun stands: degrees above the horizon, and degrees from north over east. The air bends the light of a low sun up, and
 * that is in the height. From one to three degrees below the horizon it fades out, and further down it is left out. With
 * `{ air: false }` the height is the one without any air.
 */
export function sunAt(at: Date, place: Place, how?: { air?: boolean }): Sun;

/** Where the sun stands, in degrees: above the horizon, and from north over east. */
export interface Sun { height: number; azimuth: number }

/** The times of one day. A time is null if that does not happen on the day, as near the poles. */
export interface SunTimes {
  /** The sun comes up through 18 degrees below the horizon. Before that the night is as dark as it gets. */
  nightEnds: Date | null;
  /** The sun comes up through 6 degrees below the horizon. From now on there is light enough outside. */
  dawn: Date | null;
  /** Sunrise, as in almanacs: the upper edge of the sun is on a flat horizon, and the air lifts it by 34 minutes of arc. */
  rise: Date | null;
  /** The sun comes up through 6 degrees. The warm, low light since sunrise ends. */
  goldEnds: Date | null;
  /** The sun is in the south, or in the north on the other half of the Earth: the middle of the day. */
  noon: Date;
  goldStarts: Date | null;
  /** Sunset. */
  set: Date | null;
  dusk: Date | null;
  nightStarts: Date | null;
  /** How high the sun is at noon, in degrees. */
  highest: number;
  /** Hours from sunrise to sunset. 24 if the sun does not set on this day, 0 if it does not rise. */
  daylight: number;
}

/**
 * Sunrise, sunset and what is between and around them. The day is the one of the place, from the middle of one night to the
 * middle of the next, around the moment you give. So give one from around its midday, and time zones do not matter.
 */
export function sunTimes(day: Date, place: Place): SunTimes;

/**
 * When is the sun at this height, or in this direction? All moments from `from` on, for so many hours: 24 if left out, and up
 * to 8784, a year. The height counts the air, as in `sunAt`.
 */
export function sunWhen(options: { from: Date; hours?: number } & ({ height: number; azimuth?: undefined } | { azimuth: number; height?: undefined }), place: Place): (Sun & { at: Date })[];

/** A point of a skyline: how high, in degrees above the horizon, something reaches in this direction, in degrees from north over east. */
export interface SkylinePoint { azimuth: number; height: number }

/** Something with a flat top that can stand in front of the sun: a house, a wall, a hedge or a tree. All in metres, as seen from the spot. */
export interface House {
  /** Its outline on a map: how far each corner is to the east and to the north of the spot. Less than 0 is west and south. */
  corners: { east: number; north: number }[];
  /** How far its top is above the spot. So for a window on the third floor, take off how high that is. */
  height: number;
}

/**
 * When does the sun really reach a spot, a window or a panel, with houses, trees and hills around it? The middle of the sun counts, and
 * it has to be above the horizon, above everything around, and in front of the surface. Clouds are not in it. Whatever lasts less
 * than a minute can be missed.
 */
export function sunReaches(options: {
  from: Date;
  /** 24 if left out, and up to 8784, a year. */
  hours?: number;
  /** Where a window or panel looks, in degrees from north over east. If left out, it is an open spot, as in a garden. */
  facing?: number;
  /** How far the surface is turned up from lying flat: 90, a window, if left out. */
  tilt?: number;
  /**
   * What stands around, point by point, in any order. Between two points it goes on evenly. Two in one direction, one after the
   * other, make an upright edge. One point alone counts for all directions.
   */
  skyline?: SkylinePoint[];
  /** What stands around, in metres. Leave out the house the spot itself is on: `facing` takes care of that. */
  houses?: House[];
}, place: Place): {
  /** Hours of sun, all together. */
  hours: number;
  /** From when to when, one after the other. */
  times: { from: Date; to: Date }[];
};

/**
 * How the sun meets a flat surface. `facing` is where the surface looks, in degrees from north over east, and `tilt` how far it is
 * turned up from lying flat: 0 is a floor, 90 a wall or window, which it is if left out.
 */
export function sunOn(sun: Sun, surface: { facing: number; tilt?: number }): {
  /** Degrees between the light and the line straight out of the surface: 0 hits it head on, 90 and more not at all. */
  angle: number;
  /** How much light the surface catches, compared with one that looks right at the sun: 1 to 0. 0 if the sun is down. */
  share: number;
  /** For blinds and roofs over windows: how steeply the light comes down as seen from the side, in degrees. Null from behind. */
  steep: number | null;
};

/** The direction towards the sun, one long: x to the east, y up and z to the south, as most 3D programs have it. */
export function sunVector(sun: Sun): { x: number; y: number; z: number };

export interface SunHour {
  at: Date;
  on: Surface;
  /** How large a picture can be there, in metres. */
  width: number;
  height: number;
}

/** Looks through a day: when can the sun draw a picture in this room, where, and how large? */
export function sunHours(options: Where & {
  from: Date;
  /** 24 if left out. */
  hours?: number;
  /** Minutes from one look to the next. 10 if left out. */
  every?: number;
  /** Width by height of the picture. 1.5 if left out. */
  shape?: number;
}): SunHour[];

export interface DesignOptions extends Where {
  /** 1 to 60 pictures of the same size, and when the sun should draw each. */
  pictures: { at: Date; image: Picture }[];
  /** Metres from one slit to the next. The pictures show nothing finer. If left out, the finest of 0.016, 0.024 and 0.032 that works. */
  pitch?: number;
  /** Metres from one row of the inner sheet to the next. 0.008 if left out. */
  row?: number;
  /** Fills the time between the pictures with patches of light, as under a tree. True if left out. */
  scatter?: boolean;
  /** The least and the largest distance between the sheets in metres. [0.008, 0.12] if left out. */
  gap?: [number, number];
}

/** Works out the two sheets that make the sun draw these pictures. Throws an error that says why if it is not possible. */
export function design(options: DesignOptions): Design;

/** A sheet as seen from outside, in millimetres and real size. */
export interface Sheet {
  /** Outlines, for a cutter. */
  svg(): string;
  dxf(): string;
  /** The bytes of a PDF, for a printer: black, with nothing printed where the light comes through. */
  pdf(): Uint8Array;
}

/**
 * A small kit to try the idea without waiting for the sun: a PDF with one page to read and two for clear film. Turned a
 * little by hand, it shows one picture or the other. Both pictures must have the same size.
 */
export function testKit(first: Picture, second: Picture): Uint8Array;

export interface Design {
  /** How far the sheets are apart, how wide a slit is, and how far it is to the next one, in metres. */
  readonly gap: number;
  readonly slit: number;
  readonly pitch: number;
  /** The size of both sheets in metres. */
  readonly width: number;
  readonly height: number;
  /** How many minutes the light needs to move by the width of a slit. That is about how long a picture stays. */
  readonly minutes: number;
  /** Where each picture lands. `middle` is x into the room, y up and z to the right as seen from outside, in metres. */
  readonly pictures: { at: Date; on: Surface; width: number; height: number; middle: { x: number; y: number; z: number } }[];
  /** The sheet with the slits. */
  readonly outer: Sheet;
  /** The sheet with the pictures. It hangs `gap` behind the outer one. */
  readonly inner: Sheet;
  /** What the sun draws on a surface at a moment, as someone in the room sees it. Without light that bounces around. */
  light(at: Date, options?: { on?: Surface; width?: number }): Grey;
  /** When a picture comes back some days later, how many metres higher it lands and which part of it does, or null. */
  again(picture: number, days: number): { at: Date; higher: number; whole: number } | null;
}
