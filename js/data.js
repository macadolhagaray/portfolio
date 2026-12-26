/* Portfolio content.
   The pieces come from js/media.js, which build-media.ps1 generates from the
   client folders in TRABAJOS DE CLIENTES: only clients with pieces show up.
   The texts of each project are in js/textos.js, by id (the ids are listed in build-media.ps1).
   Each type folder becomes a section of the project, with its type of project:
     Carruseles / Posteos -> Social media    Historias -> Social media
     Reels / Videos       -> Audiovisual     Meta Ads  -> Ads
     Banner Web           -> Banners web     Mailing   -> Email marketing */
(function () {
  const M = window.MEDIA || {};

  // Texts per project (js/textos.js), in the order they appear on the page.
  const texts = window.TEXTOS || [];

  // Type folder -> sections of the project window.
  const flat = (groups) => groups.flatMap((g) => g.items);
  function sectionsOf(types) {
    const out = [];
    const carGroups = types.Carruseles || [];
    const postGroups = types.Posteos || [];
    const cars = carGroups.concat(postGroups).filter((g) => g.items.length > 1).map((g) => g.items);
    const posts = flat(carGroups.concat(postGroups).filter((g) => g.items.length === 1));
    if (cars.length) out.push({ cat: 'Social Media', label: 'Carruseles', kind: 'car', cars, folder: carGroups.some((g) => g.items.length > 1) ? 'Carruseles' : 'Posteos' });
    if (posts.length) out.push({ cat: 'Social Media', label: 'Posteos', kind: 'grid', items: posts, folder: postGroups.length ? 'Posteos' : 'Carruseles' });
    if (types.Historias) out.push({ cat: 'Social Media', label: 'Historias', folder: 'Historias', kind: 'story', items: flat(types.Historias) });
    if (types.Reels) out.push({ cat: 'Audiovisual', label: 'Reels', folder: 'Reels', kind: 'video', items: flat(types.Reels) });
    if (types.Videos) out.push({ cat: 'Audiovisual', label: 'Videos', folder: 'Videos', kind: 'video', items: flat(types.Videos) });
    if (types['Meta Ads']) out.push({ cat: 'Meta & Google Ads', label: 'Meta Ads', folder: 'Meta Ads', kind: 'grid', items: flat(types['Meta Ads']) });
    if (types['Banner Web']) {
      const by = (k) => flat(types['Banner Web'].filter((g) => g.key === k));
      if (by('desktop').length) out.push({ cat: 'Banners Web', label: 'Banners web · Desktop', folder: 'Banner Web', kind: 'full', items: by('desktop') });
      if (by('mobile').length) out.push({ cat: 'Banners Web', label: 'Banners web · Mobile', folder: 'Banner Web', kind: 'grid', items: by('mobile') });
    }
    if (types.Mailing) out.push({ cat: 'Email Marketing', label: 'Mailing', folder: 'Mailing', kind: 'mail', items: flat(types.Mailing) });
    // Branding: logos as tiles, palette as swatches, pattern as a texture.
    if (types.Logos) out.push({ cat: 'Branding', label: 'Logo y variantes', folder: 'Logos', kind: 'logos', items: flat(types.Logos) });
    if (types['Paleta de Color']) out.push({ cat: 'Branding', label: 'Paleta de color', folder: 'Paleta de Color', kind: 'palette', items: flat(types['Paleta de Color']) });
    if (types.Recursos) out.push({ cat: 'Branding', label: 'Trama', folder: 'Recursos', kind: 'pattern', items: flat(types.Recursos) });
    // Any other folder: shown as a grid of pieces under its own name
    // (as branding if the project is a brand identity).
    const known = ['Carruseles', 'Posteos', 'Historias', 'Reels', 'Videos', 'Meta Ads', 'Banner Web', 'Mailing', 'Logos', 'Paleta de Color', 'Recursos'];
    const otherCat = types.Logos ? 'Branding' : 'Social Media';
    Object.keys(types).filter((k) => !known.includes(k)).forEach((k) =>
      out.push({ cat: otherCat, label: k, folder: k, kind: 'grid', items: flat(types[k]) }));
    return out;
  }
  const firstImage = (sections) => {
    for (const s of sections) {
      const all = s.items || s.cars.flat();
      const img = all.find((x) => !x.video);
      if (img) return img.src;
    }
    return '';
  };

  // Projects: only the ids that have pieces in media.js. New client folders
  // without texts yet still appear, with their folder name.
  const known = texts.map((t) => t.id);
  const ids = known.filter((id) => M[id]).concat(Object.keys(M).filter((id) => !known.includes(id)));
  const projects = ids.map((id) => {
    const t = texts.find((x) => x.id === id) || { id, client: M[id].folder, title: M[id].folder, short: '', long: '', aporte: '' };
    const sections = sectionsOf(M[id].types);
    // Text above each section: once per folder, and only if it adds something to the description.
    const told = new Set([t.long]);
    sections.forEach((s) => {
      const note = (t.notes || {})[s.folder];
      if (note && !told.has(note)) { s.note = note; told.add(note); }
    });
    return {
      ...t, brand: t.brand || t.client, pos: t.pos || 'center',
      cats: [...new Set(sections.map((s) => s.cat))], sections, img: firstImage(sections)
    };
  });

  // The scrolling strip of work. Chosen in "TRABAJOS DE CLIENTES\Destacados web.txt"
  // (read by build-media.ps1 into window.FEATURED): a client line adds 2 of its pieces,
  // a file line adds that piece. Without the list: two pieces of each project, alternating.
  const pickOf = (p) => {
    const all = p.sections
      .filter((s) => ['car', 'grid', 'story', 'logos', 'full'].includes(s.kind))
      .flatMap((s) => s.items || s.cars.map((c) => c[0]))
      .filter((x) => !x.video);
    // Upright pieces first (wide banners take a lot of room in the strip).
    return [...new Set(all.filter((x) => !x.wide).concat(all))].slice(0, 2).map((x) => ({ img: x.src, id: p.id }));
  };
  const chosen = window.FEATURED || [];
  // Mixes the clients: each one's pieces are spread along the strip, keeping their order,
  // and no two neighbours share a client (the strip loops, so last and first count too).
  function mix(list) {
    const by = new Map();
    list.forEach((x) => by.set(x.id, (by.get(x.id) || []).concat(x)));
    const out = [...by.values()].sort((a, b) => b.length - a.length)
      .flatMap((own) => own.map((x, i) => ({ x, at: (i + 0.5) / own.length })))
      .sort((a, b) => a.at - b.at).map((e) => e.x);
    const n = out.length;
    for (let tries = 0; tries < n; tries++) {
      const i = out.findIndex((x, k) => x.id === out[(k + 1) % n].id);
      if (i < 0 || n < 3) break;
      const [x] = out.splice((i + 1) % n, 1);
      // Best gap: the one farthest from this client's other pieces.
      const m = out.length;
      const far = (g) => {
        for (let d = 0; d < m; d++) if (out[(g + d) % m].id === x.id || out[(g - 1 - d + 2 * m) % m].id === x.id) return d;
        return m;
      };
      let best = 0;
      for (let g = 1; g <= m; g++) if (far(g) > far(best)) best = g;
      out.splice(best, 0, x);
    }
    return out;
  }
  const featured = mix(chosen.length
    ? chosen.flatMap((f) => {
      const p = projects.find((x) => x.id === f.id);
      if (!p) return [];
      return f.src ? [{ img: f.src, id: p.id }] : pickOf(p);
    })
    : projects.flatMap(pickOf));

  // [file, name, height in px, project id]: a logo shows only if its project is on the page,
  // or always if it has no project id (null).
  const logos = [
    ['lucky-brand.png', 'Lucky Brand', 24, 'lucky'], ['wanama-kids.png', 'Wanama Kids', 48, 'wan'],
    ['garcon-garcia.svg', 'Garçon García', 32, 'garcon-garcia'],
    ['faber-castell.png', 'Faber-Castell', 50, 'fc'], ['aditi-consulting.png', 'Aditi Consulting', 48, 'aditi'],
    ['mcdonalds.png', 'McDonald’s', 58, 'mcd'], ['havanna.png', 'Havanna', 32, 'havanna'],
    ['colombraro.png', 'Colombraro', 44, 'col'], ['cabrales.png', 'Cabrales', 58, 'cabrales'],
    ['la-casa-del-renault.png', 'La Casa del Renault', 56, null]
  ].filter(([, , , id]) => !id || M[id]).map(([file, name, h]) => ({ src: `assets/logos/${file}`, name, h }));

  // Each strip piece keeps its media item (sizes and light version).
  const itemOf = {};
  Object.values(M).forEach((c) => Object.values(c.types).forEach((gs) => flat(gs).forEach((x) => { itemOf[x.src] = x; })));
  featured.forEach((f) => { f.item = itemOf[f.img] || { src: f.img }; });

  window.PORTFOLIO = {
    projects,
    categories: [
      ['Branding', 'Branding'], ['Social Media', 'Social media'], ['Email Marketing', 'Email marketing'],
      ['Meta & Google Ads', 'Ads'], ['Banners Web', 'Banners web'], ['Audiovisual', 'Audiovisual']
    ],
    featured,
    logos,

    // Tools: [name, logo in assets/tools, level 0–100]. Logos from Iconify (iconify.design).
    tools: [
      ['Illustrator', 'illustrator', 95], ['Photoshop', 'photoshop', 90], ['InDesign', 'indesign', 70],
      ['Premiere Pro', 'premiere', 60], ['After Effects', 'aftereffects', 85], ['Figma', 'figma', 80],
      ['Paquete Office', 'office', 90], ['Canva', 'canva', 95], ['CapCut', 'capcut', 90]
    ].map(([name, logo, level]) => ({ name, logo: `assets/tools/${logo}.svg`, level })),
    // Artificial intelligence: shown together, next to the other knowledge.
    ai: [['Claude', 'claude'], ['Firefly', 'firefly'], ['Gemini', 'gemini'], ['ChatGPT', 'chatgpt']]
      .map(([name, logo]) => ({ name, logo: `assets/tools/${logo}.svg` })),
    jobs: [
      // from / to as 'YYYY-MM'; to: null means "Actualidad". The time spent is worked out from these.
      { from: '2023-10', to: null, role: 'Diseñadora gráfica', where: 'Krab-E Digital Agency' },
      { from: '2022-03', to: null, role: 'Diseñadora gráfica', where: 'Fundación Casa de Jesús' },
      { from: '2023-07', to: '2024-07', role: 'Diseñadora gráfica', where: 'VF Digital Agency' },
      { from: '2021-03', to: '2023-09', role: 'Asesora legislativa', where: 'HCD de Morón' }
    ]
  };
})();
