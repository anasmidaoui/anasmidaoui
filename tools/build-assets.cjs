/**
 * Generates the static SVG assets of the profile README (light and dark variants):
 *   assets/banner.svg, assets/banner-mobile.svg, assets/divider.svg,
 *   assets/skills/<category>-{dark,light}.svg, assets/projects/<project>-{dark,light}.svg
 *
 * Cards are 390 px wide and placed inline in the README: two per row on desktop,
 * one per row on mobile, without shrinking the text.
 *
 * Usage:  cd tools && npm install && npm run build
 * Logos: Simple Icons (CC0). The banners embed assets/profile.png, re-encoded without metadata
 * (replace the file to change the photo; if it is missing, a placeholder with initials is drawn).
 */
const fs = require("fs");
const path = require("path");
const si = require("simple-icons");
const sharp = require("sharp");

const ROOT = path.resolve(__dirname, "..");
const ASSETS = path.join(ROOT, "assets");

const FONT = "'Segoe UI', -apple-system, BlinkMacSystemFont, 'Helvetica Neue', Arial, sans-serif";
const MONO = "'JetBrains Mono', 'SFMono-Regular', Consolas, 'Liberation Mono', monospace";

const THEMES = {
  dark: {
    card: "#161B22", tile: "#0D1117", border: "#30363D", text: "#F0F6FC", muted: "#8B949E",
    blue: "#58A6FF", cyan: "#00D9FF", violet: "#8B5CF6", chip: "#21262D",
  },
  light: {
    card: "#F6F8FA", tile: "#FFFFFF", border: "#D0D7DE", text: "#1F2328", muted: "#59636E",
    blue: "#0969DA", cyan: "#0E7490", violet: "#7C3AED", chip: "#EAEEF2",
  },
};

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/* ---------- colour helpers: keep brand logos readable on both themes ---------- */
const hexToRgb = (h) => [0, 2, 4].map((i) => parseInt(h.replace("#", "").slice(i, i + 2), 16));
const rgbToHex = (c) => "#" + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
const lum = (h) => {
  const [r, g, b] = hexToRgb(h).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const mix = (a, b, t) => rgbToHex(hexToRgb(a).map((v, i) => v + (hexToRgb(b)[i] - v) * t));
function readable(color, background, min = 3) {
  let c = color;
  const towards = lum(background) < 0.5 ? "#FFFFFF" : "#000000";
  for (let t = 0.1; contrast(c, background) < min && t <= 1; t += 0.1) c = mix(color, towards, t);
  return c;
}

/* ---------- icons ---------- */
// Line glyphs (24x24) for skills without a brand logo.
const GLYPHS = {
  sql: "M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3Zm0 0v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3",
  api: "M8 3.5c-2 0-3 1-3 3v2.5c0 1.3-.9 2.5-2.3 2.5C4.1 11.5 5 12.7 5 14v2.5c0 2 1 3 3 3M16 3.5c2 0 3 1 3 3v2.5c0 1.3.9 2.5 2.3 2.5-1.4 0-2.3 1.2-2.3 2.5v2.5c0 2-1 3-3 3M10 12h.01M14 12h.01",
  microservices: "M3 3h7v7H3zM14 3h7v7h-7zM8.5 14h7v7h-7zM10 6.5h4M6.5 10l3.5 4M17.5 10 14 14",
  logs: "M6 3h9l4 4v14H6zM15 3v4h4M9 11h7M9 14.5h7M9 18h4",
  browser: "M3 5h18v14H3zM3 9h18M6 7h.01M8.5 7h.01",
};

// Ordered by relevance for a Software Engineering & DevOps profile; shown in pairs (side by side) of equal height.
const SKILLS = [
  ["backend", "Backend & Microservices", [
    ["Spring Boot", "siSpringboot"], ["Microservices", "glyph:microservices"], ["REST APIs", "glyph:api"],
    ["FastAPI", "siFastapi"], ["Flask", "siFlask"],
  ]],
  ["devops", "DevOps & Infrastructure", [
    ["Docker", "siDocker"], ["Kubernetes", "siKubernetes"], ["Terraform", "siTerraform"], ["GitHub Actions", "siGithubactions"],
    ["Nginx", "siNginx"], ["Linux", "siLinux"], ["Git", "siGit"],
  ]],
  ["observability", "Monitoring & Observability", [
    ["Prometheus", "siPrometheus"], ["Grafana", "siGrafana"], ["Loki", "glyph:logs", "#F2CC0C"], ["Jaeger", "siJaeger"],
  ]],
  ["databases", "Databases", [["PostgreSQL", "siPostgresql"], ["MySQL", "siMysql"]]],
  ["languages", "Programming Languages", [
    ["Java", "siOpenjdk", "#F89820"], ["Python", "siPython"], ["TypeScript", "siTypescript"], ["JavaScript", "siJavascript"],
    ["C", "siC", "#659AD2"], ["SQL", "glyph:sql"],
  ]],
  ["frontend", "Frontend Development", [
    ["Angular", "siAngular", "#DD0031"], ["React", "siReact"], ["HTML5", "siHtml5"], ["CSS3", "siCss", "#663399"],
    ["Tailwind CSS", "siTailwindcss"],
  ]],
  ["ai", "Artificial Intelligence", [
    ["TensorFlow", "siTensorflow"], ["Keras", "siKeras"], ["Scikit-learn", "siScikitlearn"], ["Pandas", "siPandas"],
    ["NumPy", "siNumpy"],
  ]],
  ["testing", "Testing", [
    ["JUnit 5", "siJunit5"], ["Playwright", si.siPlaywright ? "siPlaywright" : "glyph:browser", "#2EAD33"], ["Vitest", "siVitest"],
  ]],
];

function iconMarkup(spec, override, background, accent, size, x, y) {
  if (spec.startsWith("glyph:")) {
    const color = readable(override || accent, background);
    return `<g transform="translate(${x} ${y}) scale(${size / 24})"><path d="${GLYPHS[spec.slice(6)]}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  }
  const icon = si[spec];
  if (!icon) throw new Error(`Simple Icons: ${spec} not found`);
  const color = readable(override || `#${icon.hex}`, background);
  return `<g transform="translate(${x} ${y}) scale(${size / 24})"><path d="${icon.path}" fill="${color}"/></g>`;
}

const defsAccent = (t) => `<linearGradient id="accent" x1="0" x2="1"><stop offset="0" stop-color="${t.blue}"/><stop offset=".5" stop-color="${t.cyan}"/><stop offset="1" stop-color="${t.violet}"/></linearGradient>`;

/* ---------- skill category cards ---------- */
function skillsSvg([, title, items], theme, rowsShown) {
  const t = THEMES[theme];
  const W = 390, PAD = 16, COLS = 4, GAP = 8, TH = 82;
  const TW = (W - 2 * PAD - (COLS - 1) * GAP) / COLS;
  const rows = Math.ceil(items.length / COLS);
  const shown = Math.max(rows, rowsShown || 0);
  const H = 56 + shown * TH + (shown - 1) * GAP + PAD;
  const offset = ((shown - rows) * (TH + GAP)) / 2; // centre la grille dans une carte plus haute
  const tiles = items
    .map(([label, spec, override], i) => {
      const x = PAD + (i % COLS) * (TW + GAP);
      const y = 56 + offset + Math.floor(i / COLS) * (TH + GAP);
      return `<rect x="${x}" y="${y}" width="${TW}" height="${TH}" rx="12" fill="${t.tile}" stroke="${t.border}"/>
  ${iconMarkup(spec, override, t.tile, t.blue, 30, x + (TW - 30) / 2, y + 14)}
  <text x="${x + TW / 2}" y="${y + TH - 14}" text-anchor="middle" font-family="${FONT}" font-size="${label.length > 12 ? 10.5 : 11.5}" font-weight="500" fill="${t.text}">${esc(label)}</text>`;
    })
    .join("\n  ");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="t">
  <title id="t">${esc(title)}: ${esc(items.map((i) => i[0]).join(", "))}</title>
  <defs>${defsAccent(t)}</defs>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="16" fill="${t.card}" stroke="${t.border}"/>
  <rect x="${PAD}" y="22" width="4" height="18" rx="2" fill="url(#accent)"/>
  <text x="${PAD + 14}" y="36" font-family="${FONT}" font-size="15" font-weight="700" fill="${t.text}">${esc(title)}</text>
  ${tiles}
</svg>
`;
}

/* ---------- project cards ---------- */
function wrap(text, maxChars) {
  const lines = [];
  let line = "";
  for (const w of text.split(" ")) {
    if ((line + " " + w).trim().length > maxChars) {
      lines.push(line.trim());
      line = w;
    } else line += " " + w;
  }
  if (line.trim()) lines.push(line.trim());
  return lines;
}

const PROJECTS = [
  {
    file: "observability",
    kicker: "PFA · ENSIAS — Observability & AIOps",
    title: "Intelligent Microservices Observability",
    bullets: [
      "Metrics, logs and distributed traces of containerized Spring Boot microservices.",
      "Chaos engineering (CPU, memory, latency, 5xx) produced ~11,500 labelled samples.",
      "RandomForest model classifying 5 service states in real time.",
      "AI-assisted remediation (LLaMA 3.1 via Groq) with direct Docker actions.",
    ],
    stack: ["Spring Boot", "FastAPI", "React", "Docker", "Prometheus", "Grafana", "Loki", "Jaeger", "Scikit-learn"],
    link: "github.com/anasmidaoui/plateforme-de_monitoring",
  },
  {
    file: "labeco",
    kicker: "Internship · LabEco Maroc — Microservices",
    title: "B2B E-commerce Platform — LabEco",
    bullets: [
      "B2B platform for laboratory equipment: 3,870 products, 31,031 references.",
      "Spring Boot microservices (catalog, pricing, stock, orders), one PostgreSQL database each.",
      "Accent-insensitive full-text search, tiered pricing, stock and order management.",
      "Deployed with Docker Compose and Nginx.",
    ],
    stack: ["Java", "Spring Boot", "Angular", "PostgreSQL", "Docker", "Nginx"],
    link: "github.com/anasmidaoui/plateforme-labeco",
  },
  {
    file: "eventhub",
    kicker: "Team project · ENSIAS — Distributed systems",
    title: "EventHUB — Event Booking Platform",
    bullets: [
      "Event discovery and booking: cinema, theatre, concerts and trips.",
      "Spring Boot microservices for auth, events and bookings, with Eureka and OpenFeign.",
      "React 18 front end, Spring Security with BCrypt, one MySQL database per service.",
      "Five containers orchestrated with Docker Compose and health checks.",
    ],
    stack: ["Spring Boot", "Spring Cloud", "React", "MySQL", "Docker"],
    link: "github.com/anasmidaoui/app-reservation",
  },
  {
    file: "har-wifi-csi",
    kicker: "Internship · Mohammed VI University Hospital — AI",
    title: "Human Activity Recognition — Wi-Fi CSI",
    bullets: [
      "Activity recognition from Wi-Fi Channel State Information (CSI) signals.",
      "Preprocessing: .dat to .csv conversion, normalization, segmentation.",
      "Three deep learning models: 1D CNN, BLSTM, GRU + CNN (TensorFlow/Keras).",
      "Flask web app to upload CSV files and visualize predictions in real time.",
    ],
    stack: ["Python", "TensorFlow", "Keras", "Pandas", "NumPy", "Flask"],
    link: null,
    note: "Internship project — source code not public",
  },
  {
    file: "mikafarm",
    kicker: "Founder · AgriTech startup",
    title: "Mikafarm — Smart Farm Automation",
    bullets: [
      "AgriTech startup working on the intelligent automation of farms.",
      "Automation of irrigation systems and remote control.",
      "Embedded systems and IoT.",
    ],
    stack: ["Irrigation automation", "Remote control", "Embedded systems", "IoT"],
    link: null,
    note: "Startup project — description only",
  },
];

function projectSvg(p, theme, fixedHeight) {
  const t = THEMES[theme];
  const W = 390, PAD = 20;
  const parts = [];
  let y = PAD + 16;
  parts.push(`<text x="${PAD}" y="${y}" font-family="${MONO}" font-size="10.5" letter-spacing="0.5" fill="${t.muted}">${esc(p.kicker.toUpperCase())}</text>`);
  y += 28;
  for (const l of wrap(p.title, 34)) {
    parts.push(`<text x="${PAD}" y="${y}" font-family="${FONT}" font-size="18" font-weight="700" fill="${t.text}">${esc(l)}</text>`);
    y += 24;
  }
  y += 2;
  for (const b of p.bullets) {
    wrap(b, 48).forEach((l, i) => {
      if (i === 0) parts.push(`<circle cx="${PAD + 3}" cy="${y - 4.5}" r="2.5" fill="${t.cyan}"/>`);
      parts.push(`<text x="${PAD + 13}" y="${y}" font-family="${FONT}" font-size="13" fill="${t.muted}">${esc(l)}</text>`);
      y += 18;
    });
    y += 3;
  }
  y += 12;
  let x = PAD;
  for (const s of p.stack) {
    const w = Math.round(s.length * 6.5 + 16);
    if (x + w > W - PAD) {
      x = PAD;
      y += 28;
    }
    parts.push(`<rect x="${x}" y="${y - 14}" width="${w}" height="22" rx="11" fill="${t.chip}" stroke="${t.border}"/>`);
    parts.push(`<text x="${x + w / 2}" y="${y + 1}" text-anchor="middle" font-family="${MONO}" font-size="10.5" fill="${t.text}">${esc(s)}</text>`);
    x += w + 6;
  }
  const natural = y + 52;
  const H = fixedHeight || natural;
  const fy = H - PAD - 2;
  parts.push(
    p.link
      ? `<text x="${PAD}" y="${fy}" font-family="${MONO}" font-size="11" font-weight="600" fill="${t.blue}">${esc(p.link)} →</text>`
      : `<text x="${PAD}" y="${fy}" font-family="${MONO}" font-size="11" fill="${t.muted}">${esc(p.note)}</text>`,
  );
  return {
    height: natural,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="t">
  <title id="t">${esc(p.title)}</title>
  <defs>${defsAccent(t)}<clipPath id="c"><rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="16"/></clipPath></defs>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="16" fill="${t.card}" stroke="${t.border}"/>
  <rect width="${W}" height="4" fill="url(#accent)" clip-path="url(#c)"/>
  ${parts.join("\n  ")}
</svg>
`,
  };
}

/* ---------- divider ---------- */
const dividerSvg = () => `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="24" viewBox="0 0 1200 24" role="img" aria-label="Section divider">
  <defs>
    <linearGradient id="l" x1="0" x2="1">
      <stop offset="0" stop-color="#58A6FF" stop-opacity="0"/><stop offset=".3" stop-color="#58A6FF"/>
      <stop offset=".5" stop-color="#00D9FF"/><stop offset=".7" stop-color="#8B5CF6"/><stop offset="1" stop-color="#8B5CF6" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect x="0" y="11" width="1200" height="2" rx="1" fill="url(#l)"/>
  <rect x="594" y="6" width="12" height="12" rx="2" transform="rotate(45 600 12)" fill="#0D1117" stroke="#00D9FF" stroke-width="2"/>
</svg>
`;

/* ---------- banners ---------- */
async function photoTag(cx, cy, r) {
  const file = path.join(ASSETS, "profile.png");
  if (!fs.existsSync(file)) {
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#161B22"/><text x="${cx}" y="${cy + 20}" text-anchor="middle" font-family="${FONT}" font-size="${Math.round(r * 0.42)}" font-weight="700" fill="#58A6FF">AE</text>`;
  }
  // sharp drops EXIF/XMP/ICC metadata unless explicitly asked to keep it.
  const jpg = await sharp(file).resize(2 * r, 2 * r).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
  return `<image href="data:image/jpeg;base64,${jpg.toString("base64")}" x="${cx - r}" y="${cy - r}" width="${2 * r}" height="${2 * r}" clip-path="url(#avatar)"/>`;
}

const bannerDefs = (cx, cy, r, w, h) => `<defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0D1117"/><stop offset="1" stop-color="#111827"/></linearGradient>
    <radialGradient id="glowBlue" cx="0.85" cy="0.1" r="0.6"><stop offset="0" stop-color="#58A6FF" stop-opacity=".22"/><stop offset="1" stop-color="#58A6FF" stop-opacity="0"/></radialGradient>
    <radialGradient id="glowViolet" cx="0.1" cy="1" r="0.6"><stop offset="0" stop-color="#8B5CF6" stop-opacity=".2"/><stop offset="1" stop-color="#8B5CF6" stop-opacity="0"/></radialGradient>
    <linearGradient id="brand" x1="0" x2="1"><stop offset="0" stop-color="#58A6FF"/><stop offset=".55" stop-color="#00D9FF"/><stop offset="1" stop-color="#8B5CF6"/></linearGradient>
    <pattern id="dots" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#30363D" opacity=".6"/></pattern>
    <clipPath id="frame"><rect width="${w}" height="${h}" rx="20"/></clipPath>
    <clipPath id="avatar"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath>
  </defs>`;
const background = (w, h) => `<rect width="${w}" height="${h}" fill="url(#bg)"/>
    <rect width="${w}" height="${h}" fill="url(#dots)"/>
    <rect width="${w}" height="${h}" fill="url(#glowBlue)"/>
    <rect width="${w}" height="${h}" fill="url(#glowViolet)"/>`;
const availability = (x, y, size = 13) => {
  const label = "Open to a PFE internship · from February 2027";
  const w = Math.round(label.length * size * 0.56 + 44);
  return `<rect x="${x}" y="${y}" width="${w}" height="${size * 2.3}" rx="${size * 1.15}" fill="#0D1117" fill-opacity=".7" stroke="#00D9FF" stroke-opacity=".55"/>
    <circle cx="${x + size * 1.2}" cy="${y + size * 1.15}" r="${size * 0.32}" fill="#00D9FF"/>
    <text x="${x + size * 2}" y="${y + size * 1.55}" font-family="${FONT}" font-size="${size}" font-weight="600" fill="#F0F6FC">${label}</text>`;
};

async function bannerSvg() {
  const W = 1200, H = 380, cx = 210, cy = 190, r = 140;
  const hex = (x0, y0, s) => [...Array(6)].map((_, i) => {
    const a = (Math.PI / 3) * i + Math.PI / 6;
    return `${(x0 + s * Math.cos(a)).toFixed(1)},${(y0 + s * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
  const nodes = [[1010, 110, "#58A6FF"], [1090, 70, "#00D9FF"], [1100, 160, "#8B5CF6"], [1030, 205, "#00D9FF"]];
  const links = [[0, 1], [0, 2], [1, 2], [0, 3], [2, 3]]
    .map(([a, b]) => `<line x1="${nodes[a][0]}" y1="${nodes[a][1]}" x2="${nodes[b][0]}" y2="${nodes[b][1]}" stroke="#30363D" stroke-width="1.5"/>`).join("\n    ");
  const hexes = nodes.map(([x, y, c]) => `<polygon points="${hex(x, y, 20)}" fill="#161B22" stroke="${c}" stroke-width="1.8"/>`).join("\n    ");
  const stages = ["build", "test", "deploy", "observe"];
  const sx = 400, sy = 318, sw = 96, sg = 46;
  const pipeline = stages.map((s, i) => {
    const x = sx + i * (sw + sg);
    return `<rect x="${x}" y="${sy - 15}" width="${sw}" height="30" rx="15" fill="#161B22" stroke="#30363D"/>
    <text x="${x + sw / 2}" y="${sy + 4.5}" text-anchor="middle" font-family="${MONO}" font-size="12.5" fill="#8B949E">${s}</text>`;
  }).join("\n    ");
  const end = sx + 3 * (sw + sg) + sw;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="title desc">
  <title id="title">Anas El Midaoui — Software Engineering &amp; DevOps</title>
  <desc id="desc">Building Scalable, Reliable &amp; Intelligent Systems. Open to a PFE internship from February 2027.</desc>
  ${bannerDefs(cx, cy, r, W, H)}
  <style>
    .packet { animation: travel 5s ease-in-out infinite; }
    @keyframes travel { 0% { transform: translateX(0); opacity: 0; } 8%, 92% { opacity: 1; } 100% { transform: translateX(${end - sx}px); opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .packet { animation: none; opacity: 0; } }
  </style>
  <g clip-path="url(#frame)">
    ${background(W, H)}
    <path d="M1056 300h86a26 26 0 0 0-4-51.7 36 36 0 0 0-68.6-9.8A30 30 0 0 0 1056 300Z" fill="none" stroke="#30363D" stroke-width="2"/>
    <text x="1098" y="286" text-anchor="middle" font-family="${MONO}" font-size="11" fill="#58A6FF">cloud</text>
    ${links}
    ${hexes}
    <circle cx="${cx}" cy="${cy}" r="${r + 12}" fill="none" stroke="url(#brand)" stroke-width="3"/>
    ${await photoTag(cx, cy, r)}
    ${availability(400, 44)}
    <text x="400" y="122" font-family="${MONO}" font-size="13" letter-spacing="2" fill="#8B949E">ENSIAS · SOFTWARE ENGINEERING · CLASS OF 2027</text>
    <text x="398" y="182" font-family="${FONT}" font-size="56" font-weight="700" fill="#F0F6FC">Anas El Midaoui</text>
    <text x="400" y="226" font-family="${FONT}" font-size="30" font-weight="600" fill="url(#brand)">Software Engineering &amp; DevOps</text>
    <text x="400" y="262" font-family="${FONT}" font-size="19" fill="#8B949E">Building Scalable, Reliable &amp; Intelligent Systems</text>
    <line x1="${sx}" y1="${sy}" x2="${end}" y2="${sy}" stroke="#30363D" stroke-width="1.5"/>
    ${pipeline}
    <circle class="packet" cx="${sx}" cy="${sy}" r="4.5" fill="#00D9FF"/>
    <rect x="0.75" y="0.75" width="${W - 1.5}" height="${H - 1.5}" rx="19.5" fill="none" stroke="#30363D" stroke-width="1.5"/>
  </g>
</svg>
`;
}

// Narrow-screen variant (stacked layout, larger text): selected by the README with a max-width media query.
async function bannerMobileSvg() {
  const W = 720, H = 760, cx = 360, cy = 200, r = 130;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="title desc">
  <title id="title">Anas El Midaoui — Software Engineering &amp; DevOps</title>
  <desc id="desc">Building Scalable, Reliable &amp; Intelligent Systems. Open to a PFE internship from February 2027.</desc>
  ${bannerDefs(cx, cy, r, W, H)}
  <g clip-path="url(#frame)">
    ${background(W, H)}
    <circle cx="${cx}" cy="${cy}" r="${r + 12}" fill="none" stroke="url(#brand)" stroke-width="4"/>
    ${await photoTag(cx, cy, r)}
    <text x="${cx}" y="408" text-anchor="middle" font-family="${MONO}" font-size="20" letter-spacing="2" fill="#8B949E">ENSIAS · CLASS OF 2027</text>
    <text x="${cx}" y="482" text-anchor="middle" font-family="${FONT}" font-size="64" font-weight="700" fill="#F0F6FC">Anas El Midaoui</text>
    <text x="${cx}" y="540" text-anchor="middle" font-family="${FONT}" font-size="38" font-weight="600" fill="url(#brand)">Software Engineering &amp; DevOps</text>
    <text x="${cx}" y="590" text-anchor="middle" font-family="${FONT}" font-size="25" fill="#8B949E">Building Scalable, Reliable &amp;</text>
    <text x="${cx}" y="624" text-anchor="middle" font-family="${FONT}" font-size="25" fill="#8B949E">Intelligent Systems</text>
    ${availability(cx - 302, 662, 20)}
    <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="19" fill="none" stroke="#30363D" stroke-width="2"/>
  </g>
</svg>
`;
}

/* ---------- build ---------- */
(async () => {
  const write = (rel, content) => {
    fs.mkdirSync(path.dirname(path.join(ASSETS, rel)), { recursive: true });
    fs.writeFileSync(path.join(ASSETS, rel), content);
    console.log(`assets/${rel}  ${(Buffer.byteLength(content) / 1024).toFixed(1)} KB`);
  };
  write("banner.svg", await bannerSvg());
  write("banner-mobile.svg", await bannerMobileSvg());
  write("divider.svg", dividerSvg());
  for (const theme of ["dark", "light"]) {
    SKILLS.forEach((category, i) => {
      const pair = SKILLS[i % 2 === 0 ? i + 1 : i - 1];
      const rows = (c) => Math.ceil(c[2].length / 4);
      write(`skills/${category[0]}-${theme}.svg`, skillsSvg(category, theme, pair ? rows(pair) : 0));
    });
    // Cards shown side by side (rows of two) share the same height.
    const paired = PROJECTS.slice(0, 4);
    const height = Math.max(...paired.map((p) => projectSvg(p, theme).height));
    for (const p of PROJECTS) write(`projects/${p.file}-${theme}.svg`, projectSvg(p, theme, paired.includes(p) ? height : undefined).svg);
  }
})();
