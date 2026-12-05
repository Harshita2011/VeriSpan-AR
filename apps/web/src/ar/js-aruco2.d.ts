declare module "js-aruco2" {
  export namespace AR {
    export interface Point2D {
      x: number;
      y: number;
    }

    export interface DictionarySpec {
      nBits: number;
      tau: number;
      codeList: Array<number | string | number[]>;
    }

    export const DICTIONARIES: Record<string, DictionarySpec>;

    export class Dictionary {
      public readonly dicName: string;
      public readonly nBits: number;
      public readonly markSize: number;
      public readonly codeList: string[];
      public tau: number;
      public constructor(dicName: string);
      public generateSVG(id: number): string;
    }

    export class Marker {
      public readonly id: number;
      public readonly corners: Point2D[];
      public readonly hammingDistance: number;
      public constructor(id: number, corners: Point2D[], hammingDistance: number);
    }

    export interface DetectorConfig {
      dictionaryName?: string;
      maxHammingDistance?: number;
    }

    export interface ImageLike {
      width: number;
      height: number;
      data: Uint8ClampedArray;
    }

    export class Detector {
      public readonly dictionary: Dictionary;
      public constructor(config?: DetectorConfig);
      public detect(image: ImageLike): Marker[];
      public detectImage(width: number, height: number, data: Uint8ClampedArray): Marker[];
    }
  }

  const arucoPkg: { AR: typeof AR };
  export default arucoPkg;
}
