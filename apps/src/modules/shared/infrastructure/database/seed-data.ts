export interface SeedCategory {
  slug: string;
  name: string;
  description: string;
  children?: SeedCategory[];
}

export const CATEGORIES: SeedCategory[] = [
  {
    slug: "guitars",
    name: "Guitars",
    description: "Electric, acoustic and bass instruments, set up before they ship.",
    children: [
      {
        slug: "electric-guitars",
        name: "Electric Guitars",
        description: "Solid and semi-hollow bodies from working-musician to studio grade."
      },
      {
        slug: "acoustic-guitars",
        name: "Acoustic Guitars",
        description: "Dreadnought, concert and parlour bodies in solid and laminate woods."
      },
      {
        slug: "bass-guitars",
        name: "Bass Guitars",
        description: "Four and five string basses, passive and active."
      }
    ]
  },
  {
    slug: "amplification",
    name: "Amplification",
    description: "Valve, solid state and modelling amplification for stage and room.",
    children: [
      {
        slug: "guitar-amplifiers",
        name: "Guitar Amplifiers",
        description: "Combos and heads from practice wattage to stage volume."
      },
      {
        slug: "bass-amplifiers",
        name: "Bass Amplifiers",
        description: "Combos and heads with the headroom low end actually needs."
      }
    ]
  },
  {
    slug: "studio",
    name: "Studio",
    description: "Capture and monitoring for rooms that are not treated as well as they should be.",
    children: [
      {
        slug: "audio-interfaces",
        name: "Audio Interfaces",
        description: "Conversion and preamps that stay out of the way."
      },
      {
        slug: "microphones",
        name: "Microphones",
        description: "Dynamic, condenser and ribbon capsules for voice and instrument."
      },
      {
        slug: "studio-monitors",
        name: "Studio Monitors",
        description: "Near-field monitoring you can trust across rooms."
      }
    ]
  },
  {
    slug: "accessories",
    name: "Accessories",
    description: "The parts that fail first, in versions that do not.",
    children: [
      {
        slug: "cables",
        name: "Cables",
        description: "Instrument, patch and microphone cable built for repeated coiling."
      },
      {
        slug: "strings",
        name: "Strings",
        description: "Wound and plain sets across gauges and alloys."
      }
    ]
  }
];

export const BRANDS = [
  { slug: "fender", name: "Fender" },
  { slug: "gibson", name: "Gibson" },
  { slug: "yamaha", name: "Yamaha" },
  { slug: "roland", name: "Roland" },
  { slug: "shure", name: "Shure" },
  { slug: "neumann", name: "Neumann" },
  { slug: "ernie-ball", name: "Ernie Ball" },
  { slug: "universal-audio", name: "Universal Audio" }
];

export interface SeedAttribute {
  key: string;
  type: "text" | "number" | "boolean" | "option";
  label: string;
  unit?: string;
  widget: "checkbox" | "range" | "toggle" | "select" | "color";
  options?: { value: string; label: string; hexColor?: string }[];
}

