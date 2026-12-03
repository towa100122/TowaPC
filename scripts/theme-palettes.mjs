import {
  Hct,
  MaterialDynamicColors,
  SchemeTonalSpot,
  argbFromHex,
  hexFromArgb,
} from "@material/material-color-utilities";
import { createDarkTheme, createLightTheme } from "@fluentui/react-theme";
import {
  hexColorsFromPalette,
  hex_to_LCH,
} from "./vendor/fluent-theme-designer/colors/palettes.ts";

const materialRoles = [
  "primary",
  "onPrimary",
  "primaryContainer",
  "onPrimaryContainer",
  "secondary",
  "onSecondary",
  "secondaryContainer",
  "onSecondaryContainer",
  "tertiary",
  "onTertiary",
  "tertiaryContainer",
  "onTertiaryContainer",
  "surface",
  "surfaceDim",
  "surfaceBright",
  "surfaceContainerLowest",
  "surfaceContainerLow",
  "surfaceContainer",
  "surfaceContainerHigh",
  "surfaceContainerHighest",
  "onSurface",
  "onSurfaceVariant",
  "outline",
  "outlineVariant",
  "inverseSurface",
  "inverseOnSurface",
  "inversePrimary",
  "error",
  "onError",
  "errorContainer",
  "onErrorContainer",
  "scrim",
];
const fluentRoles = {
  canvas: "colorNeutralBackground2",
  card: "colorNeutralBackground1",
  subtle: "colorNeutralBackground3",
  hover: "colorNeutralBackground3Hover",
  stroke: "colorNeutralStroke1",
  "card-stroke": "colorNeutralStroke2",
  "control-stroke": "colorNeutralStrokeAccessible",
  focus: "colorStrokeFocus2",
  brand: "colorBrandBackground",
  "brand-hover": "colorBrandBackgroundHover",
  "brand-pressed": "colorBrandBackgroundPressed",
  "on-brand": "colorNeutralForegroundOnBrand",
  link: "colorBrandForegroundLink",
  "link-hover": "colorBrandForegroundLinkHover",
  "link-pressed": "colorBrandForegroundLinkPressed",
  ink: "colorNeutralForeground1",
  muted: "colorNeutralForeground2",
};

export function themePalette(surface, seed, dark) {
  if (surface === "material") {
    const scheme = new SchemeTonalSpot(Hct.fromInt(argbFromHex(seed)), dark, 0);
    return Object.fromEntries(
      materialRoles.map((role) => [
        "--m3-" +
          role.replace(/[A-Z]/g, (letter) => "-" + letter.toLowerCase()),
        hexFromArgb(MaterialDynamicColors[role].getArgb(scheme)),
      ]),
    );
  }

  const ramp = hexColorsFromPalette(
    seed,
    {
      keyColor: hex_to_LCH(seed),
      darkCp: 2 / 3,
      lightCp: 1 / 3,
      hueTorsion: 0,
    },
    16,
    1,
  );
  const variants = Object.fromEntries(
    ramp.map((color, index) => [(index + 1) * 10, color]),
  );
  const theme = (dark ? createDarkTheme : createLightTheme)(variants);
  return Object.fromEntries(
    Object.entries(fluentRoles).map(([name, token]) => [
      "--fluent-" + name,
      theme[token],
    ]),
  );
}
