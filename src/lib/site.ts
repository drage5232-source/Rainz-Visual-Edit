// Shared site data: contact details, image URLs, and the English / Spanish interface text.

export type Lang = "en" | "es";
export const LANGS: Lang[] = ["en", "es"];

export const PHONE = "920-784-5709";
export const PHONE_HREF = "tel:9207845709";
export const EMAIL = "raizandreach@gmail.com";
export const FACEBOOK = "https://www.facebook.com/profile.php?id=61587029071328";
export const LINKEDIN = "https://www.linkedin.com/company/ra%C3%ADz-reach-marketing-llc/";

// Local images live in public/assets/img; the older stock photos and brand logos still load from the WordPress site.
export const IMG = {
  "logo": "https://raizandreachmarketing.com/wp-content/uploads/2026/05/Raiz-Reach-Marketing-LLC-01-e1779455865233.png",
  "tree": "/assets/img/logo-tree.png",
  "park": "https://raizandreachmarketing.com/wp-content/uploads/2026/05/consultant-09.jpg",
  "street": "https://raizandreachmarketing.com/wp-content/uploads/2026/05/consultant-11.jpg",
  "towers": "https://raizandreachmarketing.com/wp-content/uploads/2026/05/consultant-04.jpg",
  "tower": "https://raizandreachmarketing.com/wp-content/uploads/2026/05/consultant-05.jpg",
  "desk": "https://raizandreachmarketing.com/wp-content/uploads/2026/05/consultant-10.jpg",
  "erika": "https://raizandreachmarketing.com/wp-content/uploads/2026/06/image0-scaled.jpeg",
  "jnj": "https://raizandreachmarketing.com/wp-content/uploads/2026/06/image_20260624_202005_0000-300x54.png",
  "kc": "https://raizandreachmarketing.com/wp-content/uploads/2026/06/image_20260624_202002_0000-300x39.png",
  "cisco": "/assets/img/logo-cisco.png",
  // Brand badge logos and social-share images (from the client, 2026-12)
  "badgeGreen": "/assets/img/logo/badge-green.png",
  "badgeCream": "/assets/img/logo/badge-cream.png",
  "ogCard": "/assets/img/logo/og-card.jpg",
  "touchIcon": "/assets/img/logo/apple-touch-icon.png",
  // Client photos (2026-12)
  "erikaPortrait": "/assets/img/photos/erika-portrait.jpg",
  "erikaStudio": "/assets/img/photos/erika-studio-full.jpg",
  "erikaStudioBw": "/assets/img/photos/erika-studio-bw.jpg",
  "familyGathering": "/assets/img/photos/family-gathering.jpg",
  "familyGrandmother": "/assets/img/photos/erika-grandmother.jpg",
  "familyWedding": "/assets/img/photos/family-wedding.jpg",
  "bizHour1": "/assets/img/photos/women-of-the-biz-hour-1.jpg",
  "bizHour2": "/assets/img/photos/women-of-the-biz-hour-2.jpg",
  "ciscoInterview": "/assets/img/photos/cisco-interview.jpg",
} as const;

// Social links shown in the footer and contact card, in order.
export const TIKTOK = "https://tiktok.com/@raizandreachmarketing";

// HoneyBook: public portal page and the contact-form placement id (from the client's embed code).
export const HONEYBOOK_URL = "https://razreachmarketingllc.hbportal.co/public/6982be864c2a0d002c8b4426";
export const HONEYBOOK_PID = "6974e05139dde30007b2a1d4";

// Page slugs, in menu order. "" is the home page.
export const PAGES = { home: "", about: "about", services: "services", pricing: "pricing", faqs: "faqs", contact: "contact" } as const;
export type PageKey = keyof typeof PAGES;

/** URL of a page in a language: /about, /es/about, /, /es */
export function url(lang: Lang, page: PageKey, hash = ""): string {
  const slug = PAGES[page];
  const base = lang === "en" ? (slug ? `/${slug}` : "/") : slug ? `/es/${slug}` : "/es";
  return base + (hash ? `#${hash}` : "");
}

// Services dropdown: anchor on the Services page + icon. Labels are in STRINGS.services_menu.
export const SERVICE_MENU = [
  {
    "anchor": "consultations",
    "icon": "chat"
  },
  {
    "anchor": "audits",
    "icon": "audit"
  },
  {
    "anchor": "strategy",
    "icon": "map"
  },
  {
    "anchor": "optimization",
    "icon": "sliders"
  },
  {
    "anchor": "management",
    "icon": "layers"
  },
  {
    "anchor": "website",
    "icon": "website"
  }
];