export const ATTRIBUTES: SeedAttribute[] = [
  {
    key: "body_wood",
    type: "option",
    label: "Body wood",
    widget: "checkbox",
    options: [
      { value: "alder", label: "Alder" },
      { value: "ash", label: "Ash" },
      { value: "mahogany", label: "Mahogany" },
      { value: "basswood", label: "Basswood" },
      { value: "spruce", label: "Spruce" }
    ]
  },
  {
    key: "pickups",
    type: "option",
    label: "Pickup configuration",
    widget: "checkbox",
    options: [
      { value: "sss", label: "SSS" },
      { value: "hss", label: "HSS" },
      { value: "hh", label: "HH" },
      { value: "p90", label: "P-90" },
      { value: "jazz-precision", label: "Jazz / Precision" }
    ]
  },
  { key: "frets", type: "number", label: "Frets", widget: "range" },
  { key: "scale_length_mm", type: "number", label: "Scale length", unit: "mm", widget: "range" },
  {
    key: "finish",
    type: "option",
    label: "Finish",
    widget: "color",
    options: [
      { value: "sunburst", label: "Sunburst", hexColor: "#a5642a" },
      { value: "black", label: "Black", hexColor: "#141414" },
      { value: "olympic-white", label: "Olympic White", hexColor: "#efeade" },
      { value: "natural", label: "Natural", hexColor: "#c8a06a" },
      { value: "cherry", label: "Cherry", hexColor: "#8b1f28" }
    ]
  },
  { key: "power_watts", type: "number", label: "Power", unit: "W", widget: "range" },
  {
    key: "amp_technology",
    type: "option",
    label: "Technology",
    widget: "checkbox",
    options: [
      { value: "valve", label: "Valve" },
      { value: "solid-state", label: "Solid state" },
      { value: "modelling", label: "Modelling" }
    ]
  },
  { key: "inputs", type: "number", label: "Inputs", widget: "range" },
  {
    key: "microphone_type",
    type: "option",
    label: "Microphone type",
    widget: "checkbox",
    options: [
      { value: "dynamic", label: "Dynamic" },
      { value: "condenser", label: "Condenser" },
      { value: "ribbon", label: "Ribbon" }
    ]
  },
  {
    key: "polar_pattern",
    type: "option",
    label: "Polar pattern",
    widget: "checkbox",
    options: [
      { value: "cardioid", label: "Cardioid" },
      { value: "omni", label: "Omnidirectional" },
      { value: "figure-8", label: "Figure-8" }
    ]
  },
  { key: "cable_length_m", type: "number", label: "Length", unit: "m", widget: "range" },
  {
    key: "connector",
    type: "option",
    label: "Connector",
    widget: "checkbox",
    options: [
      { value: "ts", label: "TS jack" },
      { value: "trs", label: "TRS jack" },
      { value: "xlr", label: "XLR" }
    ]
  },
  { key: "string_gauge", type: "text", label: "Gauge", widget: "checkbox" },
  { key: "balanced", type: "boolean", label: "Balanced", widget: "toggle" }
];

/** Which filters each leaf category exposes, in the order they are shown. */
export const CATEGORY_FILTERS: Record<string, string[]> = {
  "electric-guitars": ["finish", "pickups", "body_wood", "frets", "scale_length_mm"],
  "acoustic-guitars": ["finish", "body_wood", "frets"],
  "bass-guitars": ["finish", "pickups", "body_wood", "scale_length_mm"],
  "guitar-amplifiers": ["amp_technology", "power_watts"],
  "bass-amplifiers": ["amp_technology", "power_watts"],
  "audio-interfaces": ["inputs"],
  microphones: ["microphone_type", "polar_pattern"],
  "studio-monitors": ["power_watts"],
  cables: ["cable_length_m", "connector", "balanced"],
  strings: ["string_gauge"]
};

export interface SeedVariant {
  sku: string;
  options: Record<string, string>;
  priceMinor: number;
  compareAtMinor?: number;
  stock: number;
  weightGrams: number;
}

export interface SeedProduct {
  categorySlug: string;
  brandSlug: string;
  slug: string;
  name: string;
  summary: string;
  description: string;
  attributes: Record<string, unknown>;
  variants: SeedVariant[];
  featured?: boolean;
  extraCategories?: string[];
}

