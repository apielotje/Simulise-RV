/* Compacte opdrachtenpagina van een groep (/groups/school/<id>/assignments): smallere kolommen per student,
 * een lagere kop met schuine namen, lagere rijen en sectiekoppen zonder de vaste uitleg. Op het bekijk- en
 * beoordeelscherm een compacte lijst met studenten: lage rijen, volledige namen die met CSS na een vaste breedte
 * worden afgekapt (...) en een smaller statusvakje. Vooral CSS onder html[data-ext-compact] in stijl.css.
 * Ook: het blok Omschrijving is in te klappen (klik op de kop) en staat standaard dicht; open per opdracht onthouden
 * zolang de pagina openstaat.
 * Popupje om een leerlijn te beoordelen (.education-aspect-review-modal): een klik erbuiten sluit het, via de knop van
 * Simulise zelf (prullenbak, closeAspect: sluit alleen, vraagt eerst bij niet-opgeslagen feedback; wist niets). Alleen als
 * de klik ook buiten begon (slepen vanuit het popupje telt niet) en niet in een dialoog (sweetalert .swal-overlay).
 * Kleur van de leerlijn: staat niet in de DOM. Bij een klik in het web (canvas) de kleur van het label het dichtst bij
 * die hoek uit de pixels lezen (labels zijn in de leerlijnkleur getekend); anders terugrekenen uit de inline tint van het
 * gekozen rondje (getShadeForScore). De tint per niveau als --ext-k1.. op het popupje. */
