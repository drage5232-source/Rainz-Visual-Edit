// Shared site data: contact details, image URLs, and the English / Spanish interface text.
// Business details (phone, email, social profiles, founder, service area) live in
// src/content/site.json, which editors change in the Business settings panel at /admin.
import settings from "../content/site.json";

export type Lang = "en" | "es";
export const LANGS: Lang[] = ["en", "es"];

export type SiteSettings = typeof settings;
export const SETTINGS: SiteSettings = settings;

export const PHONE = settings.phone;
/** tel: link for a phone number as typed ("920-784-5709" -> "tel:+19207845709"). */
export function phoneHref(phone: string): string {
  const digits = phone.replace(/[^0-9+]/g, "");
  return `tel:${digits.startsWith("+") ? digits : digits.length === 10 ? `+1${digits}` : digits}`;
}
export const PHONE_HREF = phoneHref(PHONE);
export const EMAIL = settings.email;
export const FACEBOOK = settings.social.facebook;
export const LINKEDIN = settings.social.linkedin;

/** Social profiles shown as icons in the footer and contact card, in order; empty ones are left out. */
export const SOCIAL_ICONS = [
  { key: "facebook", label: "Facebook", icon: "facebook" },
  { key: "linkedin", label: "LinkedIn", icon: "linkedin" },
  { key: "tiktok", label: "TikTok", icon: "tiktok-glyph" },
  { key: "instagram", label: "Instagram", icon: "instagram" },
  { key: "youtube", label: "YouTube", icon: "youtube" },
] as const;

// Shared images (logos, icons, share image). Page photos and their alt text live in src/content/pages/*.json.
export const IMG = {
  "tree": "/assets/img/logo-tree.png",
  // Client logos (homepage strip and About page marquee)
  "jnj": "/assets/img/logo/client-jnj.png",
  "kc": "/assets/img/logo/client-kimberly-clark.png",
  // Shown at most 49px tall; a 120px copy of logo-cisco.png (480 x 254).
  "cisco": "/assets/img/logo/client-cisco-120.png",
  // Brand badge logos and social-share images (from the client, 2026-12)
  // Shown at most 62px (header), 220px (footer) and 150px (contact card) tall, so these are
  // copies about twice that height (the originals, badge-green.png and badge-cream.png, are 1218px).
  "badgeHeader": "/assets/img/logo/badge-green-160.png",
  "badgeGreen": "/assets/img/logo/badge-green-480.png",
  "badgeCream": "/assets/img/logo/badge-cream-320.png",
  "ogCard": "/assets/img/logo/og-card.jpg",
  // Square logo on white (512x512) for search results: Organization schema
  "logoSquare": "/assets/img/logo/logo-square.png",
  "touchIcon": "/assets/img/logo/apple-touch-icon.png",
  // HoneyBook "HYBK" monogram (from the client), shown small in the HoneyBook call-to-action
  "honeybook": "/assets/img/logo/honeybook-hybk.png",
} as const;

export const TIKTOK = settings.social.tiktok;

// HoneyBook: public portal page and the contact-form placement id (from the client's embed code).
export const HONEYBOOK_URL = settings.honeybook;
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
    "contact_form": "Contact form",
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
    "contact_form": "Formulario de contacto",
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
    "cta_kicker": {
      "soon": "También puedes contactarme a través de HoneyBook",
      "about": "Agenda tu consulta GRATIS"
    },
    "cta_title": "¿Tu marca está lista <br>para <span class=\"serif\">crecer?</span>",
    "cta_text": "Uso HoneyBook para mantener nuestros proyectos organizados y nuestra comunicación sin complicaciones.",
    "cta_button": {
      "soon": "Conectar en HoneyBook",
      "about": "Conectar en HoneyBook"
    },
    "to_top": "Volver arriba"
  }
};