export const PRODUCTS: SeedProduct[] = [
  {
    categorySlug: "electric-guitars",
    brandSlug: "fender",
    slug: "player-ii-stratocaster",
    name: "Player II Stratocaster",
    summary: "The reference single-coil platform, in a modern production spec.",
    description:
      "An alder body, a rolled-edge maple neck and three alnico single coils. The five-way switch covers the whole familiar range, and the two-point tremolo returns to pitch without complaint. Set up and levelled before dispatch.",
    attributes: {
      body_wood: ["alder"],
      pickups: ["sss"],
      frets: 22,
      scale_length_mm: 648,
      finish: ["sunburst", "black", "olympic-white"]
    },
    featured: true,
    variants: [
      {
        sku: "FEN-P2ST-SB",
        options: { finish: "sunburst" },
        priceMinor: 89_900,
        stock: 6,
        weightGrams: 3600
      },
      {
        sku: "FEN-P2ST-BK",
        options: { finish: "black" },
        priceMinor: 89_900,
        stock: 3,
        weightGrams: 3600
      },
      {
        sku: "FEN-P2ST-OW",
        options: { finish: "olympic-white" },
        priceMinor: 94_900,
        compareAtMinor: 99_900,
        stock: 2,
        weightGrams: 3600
      }
    ]
  },
  {
    categorySlug: "electric-guitars",
    brandSlug: "gibson",
    slug: "les-paul-standard-60s",
    name: "Les Paul Standard 60s",
    summary: "Mahogany body, maple cap, two humbuckers. The other reference point.",
    description:
      "A slim-taper mahogany neck, a carved maple top and a pair of Burstbucker humbuckers. Heavier than it looks and louder than it needs to be, which is the point.",
    attributes: {
      body_wood: ["mahogany"],
      pickups: ["hh"],
      frets: 22,
      scale_length_mm: 628,
      finish: ["cherry", "natural"]
    },
    featured: true,
    variants: [
      {
        sku: "GIB-LP60-CH",
        options: { finish: "cherry" },
        priceMinor: 279_900,
        stock: 2,
        weightGrams: 4200
      },
      {
        sku: "GIB-LP60-NA",
        options: { finish: "natural" },
        priceMinor: 289_900,
        stock: 1,
        weightGrams: 4200
      }
    ]
  },
  {
    categorySlug: "electric-guitars",
    brandSlug: "yamaha",
    slug: "pacifica-612-vii",
    name: "Pacifica 612VII",
    summary: "The most guitar available for the money, still.",
    description:
      "An alder body with a Seymour Duncan bridge humbucker, Rupert Neve-designed single coils and a Wilkinson tremolo. Reliable enough to be boring, which is high praise for a working instrument.",
    attributes: {
      body_wood: ["alder"],
      pickups: ["hss"],
      frets: 22,
      scale_length_mm: 648,
      finish: ["black", "natural"]
    },
    variants: [
      {
        sku: "YAM-P612-BK",
        options: { finish: "black" },
        priceMinor: 74_900,
        stock: 8,
        weightGrams: 3500
      },
      {
        sku: "YAM-P612-NA",
        options: { finish: "natural" },
        priceMinor: 74_900,
        stock: 0,
        weightGrams: 3500
      }
    ]
  },
  {
    categorySlug: "acoustic-guitars",
    brandSlug: "yamaha",
    slug: "fg9-r-dreadnought",
    name: "FG9 R Dreadnought",
    summary: "Solid Sitka top, solid rosewood back and sides.",
    description:
      "A scalloped bracing pattern and a hand-selected top. Loud, even across the strings, and it opens up rather than settling down over the first year.",
    attributes: { body_wood: ["spruce"], frets: 20, finish: ["natural"] },
    variants: [
      {
        sku: "YAM-FG9R",
        options: { finish: "natural" },
        priceMinor: 199_900,
        stock: 3,
        weightGrams: 2200
      }
    ]
  },
  {
    categorySlug: "bass-guitars",
    brandSlug: "fender",
    slug: "player-ii-jazz-bass",
    name: "Player II Jazz Bass",
    summary: "Two single coils, a slim neck, and the tone under most records.",
    description:
      "An alder body with a pair of alnico V single coils and a modern C neck profile. Blend the pickups for anything from a full precision-adjacent thump to a bridge-heavy growl.",
    attributes: {
      body_wood: ["alder"],
      pickups: ["jazz-precision"],
      frets: 20,
      scale_length_mm: 864,
      finish: ["sunburst", "black"]
    },
    variants: [
      {
        sku: "FEN-P2JB-SB",
        options: { finish: "sunburst" },
        priceMinor: 104_900,
        stock: 4,
        weightGrams: 4100
      },
      {
        sku: "FEN-P2JB-BK",
        options: { finish: "black" },
        priceMinor: 104_900,
        stock: 2,
        weightGrams: 4100
      }
    ]
  },
  {
    categorySlug: "guitar-amplifiers",
    brandSlug: "roland",
    slug: "jc-40-jazz-chorus",
    name: "JC-40 Jazz Chorus",
    summary: "The clean platform, in a size that fits in a car.",
    description:
      "Two ten-inch speakers, true stereo chorus and a clean headroom ceiling most rooms never reach. Takes pedals without arguing with them.",
    attributes: { amp_technology: ["solid-state"], power_watts: 40, inputs: 2 },
    featured: true,
    variants: [{ sku: "ROL-JC40", options: {}, priceMinor: 89_900, stock: 5, weightGrams: 17_000 }]
  },
  {
    categorySlug: "guitar-amplifiers",
    brandSlug: "fender",
    slug: "blues-junior-iv",
    name: "Blues Junior IV",
    summary: "Fifteen valve watts and one very good reverb.",
    description:
      "A single twelve-inch speaker with a valve power section that breaks up where a small room can still take it. The IV revision improved the reverb circuit and the tone stack.",
    attributes: { amp_technology: ["valve"], power_watts: 15, inputs: 1 },
    variants: [
      {
        sku: "FEN-BJIV",
        options: {},
        priceMinor: 74_900,
        compareAtMinor: 84_900,
        stock: 4,
        weightGrams: 15_500
      }
    ]
  },
  {
    categorySlug: "bass-amplifiers",
    brandSlug: "roland",
    slug: "bass-cube-120",
    name: "Bass Cube 120",
    summary: "Enough clean low end to hear yourself on a loud stage.",
    description:
      "A twelve-inch driver with a horn and a genuinely useful compressor. Light enough to carry with one hand, which matters more than the spec sheet suggests.",
    attributes: { amp_technology: ["solid-state"], power_watts: 120, inputs: 2 },
    variants: [{ sku: "ROL-BC120", options: {}, priceMinor: 64_900, stock: 3, weightGrams: 19_000 }]
  },
  {
    categorySlug: "audio-interfaces",
    brandSlug: "universal-audio",
    slug: "volt-476p",
    name: "Volt 476P",
    summary: "Four inputs, valve-mode preamps and a compressor on the way in.",
    description:
      "Class-A preamps with a switchable valve emulation and an analogue compressor per channel. Bus powered, and it stays locked at low buffer sizes.",
    attributes: { inputs: 4 },
    featured: true,
    variants: [{ sku: "UA-VOLT476P", options: {}, priceMinor: 54_900, stock: 7, weightGrams: 1400 }]
  },
  {
    categorySlug: "microphones",
    brandSlug: "shure",
    slug: "sm7db",
    name: "SM7dB",
    summary: "The SM7B with the preamp problem solved inside the body.",
    description:
      "A cardioid dynamic with an active output stage, so it no longer needs an inline booster to reach a usable level. Rejects the room the way a broadcast microphone should.",
    attributes: { microphone_type: ["dynamic"], polar_pattern: ["cardioid"] },
    variants: [{ sku: "SHU-SM7DB", options: {}, priceMinor: 49_900, stock: 9, weightGrams: 940 }]
  },
  {
    categorySlug: "microphones",
    brandSlug: "neumann",
    slug: "tlm-102",
    name: "TLM 102",
    summary: "A large-diaphragm condenser that flatters without lying.",
    description:
      "A cardioid capsule with a gentle presence lift above 6 kHz and a maximum SPL high enough for a snare. The small body fits where the U 87 does not.",
    attributes: { microphone_type: ["condenser"], polar_pattern: ["cardioid"] },
    variants: [
      { sku: "NEU-TLM102-BK", options: {}, priceMinor: 74_900, stock: 4, weightGrams: 260 }
    ]
  },
  {
    categorySlug: "studio-monitors",
    brandSlug: "yamaha",
    slug: "hs8-monitor",
    name: "HS8 Studio Monitor",
    summary: "Unforgiving in the way a monitor is supposed to be.",
    description:
      "An eight-inch cone with room control and high-trim switches. Mixes that translate here tend to translate elsewhere. Sold individually.",
    attributes: { power_watts: 120 },
    variants: [
      { sku: "YAM-HS8-BK", options: {}, priceMinor: 44_900, stock: 12, weightGrams: 10_200 }
    ]
  },
  {
    categorySlug: "cables",
    brandSlug: "ernie-ball",
    slug: "braided-instrument-cable",
    name: "Braided Instrument Cable",
    summary: "Straight-to-angled, in the three lengths that actually get used.",
    description:
      "Oxygen-free copper with a braided jacket that does not develop memory. The strain relief is the part that usually fails first; this one is moulded.",
    attributes: { cable_length_m: 6, connector: ["ts"], balanced: false },
    extraCategories: ["guitars"],
    variants: [
      {
        sku: "EB-CBL-3M",
        options: { length: "3" },
        priceMinor: 2_490,
        stock: 60,
        weightGrams: 220
      },
      {
        sku: "EB-CBL-6M",
        options: { length: "6" },
        priceMinor: 3_290,
        stock: 45,
        weightGrams: 380
      },
      { sku: "EB-CBL-9M", options: { length: "9" }, priceMinor: 4_190, stock: 20, weightGrams: 540 }
    ]
  },
  {
    categorySlug: "cables",
    brandSlug: "ernie-ball",
    slug: "microphone-cable-xlr",
    name: "Microphone Cable XLR",
    summary: "Balanced XLR that survives being coiled badly for years.",
    description:
      "A quad-star core with a spiral shield, terminated in metal-shell connectors. Balanced, so long runs stay quiet next to lighting rigs.",
    attributes: { cable_length_m: 6, connector: ["xlr"], balanced: true },
    variants: [
      {
        sku: "EB-XLR-3M",
        options: { length: "3" },
        priceMinor: 2_990,
        stock: 40,
        weightGrams: 260
      },
      { sku: "EB-XLR-6M", options: { length: "6" }, priceMinor: 3_990, stock: 35, weightGrams: 460 }
    ]
  },
  {
    categorySlug: "strings",
    brandSlug: "ernie-ball",
    slug: "regular-slinky-nickel",
    name: "Regular Slinky Nickel Wound",
    summary: "10-46, the default for a reason.",
    description:
      "Nickel-plated steel on a tin-plated hex core. Consistent set to set, which is the only property that matters once a guitar is set up around them.",
    attributes: { string_gauge: ["10-46"] },
    extraCategories: ["guitars"],
    variants: [
      { sku: "EB-2221-1", options: { pack: "1" }, priceMinor: 990, stock: 200, weightGrams: 60 },
      {
        sku: "EB-2221-3",
        options: { pack: "3" },
        priceMinor: 2_490,
        compareAtMinor: 2_970,
        stock: 80,
        weightGrams: 180
      }
    ]
  },
  {
    categorySlug: "strings",
    brandSlug: "ernie-ball",
    slug: "super-slinky-nickel",
    name: "Super Slinky Nickel Wound",
    summary: "9-42, for lighter fingers and higher bends.",
    description:
      "The same alloy and core as the Regular set, a gauge lighter. Worth a truss rod check when switching between the two.",
    attributes: { string_gauge: ["9-42"] },
    variants: [
      { sku: "EB-2223-1", options: { pack: "1" }, priceMinor: 990, stock: 180, weightGrams: 58 }
    ]
  }
];
