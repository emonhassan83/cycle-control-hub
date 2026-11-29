export const siteConfig = {
  name: "CycleHub",
  tagline: "Rent, buy and ride",
  description:
    "Premium motorcycle rentals, new and used bikes, and fitment-matched parts and gear — plus the tools businesses use to run their fleet.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  supportEmail: "support@cyclehub.example",
  supportPhone: "(800) 555-0199",
};

/** Public header navigation (mega-menu). */
export const mainNav = [
  {
    label: "Rentals",
    href: "/rentals",
    columns: [
      {
        title: "Rent by location",
        links: [
          { label: "Denver, CO", href: "/rentals/location/denver" },
          { label: "Las Vegas, NV", href: "/rentals/location/las-vegas" },
          { label: "Los Angeles, CA", href: "/rentals/location/los-angeles" },
          { label: "Asheville, NC", href: "/rentals/location/asheville" },
          { label: "Miami, FL", href: "/rentals/location/miami" },
        ],
      },
      {
        title: "Rent by style",
        links: [
          { label: "Adventure", href: "/rentals?category=adventure" },
          { label: "Touring", href: "/rentals?category=touring" },
          { label: "Cruiser", href: "/rentals?category=cruiser" },
          { label: "Sport & naked", href: "/rentals?category=naked" },
          { label: "Electric", href: "/rentals?category=electric" },
        ],
      },
      {
        title: "Ride with us",
        links: [
          { label: "Guided experiences", href: "/experiences" },
          { label: "All locations", href: "/locations" },
          { label: "How renting works", href: "/rentals#how-it-works" },
        ],
      },
    ],
  },
  {
    label: "Motorcycles",
    href: "/motorcycles",
    columns: [
      {
        title: "Shop bikes",
        links: [
          { label: "New motorcycles", href: "/motorcycles?condition=new" },
          { label: "Used & certified", href: "/motorcycles?condition=used" },
          { label: "Compare bikes", href: "/compare" },
          { label: "Bike finder", href: "/motorcycles/finder" },
        ],
      },
    ],
  },
  {
    label: "Parts",
    href: "/parts",
    columns: [
      {
        title: "Parts",
        links: [
          { label: "Brakes", href: "/parts/category/brakes" },
          { label: "Filters & fluids", href: "/parts/category/filters-fluids" },
          { label: "Tires", href: "/parts/category/tires" },
          { label: "Exhaust", href: "/parts/category/exhaust" },
          { label: "Chain & sprockets", href: "/parts/category/chain-sprockets" },
        ],
      },
      {
        title: "Accessories",
        links: [
          { label: "Luggage", href: "/parts/category/luggage" },
          { label: "Crash protection", href: "/parts/category/protection" },
          { label: "Lighting", href: "/parts/category/lighting" },
          { label: "Communication", href: "/parts/category/communication" },
        ],
      },
    ],
  },
  {
    label: "Gear",
    href: "/parts?group=gear",
    columns: [
      {
        title: "Riding gear",
        links: [
          { label: "Helmets", href: "/parts/category/helmets" },
          { label: "Jackets", href: "/parts/category/jackets" },
          { label: "Gloves", href: "/parts/category/gloves" },
          { label: "Boots", href: "/parts/category/boots" },
        ],
      },
    ],
  },
  { label: "Service", href: "/service" },
  { label: "Deals", href: "/deals" },
] as const;