Ext.register({
  id: 'compact',
  init(Ext) {
    this.aan = true;
    Ext.root.setAttribute('data-ext-compact', '');
    this.open = new Set();
    this.klik = (e) => {
      const h = e.target.closest?.('h2[data-ext-klap]');
      if (!h) return;
      const id = location.pathname;
      if (this.open.has(id)) this.open.delete(id); else this.open.add(id);
      this.namen();
    };
    document.addEventListener('click', this.klik);
    const popup = '.education-aspect-review-modal';
    const vrij = (el) => !el?.closest?.(`${popup}, .swal-overlay, .modal, [role="dialog"], .tooltip`);
    this.neer = (e) => {
      this.buiten = e.button === 0 && vrij(e.target);
      if (e.target instanceof HTMLCanvasElement) this.webKlik = { t: Date.now(), k: this.labelKleur(e.target, e.clientX, e.clientY) };
    };
    this.buitenKlik = (e) => {
      const ok = this.buiten && vrij(e.target);
      this.buiten = false;
      if (!ok || document.querySelector('.swal-overlay--show-modal')) return;
      for (const m of document.querySelectorAll(popup)) m.querySelector('.modal-close-button')?.parentElement?.click();
    };
    document.addEventListener('pointerdown', this.neer, true);
    document.addEventListener('click', this.buitenKlik, true);
    Ext.klaar(() => { if (!this.aan) return; this.namen(); this._stop = Ext.volg(() => this.namen(), 300); });
  },
  /* Zelfde rekenwijze als Simulise: per kanaal +/- een vast getal. max = aantal niveaus vanaf 0. */
  tint(hex, n) { return hex.map((c) => Math.max(0, Math.min(255, c + n))); },
  SPRONG: { 2: [0], 3: [0, -40], 4: [40, 0, -40], 5: [60, 0, -20, -60] },
  /* Kleur van het label bij de hoek van de klik: stralen vanaf de rand naar binnen, telkens iets verder van de hoek af,
   * eerste duidelijk gekleurde pixel. Null als het niet lukt (canvas niet leesbaar, geen gekleurd label). */
  labelKleur(c, x, y) {
    try {
      const b = c.getBoundingClientRect(), W = c.width, H = c.height;
      const d = c.getContext('2d').getImageData(0, 0, W, H).data;
      const cx = W / 2, cy = H / 2, sx = W / b.width, sy = H / b.height;
      const hoek = Math.atan2((y - b.top) * sy - cy, (x - b.left) * sx - cx);
      for (let o = 0; o <= 24; o += 2) for (const s of o ? [1, -1] : [1]) {
        const a = hoek + s * o * Math.PI / 180;
        for (let r = Math.hypot(cx, cy); r > Math.min(cx, cy) * 0.3; r -= 1) {
          const px = Math.round(cx + Math.cos(a) * r), py = Math.round(cy + Math.sin(a) * r);
          if (px < 0 || py < 0 || px >= W || py >= H) continue;
          const i = (py * W + px) * 4, p = [d[i], d[i + 1], d[i + 2]], mx = Math.max(...p);
          if (d[i + 3] > 200 && mx && (mx - Math.min(...p)) / mx > 0.4) return p;
        }
      }
    } catch { /* canvas niet leesbaar */ }
    return null;
  },
  kleur(m) {
    const r = [...m.querySelectorAll('.education-skill-phase-circle')];
    const max = r.length - 1, sprong = this.SPRONG[max];
    if (!sprong) return;
    if (!m.hasAttribute('data-ext-web')) {             // nieuw popupje: kleur van de klik in het web, als die vers is
      m.setAttribute('data-ext-web', '');
      const w = this.webKlik;
      if (w?.k && Date.now() - w.t < 3000) m.dataset.extWeb = w.k.join(',');
    }
    const rgb = (e) => e.style.backgroundColor.match(/\d+/g).slice(0, 3).map(Number);
    const i = r.findIndex((e) => /rgb/.test(e.style.backgroundColor));
    const uitWeb = m.dataset.extWeb ? m.dataset.extWeb.split(',').map(Number) : null;
    if (!uitWeb && i < 2) return;                      // geen klik in het web en niets gekleurds gekozen: groen laten
    const basis = uitWeb || this.tint(rgb(r[i]), -sprong[i - 2]);
    sprong.forEach((n, j) => {
      const w = `rgb(${this.tint(basis, n).join(', ')})`;
      if (m.style.getPropertyValue(`--ext-k${j + 1}`) !== w) m.style.setProperty(`--ext-k${j + 1}`, w);
    });
  },
  pagina() { return /\/assignment\/[^/]+\/(view|review)(?:$|[/?#])/.test(location.pathname); },

  /* Het terug-knopje van Simulise boven de studentenlijst kost ruimte; weg ermee. In plaats daarvan een pijltje in een
   * rondje voor de studentnaam in de paginakop, met dezelfde bestemming (het groepsoverzicht). */
  terug() {
    if (!this.pagina() || !document.querySelector('.review-group-panel')) {
      document.querySelectorAll('.ext-terug').forEach((e) => e.remove());
      return;
    }
    const origineel = [...document.querySelectorAll('.review-group-panel > a[href]')]
      .find((a) => a.querySelector('.fa-angle-left, .fa-chevron-left'));
    if (origineel) origineel.classList.add('ext-terug-weg');
    let href = origineel?.getAttribute('href') || '';
    if (!href) { try { href = new URL(location.href).searchParams.get('_continue') || ''; } catch { /* geen URL */ } }
    const titel = document.querySelector('#content header.header-md .header-title') || document.querySelector('header.header-md .header-title');
    if (!titel) return;
    let knop = document.querySelector('.ext-terug');
    if (!knop) {
      knop = document.createElement('a');
      knop.className = 'ext-terug';
      knop.title = 'Terug naar de opdrachten';
      knop.setAttribute('aria-label', 'Terug');
      knop.innerHTML = '<i class="fal fa-angle-left"></i>';
    }
    if (href) {
      if (knop.getAttribute('href') !== href) knop.setAttribute('href', href);
      knop.onclick = null;
    } else if (!knop.onclick) {
      knop.onclick = (e) => { e.preventDefault(); history.back(); };
    }
    const naam = titel.querySelector('.header-text-first-item') || titel.querySelector('.header-text');
    if (naam) { if (naam.previousElementSibling !== knop) naam.before(knop); }
    else if (titel.firstElementChild !== knop) titel.prepend(knop);
  },

  /* Simulise maakt de studentenlijst inline 100vh - 40px hoog, maar het scrollvak (#scrollable-page-wrapper) begint lager
   * (bovenbalk + paginakop, met slank 78px). Dan steekt de lijst onder het scherm uit en scrolt de pagina terwijl er niets
   * overloopt. Hier: de hoogte van het zichtbare scrollvak, via --ext-paneel-h op <html> (stijl.css). */
  paneelHoogte() {
    const v = document.getElementById('scrollable-page-wrapper');
    const w = v && document.querySelector('.review-group-panel') ? `${v.clientHeight}px` : '';
    if (Ext.root.style.getPropertyValue('--ext-paneel-h') !== w) {
      if (w) Ext.root.style.setProperty('--ext-paneel-h', w); else Ext.root.style.removeProperty('--ext-paneel-h');
    }
  },
  namen() {
    this.paneelHoogte();
    this.terug();
    // Feedback en beoordelen (Reflecties/rubric, Beoordeling) naast elkaar: data-ext-naast op hun blok; de CSS zet de
    // container op een raster van twee kolommen waarin de rest de hele breedte neemt. Alleen als beide er zijn.
    const blokken = [...document.querySelectorAll('.review-group-panel + .flex-column > .fluid-container-max-width > div')];
    const kop = (b) => (b.querySelector(':scope > h2')?.textContent || '').trim().toLowerCase();
    const naast = blokken.filter((b) => /^(feedback|reflecties|beoordel|rubric)/.test(kop(b)));
    const twee = naast.some((b) => kop(b).startsWith('feedback')) && naast.length >= 2;
    for (const b of blokken) {
      const w = twee && naast.includes(b) ? (kop(b).startsWith('feedback') ? 'fb' : 'oordeel') : null;
      if (w !== b.getAttribute('data-ext-naast')) { if (w) b.setAttribute('data-ext-naast', w); else b.removeAttribute('data-ext-naast'); }
    }
    for (const m of document.querySelectorAll('.education-aspect-review-modal')) this.kleur(m);
    for (const k of document.querySelectorAll('.education-aspect-review-modal .modal-close-button')) {
      if (k.parentElement.title !== 'Sluiten') k.parentElement.title = 'Sluiten';
    }
    const h = [...document.querySelectorAll('.fluid-container-max-width > .spacing-bottom-30 > h2')].find((x) => x.textContent.trim() === 'Omschrijving');
    if (h) {
      if (!h.hasAttribute('data-ext-klap')) h.setAttribute('data-ext-klap', '');
      const dicht = !this.open.has(location.pathname);
      if (dicht !== h.parentElement.hasAttribute('data-ext-dicht')) h.parentElement.toggleAttribute('data-ext-dicht', dicht);
    }
  },
  destroy(Ext) {
    this.aan = false;
    this._stop?.();
    document.removeEventListener('click', this.klik);
    document.removeEventListener('pointerdown', this.neer, true);
    document.removeEventListener('click', this.buitenKlik, true);
    document.querySelectorAll('[data-ext-klap]').forEach((e) => e.removeAttribute('data-ext-klap'));
    document.querySelectorAll('[data-ext-dicht]').forEach((e) => e.removeAttribute('data-ext-dicht'));
    document.querySelectorAll('[data-ext-naast]').forEach((e) => e.removeAttribute('data-ext-naast'));
    document.querySelectorAll('[data-ext-web]').forEach((e) => { e.removeAttribute('data-ext-web'); for (let j = 1; j <= 4; j++) e.style.removeProperty(`--ext-k${j}`); });
    document.querySelectorAll('.ext-terug').forEach((e) => e.remove());
    document.querySelectorAll('.ext-terug-weg').forEach((e) => e.classList.remove('ext-terug-weg'));
    Ext.root.style.removeProperty('--ext-paneel-h');
    Ext.root.removeAttribute('data-ext-compact');
  },
});
