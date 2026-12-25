import type { ImageMetadata } from "astro";
import dsc0228 from "./assets/photos/dsc-0228.jpg";
import dsc0370 from "./assets/photos/dsc-0370.jpg";
import dsc3321 from "./assets/photos/dsc-3321.jpg";
import dsc4398 from "./assets/photos/dsc-4398.jpg";
import dsc6366 from "./assets/photos/dsc-6366.jpg";
import dsc7534 from "./assets/photos/dsc-7534.jpg";
import dsc8574 from "./assets/photos/dsc-8574.jpg";
import dsc9463 from "./assets/photos/dsc-9463.jpg";
import dsc9598 from "./assets/photos/dsc-9598.jpg";
import vxn0673 from "./assets/photos/vxn-0673.jpg";
import vxn1515 from "./assets/photos/vxn-1515.jpg";
import vxn1815 from "./assets/photos/vxn-1815.jpg";

export interface Photo {
  src: ImageMetadata;
  alt: string;
}

/** In viewing order. */
export const photos: Photo[] = [
  {
    src: dsc4398,
    alt: "Mud-covered rider in a red jersey leaning hard into a dirt berm, bike almost flat to the ground",
  },
  {
    src: dsc0228,
    alt: "Rider number 10 in a black and yellow kit coming off a wooden jump, front wheel turned",
  },
  {
    src: dsc3321,
    alt: "Rider in mid-air against low sun coming through the trees",
  },
  {
    src: dsc7534,
    alt: "Rider crossing the frame, the forest behind blurred by the panning camera",
  },
  {
    src: vxn0673,
    alt: "Rider dropping off a rock on a trail covered in orange autumn leaves",
  },
  {
    src: dsc6366,
    alt: "Rider number 29 cornering over roots while spectators shout behind the tape",
  },
  {
    src: dsc9463,
    alt: "Rider in the air in front of gondola cabins blurred by motion",
  },
  {
    src: dsc0370,
    alt: "Rider number 11 in white, bike turned sideways over a wooden jump",
  },
  {
    src: dsc8574,
    alt: "Rider seen from above, tilted in mid-air over a dirt jump",
  },
  {
    src: dsc9598,
    alt: "Rider in pink and white in the air, with a green ski slope and gondola line behind",
  },
  {
    src: vxn1515,
    alt: "Rider jumping against a pale sky above a blurred crowd",
  },
  {
    src: vxn1815,
    alt: "Rider launching off a wooden ramp on a grassy hillside",
  },
];