// Decorative arc chips: position inside a 1220 x 620 stage.
export const ARC = "<svg class=\"orbit__arc\" viewBox=\"0 0 1220 620\" preserveAspectRatio=\"none\" style=\"position:absolute;inset:0;width:100%;height:100%\"><path d=\"M40 600C120 120 1100 120 1180 600\"/></svg>";
export const ORBITS: Record<string, { icon: string; x: number; y: number; variant: string; size: string }[]> = {
  "home": [
    {
      "icon": "search",
      "x": 47,
      "y": 484,
      "variant": "gold",
      "size": "sm"
    },
    {
      "icon": "instagram",
      "x": 105,
      "y": 390,
      "variant": "",
      "size": ""
    },
    {
      "icon": "tiktok",
      "x": 280,
      "y": 272,
      "variant": "",
      "size": ""
    },
    {
      "icon": "youtube",
      "x": 888,
      "y": 272,
      "variant": "",
      "size": ""
    },
    {
      "icon": "facebook-c",
      "x": 1063,
      "y": 390,
      "variant": "",
      "size": ""
    },
    {
      "icon": "linkedin-c",
      "x": 1129,
      "y": 484,
      "variant": "",
      "size": "sm"
    }
  ],
  "wide": [
    {
      "icon": "instagram",
      "x": 105,
      "y": 390,
      "variant": "",
      "size": ""
    },
    {
      "icon": "tiktok",
      "x": 230,
      "y": 300,
      "variant": "",
      "size": "sm"
    },
    {
      "icon": "search",
      "x": 960,
      "y": 300,
      "variant": "gold",
      "size": "sm"
    },
    {
      "icon": "facebook-c",
      "x": 1063,
      "y": 390,
      "variant": "",
      "size": ""
    }
  ],
  "footer": [
    {
      "icon": "instagram",
      "x": 280,
      "y": 272,
      "variant": "",
      "size": ""
    },
    {
      "icon": "tiktok",
      "x": 584,
      "y": 214,
      "variant": "",
      "size": ""
    },
    {
      "icon": "youtube",
      "x": 888,
      "y": 272,
      "variant": "",
      "size": ""
    }
  ]
};

// Interface text. Values with HTML (spans, <br>, &amp;) are rendered with set:html.
export const STRINGS = {
  "en": {
    "skip": "Skip to content",
    "home_aria": "Raíz & Reach Marketing, home",
    "main_nav": "Main",
    "menu": "Menu",
    "nav": {
      "home": "Home",
      "about": "About",
      "services": "Services",
      "pricing": "Pricing",
      "faqs": "FAQs",
      "contact": "Contact"
    },
    "services_menu": [
      "Consultations &amp; Strategic Advisory",
      "Strategic Channel Audits",
      "Social Media Channel Strategy",
      "Channel Optimization",
      "Ongoing Channel Management",
      "Website Development &amp; Optimization"
    ],
    "get_started": "Get Started",
    "language": "Language",
    "form": {
      "name": "Name",
      "email": "Email Address",
      "phone": "Phone Number",
      "message": "Message",
      "send": "Send"
    },
    "get_in_touch": "Get In <span class=\"serif\">Touch</span>",
    "online_service": "Online Service",
    "follow_us": "Follow Us",
    "company": "Company",
    "links": "Links",
    "tagline": "Fortune 500 Marketing. Local Impact.",
    "built_by": "Website built by",
    "cta_kicker": {
      "soon": "You can also contact me through HoneyBook below",
      "about": "Schedule Your FREE Consultation"
    },
    "cta_title": "Ready to grow <br>your <span class=\"serif\">brand?</span>",
    "cta_text": "I use HoneyBook to keep our projects organized and our communication seamless.",
    "cta_button": {
      "soon": "Connect on HoneyBook",
      "about": "Connect on HoneyBook"
    },
    "to_top": "Back to top"
  },
  "es": {
    "skip": "Ir al contenido",
    "home_aria": "Raíz & Reach Marketing, inicio",
    "main_nav": "Principal",
    "menu": "Menú",
    "nav": {
      "home": "Inicio",
      "about": "Sobre mí",
      "services": "Servicios",
      "pricing": "Precios",
      "faqs": "Preguntas",
      "contact": "Contacto"
    },
    "services_menu": [
      "Consultoría y asesoría estratégica",
      "Auditorías estratégicas de canales",
      "Estrategia de canales en redes sociales",
      "Optimización de canales",
      "Gestión continua de canales",
      "Desarrollo y optimización web"
    ],
    "get_started": "Comenzar",
    "language": "Idioma",
    "form": {
      "name": "Nombre",
      "email": "Correo electrónico",
      "phone": "Teléfono",
      "message": "Mensaje",
      "send": "Enviar"
    },
    "get_in_touch": "Ponte en <span class=\"serif\">contacto</span>",
    "online_service": "Servicio en línea",
    "follow_us": "Síguenos",
    "company": "Empresa",
    "links": "Enlaces",
    "tagline": "Marketing Fortune 500. Impacto local.",
    "built_by": "Sitio web creado por",
    "cta_kicker": {
      "soon": "También puedes contactarme a través de HoneyBook",
      "about": "Agenda tu consulta GRATIS"
    },
    "cta_title": "¿Lista tu marca <br>para <span class=\"serif\">crecer?</span>",
    "cta_text": "Uso HoneyBook para mantener nuestros proyectos organizados y nuestra comunicación sin complicaciones.",
    "cta_button": {
      "soon": "Conectar en HoneyBook",
      "about": "Conectar en HoneyBook"
    },
    "to_top": "Volver arriba"
  }
};
