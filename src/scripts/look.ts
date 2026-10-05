// Visual treatment of the world backdrop (tint shape and lens), applied in worldshow.ts.
export interface Look {
  tint: 'flat' | 'gradient' | 'radial' | 'natural';
  tintStrength: number;
  lens: 'none' | 'chromatic' | 'bloom' | 'anamorphic';
}

export const look: Look = {
  tint: 'radial',
  tintStrength: 0.5,
  lens: 'bloom',
};
