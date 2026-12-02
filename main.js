(() => {
  "use strict";

  const content = window.PORTFOLIO_CONTENT;

  if (!content) {
    console.error("Portfolio content failed to load.");
    document.body.classList.remove("is-loading");
    const loader = document.querySelector("[data-entry-loader]");
    if (loader) loader.hidden = true;
    document.body.classList.add("is-ready");
    return;
  }

  const STORAGE_KEY = "stom-portfolio-language";
  const DEFAULT_LANGUAGE = "id";
  const LOCALES = { id: "id-ID", en: "en-US", zh: "zh-CN" };
  const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)");
  const FINE_POINTER = window.matchMedia("(pointer: fine)");

  const state = {
    lang: DEFAULT_LANGUAGE,
    menuOpen: false,
    languageOpen: false,
    lastFocused: null,
    pendingMenuHide: 0,
    activeSection: undefined,
    audioAvailable: true,
    audioFadeTimer: 0,
    entryDismissed: false,
    carouselCleanup: null,
    portalTarget: 0,
    portalSmooth: 0,
    portalFrame: 0,
  };

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  const reducedMotion = () => REDUCED_MOTION.matches;

  const getPath = (object, path) =>
    path.split(".").reduce((value, key) => (value == null ? undefined : value[key]), object);

  const t = (path) => {
    const value = getPath(content.ui[state.lang], path);
    return typeof value === "string" ? value : "";
  };

  const tr = (value) => {
    if (value == null) return "";
    if (typeof value === "string") return value;
    return value[state.lang] ?? value.id ?? value.en ?? "";
  };

  const escapeHtml = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (character) => {
      const entities = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      };
      return entities[character];
    });

  const pad = (number) => String(number).padStart(2, "0");

  const languageMeta = (code) =>
    content.languages.find((language) => language.code === code) ?? content.languages[0];

  const formatPeriod = (period) => {
    if (!period || !period.start) return "";
    try {
      const formatter = new Intl.DateTimeFormat(LOCALES[state.lang] ?? "id-ID", {
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      });
      const toDate = (value) => new Date(`${value}-01T00:00:00Z`);
      const start = formatter.format(toDate(period.start));
      if (!period.end || period.end === period.start) return start;
      return `${start} — ${formatter.format(toDate(period.end))}`;
    } catch (error) {
      return period.end && period.end !== period.start
        ? `${period.start} — ${period.end}`
        : period.start;
    }
  };

  const projectCountLabel = () =>
    `${content.projects.length} ${t("work.count")}`.trim();

  /* ------------------------------------------------------------------------
     Rendering
     ------------------------------------------------------------------------ */

  const applyTranslations = () => {
    $$("[data-i18n]").forEach((element) => {
      const value = getPath(content.ui[state.lang], element.dataset.i18n);
      if (typeof value === "string") element.textContent = value;
    });
  };

  const renderHero = () => {
    const portrait = $("[data-portrait]");
    if (portrait) {
      portrait.src = content.profile.portrait;
      portrait.alt = t("hero.portraitAlt");
    }

    const headerContact = $("[data-header-contact]");
    if (headerContact) headerContact.setAttribute("aria-label", t("nav.contact"));
  };

  const renderLanguageMenus = () => {
    const current = languageMeta(state.lang);
    const activeLabel = current.label;

    const trigger = $("[data-language-trigger]");
    const triggerLabel = $("[data-language-trigger-label]");
    if (triggerLabel) {
      triggerLabel.textContent = `${t("chooseLanguage")}: ${activeLabel}`;
    }
    if (trigger) trigger.removeAttribute("aria-label");

    const code = $("[data-language-code]");
    if (code) code.textContent = current.short;

    const desktopMenu = $("[data-language-menu]");
    if (desktopMenu) {
      desktopMenu.setAttribute("aria-label", t("chooseLanguage"));
      desktopMenu.innerHTML = content.languages
        .map(
          (language) => `
            <button
              class="language-option"
              type="button"
              role="option"
              aria-selected="${language.code === state.lang}"
              data-language-option="${language.code}"
            >
              <span>${escapeHtml(language.label)}</span>
              <span class="language-option-code">${escapeHtml(language.short)}</span>
            </button>`
        )
        .join("");
    }

    const mobileLanguages = $("[data-mobile-languages]");
    if (mobileLanguages) {
      mobileLanguages.innerHTML = content.languages
        .map(
          (language) => `
            <button
              class="mobile-lang-button"
              type="button"
              aria-pressed="${language.code === state.lang}"
              data-language-option="${language.code}"
            >
              ${escapeHtml(language.label)}
            </button>`
        )
        .join("");
    }

    const mobileLabel = $("[data-mobile-language-label]");
    if (mobileLabel) mobileLabel.textContent = t("chooseLanguage");

    const mobileEmail = $("[data-mobile-email]");
    if (mobileEmail) mobileEmail.setAttribute("aria-label", t("contact.emailCta"));
  };

  const renderProjects = () => {
    const target = $("[data-projects]");
    if (!target) return;

    const projects = content.projects;
    const first = projects[0];
    const firstRepo = first?.links?.repo ?? "";

    const slides = projects
      .map((project, index) => {
        const gallery = Array.isArray(project.gallery)
          ? project.gallery.filter(Boolean)
          : [];
        const hasGallery = gallery.length > 0;
        const device = ["iphone", "ipad", "tv"].includes(project.device)
          ? project.device
          : "iphone";
        const screen = project.screen || project.media || gallery[0] || null;
        const tag = hasGallery ? "button" : "div";
        const attributes = hasGallery
          ? `type="button" data-doc-preview="project-${escapeHtml(
              project.id
            )}" aria-haspopup="dialog" aria-controls="document-modal" aria-label="${escapeHtml(
              `${t("work.viewGallery")}: ${project.name}`
            )}"`
          : "";
        const screenMarkup = screen
          ? `<img
              src="${escapeHtml(screen)}"
              alt="${escapeHtml(`${project.name} — ${tr(project.type)}`)}"
              loading="eager"
              decoding="async"
              draggable="false"
            />`
          : "";

        return `
          <${tag}
            class="carousel-item"
            data-carousel-item="${index}"
            ${attributes}
          >
            <span
              class="device-3d device-3d--${device}"
              ${hasGallery ? 'aria-hidden="true"' : ""}
            >
              <span class="device-screen">${screenMarkup}</span>
            </span>
          </${tag}>`;
      })
      .join("");

    target.innerHTML = `
      <div class="project-carousel" data-carousel>
        <div
          class="carousel-stage"
          data-carousel-stage
          role="group"
          aria-roledescription="carousel"
          aria-label="${escapeHtml(t("work.carouselLabel"))}"
        >
          <div class="carousel-track" data-carousel-track>
            ${slides}
          </div>
        </div>

        <div class="carousel-hud">
          <div class="carousel-caption">
            <span class="carousel-index" data-carousel-index>${pad(1)} / ${pad(
      projects.length
    )}</span>
            <h3 class="carousel-name" data-carousel-name>${escapeHtml(
              first?.name ?? ""
            )}</h3>
            <span class="carousel-type" data-carousel-type>${escapeHtml(
              first ? tr(first.type) : ""
            )}</span>
            <p class="carousel-summary" data-carousel-summary>${escapeHtml(
              first?.summary ? tr(first.summary) : ""
            )}</p>
          </div>

          <div class="carousel-actions">
            <div class="carousel-nav">
              <button
                class="carousel-arrow"
                type="button"
                data-carousel-prev
                aria-label="${escapeHtml(t("work.carouselPrev"))}"
              >
                <svg class="icon" aria-hidden="true"><use href="#icon-arrow-left"></use></svg>
              </button>
              <button
                class="carousel-arrow"
                type="button"
                data-carousel-next
                aria-label="${escapeHtml(t("work.carouselNext"))}"
              >
                <svg class="icon" aria-hidden="true"><use href="#icon-arrow-right"></use></svg>
              </button>
            </div>

            <a
              class="carousel-repo"
              data-carousel-repo
              href="${escapeHtml(firstRepo)}"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="${escapeHtml(
                `${t("work.github")}: ${first?.name ?? ""}`
              )}"
            >
              <span class="carousel-control-copy">
                <span class="carousel-control-label">GitHub</span>
                <span class="carousel-control-state" data-carousel-repo-state hidden>
                  ${escapeHtml(t("work.unavailable"))}
                </span>
              </span>
              <svg class="icon" aria-hidden="true"><use href="#icon-arrow-up-right"></use></svg>
            </a>

            <button
              class="carousel-open"
              type="button"
              data-carousel-open
              data-doc-preview="project-${escapeHtml(first?.id ?? "")}"
              aria-haspopup="dialog"
              aria-controls="document-modal"
              aria-label="${escapeHtml(
                `${t("work.viewGallery")}: ${first?.name ?? ""}`
              )}"
            >
              <span class="carousel-control-copy">
                <span class="carousel-control-label" data-carousel-open-label>
                  ${escapeHtml(t("work.viewGallery"))}
                </span>
                <span class="carousel-control-state" data-carousel-open-state hidden>
                  ${escapeHtml(t("work.unavailable"))}
                </span>
              </span>
              <svg class="icon" aria-hidden="true"><use href="#icon-eye"></use></svg>
            </button>
          </div>
        </div>

        <p class="carousel-hint">${escapeHtml(t("work.carouselHint"))}</p>
      </div>`;

    const count = $("[data-work-count]");
    if (count) count.textContent = projectCountLabel();

    setupProjectCarousel();
  };

  const renderAbout = () => {
    const stats = $("[data-about-stats]");
    if (!stats) return;

    const items = [
      {
        label: t("about.stats.gpa"),
        value: content.education[0]?.score ?? "—",
      },
      {
        label: t("about.stats.projects"),
        value: pad(content.projects.length),
      },
      {
        label: t("about.stats.experience"),
        value: pad(content.experiences.length),
      },
      {
        label: t("about.stats.location"),
        value: tr(content.profile.location),
        location: true,
      },
    ];

    stats.innerHTML = items
      .map(
        (item) => `
          <div class="about-stat">
            <dt>${escapeHtml(item.label)}</dt>
            <dd class="${item.location ? "is-location" : ""}">${escapeHtml(item.value)}</dd>
          </div>`
      )
      .join("");
  };

  const renderExperiencePhotos = () => {
    const gallery = $("[data-experience-photos]");
    const groupsRoot = $("[data-experience-photo-groups]");

    if (!gallery || !groupsRoot) return;

    const photos = Array.isArray(content.experiencePhotos)
      ? content.experiencePhotos.filter((photo) => photo?.src)
      : [];
    const groups = [
      {
        key: "rri",
        label: t("experience.groupRri"),
        photos: photos.filter((photo) => photo.group === "rri"),
      },
      {
        key: "antara",
        label: t("experience.groupAntara"),
        photos: photos.filter((photo) => photo.group === "antara"),
      },
    ];

    gallery.hidden = photos.length === 0;
    if (!photos.length) {
      groupsRoot.innerHTML = "";
      return;
    }

    groupsRoot.innerHTML = groups
      .filter((group) => group.photos.length > 0)
      .map((group) => {
        const groupId = `experience-photos-${group.key}`;
        const figures = group.photos
          .map((photo, index) => {
            const caption = photo.caption ? tr(photo.caption) : "";
            const alt = caption || `${group.label} ${index + 1}`;
            return `
              <figure class="experience-photo">
                <img
                  src="${escapeHtml(photo.src)}"
                  alt="${escapeHtml(alt)}"
                  ${photo.width ? `width="${photo.width}"` : ""}
                  ${photo.height ? `height="${photo.height}"` : ""}
                  loading="lazy"
                  decoding="async"
                />
                ${caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : ""}
              </figure>`;
          })
          .join("");

        return `
          <section class="experience-photo-group" aria-labelledby="${groupId}">
            <header class="experience-photo-group-head">
              <h4 id="${groupId}">${escapeHtml(group.label)}</h4>
              <span>${String(group.photos.length).padStart(2, "0")} ${escapeHtml(
                t("experience.photoCount")
              )}</span>
            </header>
            <div class="experience-photo-grid">${figures}</div>
          </section>`;
      })
      .join("");
  };

  const renderExperience = () => {
    const target = $("[data-experience]");
    if (!target) return;

    target.innerHTML = content.experiences
      .map((experience) => {
        const highlights = experience.highlights
          .map(
            (highlight, index) => `
              <li>
                <span class="highlight-index">${pad(index + 1)}</span>
                <span>${escapeHtml(tr(highlight))}</span>
              </li>`
          )
          .join("");

        const stack = (experience.stack ?? [])
          .map((item) => `<span class="tech-chip">${escapeHtml(item)}</span>`)
          .join("");

        return `
          <article class="experience-item">
            <div class="experience-meta">
              <span class="experience-program">${escapeHtml(tr(experience.program))}</span>
              <h3 class="experience-company">${escapeHtml(experience.company)}</h3>
              <span class="experience-location">${escapeHtml(
                tr(content.profile.location)
              )}</span>
              <span class="experience-period">${escapeHtml(
                formatPeriod(experience.period)
              )}</span>
            </div>
            <div class="experience-body">
              <p class="experience-role">${escapeHtml(tr(experience.role))}</p>
              <ul class="experience-highlights">${highlights}</ul>
              <div class="experience-stack">${stack}</div>
            </div>
          </article>`;
      })
      .join("");
  };

  const renderEducation = () => {
    const target = $("[data-education]");
    if (!target) return;

    target.innerHTML = content.education
      .map(
        (education) => `
          <article class="education-item">
            <div class="education-top">
              <div>
                <h4 class="education-school">${escapeHtml(education.institution)}</h4>
                <p class="education-degree">${escapeHtml(tr(education.degree))}</p>
              </div>
              <p class="education-score">
                <strong>${escapeHtml(education.score)}</strong>
                <span>${escapeHtml(tr(education.scoreLabel))}</span>
              </p>
            </div>
            <div class="education-meta">
              <span>${escapeHtml(education.start)} — ${escapeHtml(education.end)}</span>
              <span>${escapeHtml(tr(content.profile.location))}</span>
            </div>
          </article>`
      )
      .join("");
  };

  const renderSkills = () => {
    const target = $("[data-skills]");
    if (!target) return;

    target.innerHTML = content.skills
      .map(
        (group) => `
          <article class="skill-card">
            <h4 class="skill-card-label">${escapeHtml(tr(group.label))}</h4>
            <ul class="skill-list">
              ${group.items
                .map((item) => `<li>${escapeHtml(tr(item))}</li>`)
                .join("")}
            </ul>
          </article>`
      )
      .join("");
  };

  const documentPreviewButton = (docId, title) => `
    <button
      class="doc-view"
      type="button"
      data-doc-preview="${escapeHtml(docId)}"
      aria-haspopup="dialog"
      aria-controls="document-modal"
      aria-label="${escapeHtml(`${t("credentials.viewCertificate")}: ${title}`)}"
    >
      <svg class="icon" aria-hidden="true"><use href="#icon-eye"></use></svg>
      <span>${escapeHtml(t("credentials.view"))}</span>
    </button>`;

  const renderCredentials = () => {
    const certifications = $("[data-certifications]");
    if (certifications) {
      certifications.innerHTML = content.certifications
        .map((certificate) => {
          const date = certificate.period
            ? formatPeriod(certificate.period)
            : t("credentials.datePending");
          const previewButton =
            certificate.preview?.length > 0
              ? documentPreviewButton(`cert-${certificate.id}`, certificate.name)
              : "";

          return `
            <article class="certification-item">
              <div>
                <p class="certification-name">${escapeHtml(certificate.name)}</p>
                <p class="certification-issuer">${escapeHtml(certificate.issuer)}</p>
              </div>
              <div class="certification-side">
                <span class="certification-date">${escapeHtml(date)}</span>
                ${previewButton}
              </div>
            </article>`;
        })
        .join("");
    }

    const certCount = $("[data-cert-count]");
    if (certCount) certCount.textContent = pad(content.certifications.length);

    const dateNote = $("[data-cert-date-note]");
    if (dateNote) {
      dateNote.hidden = content.certifications.every((certificate) => certificate.period);
    }

    const training = $("[data-training]");
    if (training) {
      training.innerHTML = content.training
        .map((item) => {
          const title = tr(item.name);
          const previewButton =
            item.preview?.length > 0
              ? documentPreviewButton(`training-${item.id}`, title)
              : "";

          return `
            <article class="training-item">
              <p class="training-name">${escapeHtml(title)}</p>
              <div class="training-bottom">
                <p class="training-meta">
                  <span>${escapeHtml(item.issuer)}</span>
                  <span>${escapeHtml(formatPeriod(item.period))}</span>
                </p>
                ${previewButton}
              </div>
            </article>`;
        })
        .join("");
    }

    const trainingCount = $("[data-training-count]");
    if (trainingCount) trainingCount.textContent = pad(content.training.length);
  };

  const renderContact = () => {
    const whatsappHref = `https://wa.me/${content.profile.whatsapp}?text=${encodeURIComponent(
      t("contact.whatsappMessage")
    )}`;

    $$("[data-wa-link], [data-mobile-wa]").forEach((link) => {
      link.href = whatsappHref;
    });

    $$("[data-wa-display]").forEach((element) => {
      element.textContent = content.profile.whatsappDisplay;
    });

    $$("[data-email-link], [data-mobile-email]").forEach((link) => {
      link.href = `mailto:${content.profile.email}`;
    });

    $$("[data-email-display]").forEach((element) => {
      element.textContent = content.profile.email;
    });

    $$("[data-github-link]").forEach((link) => {
      link.href = content.profile.github;
    });

    $$("[data-contact-location]").forEach((element) => {
      element.textContent = tr(content.profile.location);
    });

    const mobileEmail = $("[data-mobile-email]");
    if (mobileEmail) mobileEmail.setAttribute("aria-label", t("contact.emailCta"));

    const year = $("[data-year]");
    if (year) year.textContent = String(new Date().getFullYear());
  };

  const annotateExternalLinks = () => {
    let note = $("#external-link-note");
    if (!note) {
      note = document.createElement("span");
      note.id = "external-link-note";
      note.className = "sr-only";
      document.body.appendChild(note);
    }
    note.textContent = t("externalLink");

    $$('a[target="_blank"]').forEach((link) => {
      link.setAttribute("aria-describedby", "external-link-note");
    });
  };

  const renderChrome = () => {
    document.documentElement.lang = languageMeta(state.lang).htmlLang;
    document.title = t("metaTitle");

    const description = $('meta[name="description"]');
    if (description) description.setAttribute("content", t("metaDescription"));

    const ogTitle = $('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute("content", t("metaTitle"));

    const ogDescription = $('meta[property="og:description"]');
    if (ogDescription) ogDescription.setAttribute("content", t("metaDescription"));

    const navLabel = $("[data-nav-label]");
    if (navLabel) navLabel.setAttribute("aria-label", t("menuLabel"));

    const mobileNav = $("[data-mobile-nav-label]");
    if (mobileNav) mobileNav.setAttribute("aria-label", t("menuLabelMobile"));

    const menuEyebrow = $("[data-mobile-menu-eyebrow]");
    if (menuEyebrow) menuEyebrow.textContent = t("menuLabel");

    const menuToggle = $("[data-menu-toggle]");
    if (menuToggle) {
      menuToggle.setAttribute("aria-label", state.menuOpen ? t("menuClose") : t("menuOpen"));
      const toggleLabel = $("[data-menu-toggle-label]");
      if (toggleLabel) toggleLabel.textContent = state.menuOpen ? t("menuClose") : t("menuOpen");
    }

    const mobileMenu = $("[data-mobile-menu]");
    if (mobileMenu) {
      mobileMenu.setAttribute("aria-label", t("menuLabel"));
      mobileMenu.setAttribute("role", "dialog");
      mobileMenu.setAttribute("aria-modal", "true");
    }
  };

  const renderTicker = () => {
    const ticker = $("[data-ticker]");
    if (!ticker) return;

    const items = content.ui[state.lang].ticker ?? [];
    const group = `<div class="ticker-group">${items
      .map((item) => `<span class="ticker-item">${escapeHtml(item)}</span>`)
      .join("")}</div>`;
    ticker.innerHTML = `${group}${group.replace("ticker-group", "ticker-group")}`;
    ticker.lastElementChild?.setAttribute("aria-hidden", "true");
  };

  const renderAll = () => {
    applyTranslations();
    renderChrome();
    renderLanguageMenus();
    renderHero();
    renderTicker();
    renderProjects();
    renderAbout();
    renderExperience();
    renderExperiencePhotos();
    renderEducation();
    renderSkills();
    renderCredentials();
    renderContact();
    annotateExternalLinks();
    setupSectionTextAnimations();
    syncMusicUI();
    requestAnimationFrame(updateScrollEffects);
  };

  /* ------------------------------------------------------------------------
     Language
     ------------------------------------------------------------------------ */

  const getStoredLanguage = () => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      return content.languages.some((language) => language.code === stored)
        ? stored
        : DEFAULT_LANGUAGE;
    } catch (error) {
      return DEFAULT_LANGUAGE;
    }
  };

  const persistLanguage = (code) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, code);
    } catch (error) {
      /* Local storage can be unavailable in strict privacy contexts. */
    }
  };

  const closeLanguageMenu = (focusTrigger = false) => {
    const menu = $("[data-language-menu]");
    const trigger = $("[data-language-trigger]");
    if (!menu || !trigger) return;
    state.languageOpen = false;
    menu.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    if (focusTrigger) trigger.focus();
  };

  const openLanguageMenu = () => {
    const menu = $("[data-language-menu]");
    const trigger = $("[data-language-trigger]");
    if (!menu || !trigger) return;
    state.languageOpen = true;
    menu.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    const selected =
      $('[data-language-option][aria-selected="true"]', menu) ??
      $("[data-language-option]", menu);
    selected?.focus();
  };

  const setLanguage = (code) => {
    if (!content.languages.some((language) => language.code === code)) return;
    if (state.lang === code) return;

    state.lang = code;
    persistLanguage(code);
    renderAll();

    if (state.menuOpen) {
      const firstNav = $(".mobile-nav a", $("[data-mobile-menu]"));
      firstNav?.focus();
    } else {
      closeLanguageMenu(false);
    }
  };

  /* ------------------------------------------------------------------------
     Mobile menu
     ------------------------------------------------------------------------ */

  const openMenu = () => {
    const menu = $("[data-mobile-menu]");
    const toggle = $("[data-menu-toggle]");
    const main = $("#main");
    const footer = $(".site-footer");
    if (!menu || !toggle) return;

    window.clearTimeout(state.pendingMenuHide);
    state.menuOpen = true;
    state.lastFocused = document.activeElement;
    menu.hidden = false;
    document.body.classList.add("menu-open");
    toggle.setAttribute("aria-expanded", "true");
    toggle.setAttribute("aria-label", t("menuClose"));

    const toggleLabel = $("[data-menu-toggle-label]");
    if (toggleLabel) toggleLabel.textContent = t("menuClose");

    if (main) main.inert = true;
    if (footer) footer.inert = true;

    requestAnimationFrame(() => {
      menu.classList.add("is-open");
    });
    window.setTimeout(() => {
      if (!state.menuOpen) return;
      const firstLink = $(".mobile-nav a", menu);
      firstLink?.focus();
    }, reducedMotion() ? 0 : 80);
  };

  const closeMenu = ({ restoreFocus = true } = {}) => {
    const menu = $("[data-mobile-menu]");
    const toggle = $("[data-menu-toggle]");
    const main = $("#main");
    const footer = $(".site-footer");
    if (!menu || !toggle || !state.menuOpen) return;

    state.menuOpen = false;
    menu.classList.remove("is-open");
    document.body.classList.remove("menu-open");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", t("menuOpen"));

    const toggleLabel = $("[data-menu-toggle-label]");
    if (toggleLabel) toggleLabel.textContent = t("menuOpen");

    if (main) main.inert = false;
    if (footer) footer.inert = false;

    window.clearTimeout(state.pendingMenuHide);
    state.pendingMenuHide = window.setTimeout(() => {
      if (!state.menuOpen) menu.hidden = true;
    }, reducedMotion() ? 0 : 420);

    if (restoreFocus) {
      (state.lastFocused instanceof HTMLElement ? state.lastFocused : toggle).focus();
    }
  };

  const trapMenuFocus = (event) => {
    if (!state.menuOpen || event.key !== "Tab") return;
    const menu = $("[data-mobile-menu]");
    const toggle = $("[data-menu-toggle]");
    if (!menu || !toggle) return;

    const focusable = [toggle, ...$$("a, button", menu)].filter(
      (element) => !element.hidden && element.offsetParent !== null
    );
    if (!focusable.length) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;

    if (event.shiftKey) {
      if (active === first || !focusable.includes(active)) {
        event.preventDefault();
        last.focus();
      }
    } else if (active === last || !focusable.includes(active)) {
      event.preventDefault();
      first.focus();
    }
  };

  /* ------------------------------------------------------------------------
     Scroll and motion
     ------------------------------------------------------------------------ */

  const setActiveNav = (id) => {
    if (state.activeSection === id) return;
    state.activeSection = id;
    $$(".nav-link").forEach((link) => {
      const isActive = link.dataset.nav === id;
      link.classList.toggle("is-active", isActive);
      if (isActive) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  };

  const syncActiveNav = () => {
    const marker = window.innerHeight * 0.4;
    const sections = ["work", "about", "experience", "credentials", "contact"];
    let active = null;

    for (const id of sections) {
      const section = document.getElementById(id);
      if (!section) continue;
      const rect = section.getBoundingClientRect();
      if (rect.top <= marker && rect.bottom > marker) {
        active = id;
        break;
      }
    }

    setActiveNav(active);
  };

  const stepPortal = () => {
    const portal = $("[data-portal]");
    if (!portal) {
      state.portalFrame = 0;
      return;
    }

    const difference = state.portalTarget - state.portalSmooth;
    state.portalSmooth += difference * 0.12;
    if (Math.abs(difference) < 0.0008) state.portalSmooth = state.portalTarget;

    portal.style.setProperty("--portal", state.portalSmooth.toFixed(4));

    if (Math.abs(state.portalTarget - state.portalSmooth) > 0.0008) {
      state.portalFrame = window.requestAnimationFrame(stepPortal);
    } else {
      state.portalFrame = 0;
    }
  };

  const updateScrollEffects = () => {
    const header = $("[data-header]");
    const hero = $(".hero");
    const portal = $("[data-portal]");
    const scrollY = window.scrollY;

    header?.classList.toggle("is-scrolled", scrollY > 24);
    syncActiveNav();

    if (portal) {
      const rect = portal.getBoundingClientRect();
      const travel = Math.max(1, portal.offsetHeight - window.innerHeight);
      const progress = Math.min(1, Math.max(0, -rect.top / travel));
      state.portalTarget = progress;

      if (reducedMotion()) {
        state.portalSmooth = progress;
        portal.style.setProperty("--portal", progress.toFixed(4));
      } else if (!state.portalFrame) {
        state.portalFrame = window.requestAnimationFrame(stepPortal);
      }
    }

    if (reducedMotion()) return;

    if (hero) {
      const heroHeight = Math.max(1, hero.offsetHeight);
      const heroProgress = Math.min(1, Math.max(0, scrollY / heroHeight));
      hero.style.setProperty("--hero-scroll", heroProgress.toFixed(4));
    }
  };

  const setupScrollEffects = () => {
    let ticking = false;

    const requestUpdate = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        updateScrollEffects();
        ticking = false;
      });
    };

    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate, { passive: true });
    updateScrollEffects();
  };

  const setupSectionTextAnimations = () => {
    const eyebrows = $$(
      ".section-head .eyebrow, .about-head .eyebrow, .contact-head .eyebrow"
    );

    eyebrows.forEach((eyebrow) => {
      const raw = eyebrow.textContent.replace(/\s+/g, " ").trim();
      const match = raw.match(/^(\d{1,2})\s*[—–-]\s*(.+)$/);
      if (!match) return;
      eyebrow.setAttribute("aria-label", raw);
      eyebrow.innerHTML = `<span class="eyebrow-number">${escapeHtml(
        match[1]
      )}</span><span class="eyebrow-sep" aria-hidden="true">—</span><span class="eyebrow-label">${escapeHtml(
        match[2]
      )}</span>`;
    });

    document.body.classList.toggle("text-anim-ready", !reducedMotion());
  };

  const setupPortalEntrance = () => {
    const portal = $("[data-portal]");
    if (!portal) return;

    const enter = () => portal.classList.add("is-entered");

    if (reducedMotion() || !("IntersectionObserver" in window)) {
      enter();
      return;
    }

    portal.classList.add("portal-motion-ready");

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          enter();
          observer.disconnect();
        }
      },
      { threshold: 0.6 }
    );

    observer.observe($(".portal-sticky", portal) || portal);
  };

  const setupReveal = () => {
    const reveals = $$(".reveal");
    reveals.forEach((element, index) => {
      element.style.setProperty("--reveal-delay", `${Math.min((index % 4) * 0.05, 0.15)}s`);
    });

    if (reducedMotion() || !("IntersectionObserver" in window)) {
      reveals.forEach((element) => element.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -6% 0px" }
    );

    reveals.forEach((element) => observer.observe(element));
  };

  const setupPointerLayer = () => {
    if (!FINE_POINTER.matches || reducedMotion()) return;

    const root = document.documentElement;
    const handlePointer = (event) => {
      if (event.pointerType === "touch") return;
      root.style.setProperty("--pointer-x", `${event.clientX}px`);
      root.style.setProperty("--pointer-y", `${event.clientY}px`);
      document.body.classList.add("has-pointer");
    };

    window.addEventListener("pointermove", handlePointer, { passive: true });
    document.addEventListener("pointerleave", () => {
      document.body.classList.remove("has-pointer");
    });

    window.addEventListener("blur", () => {
      document.body.classList.remove("has-pointer");
    });
  };

  const setupProjectCarousel = () => {
    if (typeof state.carouselCleanup === "function") {
      state.carouselCleanup();
      state.carouselCleanup = null;
    }

    const root = $("[data-carousel]");
    const stage = $("[data-carousel-stage]", root);
    const track = $("[data-carousel-track]", root);
    if (!root || !stage || !track) return;

    const items = $$("[data-carousel-item]", track);
    if (!items.length) return;

    const projects = content.projects;
    const total = projects.length;
    const nameNode = $("[data-carousel-name]", root);
    const typeNode = $("[data-carousel-type]", root);
    const summaryNode = $("[data-carousel-summary]", root);
    const indexNode = $("[data-carousel-index]", root);
    const openButton = $("[data-carousel-open]", root);
    const openLabel = $("[data-carousel-open-label]", openButton);
    const openState = $("[data-carousel-open-state]", openButton);
    const repoLink = $("[data-carousel-repo]", root);
    const repoState = $("[data-carousel-repo-state]", repoLink);
    const prevButton = $("[data-carousel-prev]", root);
    const nextButton = $("[data-carousel-next]", root);

    let progress = 0;
    let target = 0;
    let spacing = 280;
    let activeIndex = -1;
    let raf = 0;
    let lastTime = performance.now();
    let hovered = false;
    let focusWithin = false;
    let inView = true;
    let dragging = false;
    let pressing = false;
    let drag = null;
    let suppressClick = false;
    let suppressTimer = 0;
    let pauseUntil = 0;
    let observer = null;

    const measure = () => {
      const width = stage.clientWidth || root.clientWidth || window.innerWidth;
      const widest = items.reduce(
        (max, item) => Math.max(max, item.offsetWidth || 0),
        0
      );
      spacing = Math.max(250, width * 0.34, widest * 0.94 + 36);
    };

    const nearestTarget = (index) => {
      const current = Math.round(progress);
      const diff = ((index - current + total / 2 + total) % total) - total / 2;
      return current + diff;
    };

    const updateCaption = (index) => {
      if (index === activeIndex) return;
      activeIndex = index;
      const project = projects[index];
      if (!project) return;

      if (nameNode) {
        nameNode.textContent = project.name;
        nameNode.classList.remove("is-scanning");
        void nameNode.offsetWidth;
        nameNode.classList.add("is-scanning");
      }
      if (typeNode) typeNode.textContent = tr(project.type);
      if (summaryNode) {
        summaryNode.textContent = project.summary ? tr(project.summary) : "";
      }
      if (indexNode) {
        indexNode.textContent = `${pad(index + 1)} / ${pad(total)}`;
      }

      const gallery = Array.isArray(project.gallery)
        ? project.gallery.filter(Boolean)
        : [];
      if (openButton) {
        const hasGallery = gallery.length > 0;
        openButton.hidden = false;
        openButton.disabled = !hasGallery;
        openButton.classList.toggle("is-empty", !hasGallery);
        if (openLabel) openLabel.textContent = t("work.viewGallery");
        if (openState) openState.hidden = hasGallery;

        if (hasGallery) {
          openButton.dataset.docPreview = `project-${project.id}`;
          openButton.setAttribute(
            "aria-label",
            `${t("work.viewGallery")}: ${project.name}`
          );
        } else {
          openButton.removeAttribute("data-doc-preview");
          openButton.setAttribute(
            "aria-label",
            `${t("work.viewGallery")} — ${t("work.unavailable")}`
          );
        }
      }

      if (repoLink) {
        const repo = project.links?.repo ?? "";
        repoLink.hidden = false;
        repoLink.classList.toggle("is-empty", !repo);
        if (repoState) repoState.hidden = Boolean(repo);

        if (repo) {
          repoLink.href = repo;
          repoLink.removeAttribute("aria-disabled");
          repoLink.removeAttribute("tabindex");
          repoLink.setAttribute(
            "aria-label",
            `${t("work.github")}: ${project.name}`
          );
        } else {
          repoLink.removeAttribute("href");
          repoLink.setAttribute("aria-disabled", "true");
          repoLink.setAttribute("tabindex", "-1");
          repoLink.setAttribute(
            "aria-label",
            `${t("work.github")} — ${t("work.unavailable")}`
          );
        }
      }
    };

    const render = () => {
      const active = ((Math.round(progress) % total) + total) % total;
      updateCaption(active);

      items.forEach((item, index) => {
        const raw = index - progress;
        const offset =
          (((raw + total / 2) % total) + total) % total - total / 2;
        const distance = Math.abs(offset);
        const x = offset * spacing;
        const z = -distance * spacing * 0.56;
        const rotation = offset * 19;
        const scale = Math.max(0.62, 1 - distance * 0.115);
        const opacity = Math.max(0, 1 - Math.max(0, distance - 2.1) * 1.55);

        item.style.transform = `translate(-50%, -50%) translate3d(${x.toFixed(
          2
        )}px, 0, ${z.toFixed(2)}px) rotateY(${rotation.toFixed(
          2
        )}deg) rotateX(1.8deg) scale(${scale.toFixed(3)})`;
        item.style.opacity = opacity.toFixed(3);
        item.style.zIndex = String(100 - Math.round(distance * 10));
        item.style.pointerEvents = opacity <= 0.01 ? "none" : "";
        item.classList.toggle("is-active", index === active);

        if (item.tagName === "BUTTON") {
          if (index === active) item.setAttribute("aria-current", "true");
          else item.removeAttribute("aria-current");
        }
      });
    };

    const onResize = () => {
      measure();
      render();
    };

    const onMouseEnter = () => {
      if (!FINE_POINTER.matches) return;
      hovered = true;
    };

    const onMouseLeave = () => {
      hovered = false;
    };

    const onFocusIn = (event) => {
      focusWithin =
        event.target instanceof Element &&
        event.target.matches(":focus-visible");
      if (!(event.target instanceof Element)) return;
      const item = event.target.closest("[data-carousel-item]");
      if (!item) return;
      const index = Number(item.dataset.carouselItem);
      if (!Number.isFinite(index)) return;
      target = nearestTarget(index);
      pauseUntil = Math.max(pauseUntil, performance.now() + 1800);
    };

    const onFocusOut = (event) => {
      if (!root.contains(event.relatedTarget)) focusWithin = false;
    };

    const onPointerDown = (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      if (!event.isPrimary) return;
      drag = {
        id: event.pointerId,
        startX: event.clientX,
        startTarget: target,
        moved: false,
      };
      dragging = false;
      pressing = true;
      pauseUntil = Math.max(pauseUntil, performance.now() + 1200);
    };

    const onPointerMove = (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.startX;
      if (!drag.moved && Math.abs(dx) > 6) {
        drag.moved = true;
        dragging = true;
        stage.classList.add("is-dragging");
      }
      if (!drag.moved) return;
      target = drag.startTarget - dx / spacing;
      pauseUntil = Math.max(pauseUntil, performance.now() + 1200);
    };

    const endDrag = (event, cancelled = false) => {
      if (!drag || event.pointerId !== drag.id) return;
      const moved = drag.moved;
      drag = null;
      dragging = false;
      pressing = false;
      stage.classList.remove("is-dragging");

      if (moved && !cancelled) {
        target = Math.round(target);
        suppressClick = true;
        pauseUntil = Math.max(pauseUntil, performance.now() + 2600);
        window.clearTimeout(suppressTimer);
        suppressTimer = window.setTimeout(() => {
          suppressClick = false;
        }, 360);
      }
    };

    const onPointerUp = (event) => endDrag(event, false);
    const onPointerCancel = (event) => endDrag(event, true);

    const onWindowBlur = () => {
      drag = null;
      dragging = false;
      pressing = false;
      stage.classList.remove("is-dragging");
    };

    const onStageClickCapture = (event) => {
      if (!suppressClick) return;
      suppressClick = false;
      window.clearTimeout(suppressTimer);
      event.preventDefault();
      event.stopPropagation();
    };

    const onTrackClick = (event) => {
      if (!(event.target instanceof Element)) return;
      const item = event.target.closest("[data-carousel-item]");
      if (!item) return;
      const index = Number(item.dataset.carouselItem);
      if (!Number.isFinite(index)) return;
      target = nearestTarget(index);
      pauseUntil = Math.max(pauseUntil, performance.now() + 2200);
    };

    const step = (direction) => {
      target = Math.round(progress) + direction;
      pauseUntil = Math.max(pauseUntil, performance.now() + 2200);
    };

    const onPrev = () => step(-1);
    const onNext = () => step(1);

    const tick = (now) => {
      const delta = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const paused =
        reducedMotion() ||
        !inView ||
        hovered ||
        focusWithin ||
        pressing ||
        dragging ||
        document.hidden ||
        document.body.classList.contains("modal-open") ||
        now < pauseUntil;

      if (!paused) target += 0.09 * delta;

      if (reducedMotion()) progress = target;
      else progress += (target - progress) * Math.min(1, delta * 5.2);

      render();
      raf = window.requestAnimationFrame(tick);
    };

    measure();
    render();

    root.addEventListener("mouseenter", onMouseEnter);
    root.addEventListener("mouseleave", onMouseLeave);
    root.addEventListener("focusin", onFocusIn);
    root.addEventListener("focusout", onFocusOut);
    stage.addEventListener("pointerdown", onPointerDown);
    stage.addEventListener("click", onStageClickCapture, true);
    track.addEventListener("click", onTrackClick);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerCancel);
    window.addEventListener("blur", onWindowBlur);
    window.addEventListener("resize", onResize);
    prevButton?.addEventListener("click", onPrev);
    nextButton?.addEventListener("click", onNext);

    if (typeof IntersectionObserver === "function") {
      observer = new IntersectionObserver(
        (entries) => {
          inView = entries.some((entry) => entry.isIntersecting);
        },
        { threshold: 0.12 }
      );
      observer.observe(root);
    }

    raf = window.requestAnimationFrame(tick);

    state.carouselCleanup = () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(suppressTimer);
      observer?.disconnect();
      root.removeEventListener("mouseenter", onMouseEnter);
      root.removeEventListener("mouseleave", onMouseLeave);
      root.removeEventListener("focusin", onFocusIn);
      root.removeEventListener("focusout", onFocusOut);
      stage.removeEventListener("pointerdown", onPointerDown);
      stage.removeEventListener("click", onStageClickCapture, true);
      track.removeEventListener("click", onTrackClick);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerCancel);
      window.removeEventListener("blur", onWindowBlur);
      window.removeEventListener("resize", onResize);
      prevButton?.removeEventListener("click", onPrev);
      nextButton?.removeEventListener("click", onNext);
      stage.classList.remove("is-dragging");
    };
  };

  const setupTilt = () => {
    const hero = $(".hero");
    const stage = $("[data-tilt]");
    const portraitCard = stage ? $(".portrait-card", stage) : null;
    const portraitFrame = portraitCard
      ? $(".portrait-frame", portraitCard)
      : null;
    if (!hero || !stage || reducedMotion() || !FINE_POINTER.matches) return;

    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let frame = 0;

    const renderTilt = () => {
      currentX += (targetX - currentX) * 0.075;
      currentY += (targetY - currentY) * 0.075;

      stage.style.setProperty("--tilt-x", `${(4 - currentY * 4.5).toFixed(2)}deg`);
      stage.style.setProperty("--tilt-y", `${(-10 + currentX * 9).toFixed(2)}deg`);
      stage.style.setProperty("--pointer-shift-x", `${(currentX * 9).toFixed(2)}px`);
      stage.style.setProperty("--pointer-shift-y", `${(currentY * 7).toFixed(2)}px`);

      if (
        Math.abs(targetX - currentX) > 0.001 ||
        Math.abs(targetY - currentY) > 0.001
      ) {
        frame = requestAnimationFrame(renderTilt);
      } else {
        frame = 0;
      }
    };

    const start = () => {
      if (!frame) frame = requestAnimationFrame(renderTilt);
    };

    const handlePointerMove = (event) => {
      const rect = hero.getBoundingClientRect();
      targetX = Math.min(1, Math.max(-1, ((event.clientX - rect.left) / rect.width) * 2 - 1));
      targetY = Math.min(1, Math.max(-1, ((event.clientY - rect.top) / rect.height) * 2 - 1));
      start();
    };

    const reset = () => {
      targetX = 0;
      targetY = 0;
      start();
    };

    hero.addEventListener("pointermove", handlePointerMove, { passive: true });
    hero.addEventListener("pointerleave", reset, { passive: true });

    const glow = (event) => {
      const target = portraitFrame || portraitCard;
      if (!target) return;
      const rect = target.getBoundingClientRect();
      const x = Math.min(100, Math.max(0, ((event.clientX - rect.left) / rect.width) * 100));
      const y = Math.min(100, Math.max(0, ((event.clientY - rect.top) / rect.height) * 100));
      stage.style.setProperty("--photo-glow-x", `${x.toFixed(2)}%`);
      stage.style.setProperty("--photo-glow-y", `${y.toFixed(2)}%`);
    };

    const enterGlow = (event) => {
      stage.classList.add("is-glowing");
      glow(event);
    };

    const leaveGlow = () => {
      stage.classList.remove("is-glowing");
    };

    portraitCard?.addEventListener("pointerenter", enterGlow, { passive: true });
    portraitCard?.addEventListener("pointermove", glow, { passive: true });
    portraitCard?.addEventListener("pointerleave", leaveGlow, { passive: true });
  };

  /* ------------------------------------------------------------------------
     Entry gate and background music
     ------------------------------------------------------------------------ */

  const MUSIC_VOLUME = 0.32;

  function syncMusicUI() {
    const audio = $("[data-background-music]");
    const toggle = $("[data-music-toggle]");
    if (!audio || !toggle) return;

    const playing = !audio.paused && !audio.ended;
    const label = !state.audioAvailable
      ? t("music.unavailable")
      : playing
        ? t("music.pause")
        : t("music.play");

    const labelNode = $("[data-music-label]", toggle);
    if (labelNode) labelNode.textContent = label;
    toggle.disabled = !state.audioAvailable;
    toggle.setAttribute("aria-pressed", String(playing));
    toggle.classList.toggle("is-playing", playing);

    const icon = $("[data-music-icon] use", toggle);
    if (icon) icon.setAttribute("href", playing ? "#icon-volume" : "#icon-volume-off");
  }

  const fadeInMusic = (audio) => {
    window.clearInterval(state.audioFadeTimer);
    if (reducedMotion()) {
      audio.volume = MUSIC_VOLUME;
      return;
    }
    let volume = 0;
    audio.volume = 0;
    state.audioFadeTimer = window.setInterval(() => {
      volume = Math.min(MUSIC_VOLUME, volume + 0.025);
      audio.volume = volume;
      if (volume >= MUSIC_VOLUME) window.clearInterval(state.audioFadeTimer);
    }, 60);
  };

  const playMusic = async () => {
    const audio = $("[data-background-music]");
    if (!audio || !state.audioAvailable) return false;

    try {
      audio.volume = 0;
      await audio.play();
      fadeInMusic(audio);
      syncMusicUI();
      return true;
    } catch (error) {
      syncMusicUI();
      return false;
    }
  };

  const pauseMusic = () => {
    const audio = $("[data-background-music]");
    if (!audio) return;
    window.clearInterval(state.audioFadeTimer);
    audio.pause();
    syncMusicUI();
  };

  const setupMusic = () => {
    const audio = $("[data-background-music]");
    const toggle = $("[data-music-toggle]");
    if (!audio || !toggle) return;

    audio.volume = MUSIC_VOLUME;
    toggle.addEventListener("click", () => {
      if (!state.audioAvailable) return;
      if (audio.paused) playMusic();
      else pauseMusic();
    });

    audio.addEventListener("play", syncMusicUI);
    audio.addEventListener("pause", syncMusicUI);
    audio.addEventListener("error", () => {
      state.audioAvailable = false;
      syncMusicUI();
    });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden && !audio.paused) pauseMusic();
    });

    syncMusicUI();
  };

  const setupEntryGate = () => {
    const loader = $("[data-entry-loader]");
    const main = $("#main");

    if (!loader) {
      document.body.classList.remove("is-loading");
      document.body.classList.add("is-ready");
      return;
    }

    const header = $("[data-header]");
    const footer = $(".site-footer");
    const background = [header, main, footer].filter(Boolean);
    const status = $("[data-entry-status]", loader);
    const percent = $("[data-entry-percent]", loader);
    const progress = $("[data-entry-progress]", loader);
    const startButton = $("[data-entry-start]", loader);

    background.forEach((element) => {
      element.inert = true;
    });

    const finish = () => {
      if (loader.hidden) return;
      loader.hidden = true;
      document.body.classList.remove("is-loading");
      background.forEach((element) => {
        element.inert = false;
      });
      updateScrollEffects();
      if (main) main.focus({ preventScroll: true });
    };

    const dismiss = () => {
      if (state.entryDismissed) return;
      state.entryDismissed = true;
      loader.classList.add("is-leaving");
      document.body.classList.add("is-ready");
      window.setTimeout(finish, reducedMotion() ? 30 : 850);
    };

    const startExperience = () => {
      if (state.entryDismissed) return;
      if (startButton) startButton.disabled = true;
      if (status) status.textContent = t("entry.opening");
      if (percent) percent.textContent = "100%";
      if (progress) progress.style.width = "100%";
      playMusic();
      dismiss();
    };

    startButton?.addEventListener("click", startExperience);
    if (startButton) startButton.focus({ preventScroll: true });
    else loader.focus();

    const markReady = () => {
      if (state.entryDismissed) return;
      if (status) status.textContent = t("entry.ready");
      if (percent) percent.textContent = "100%";
      if (progress) progress.style.width = "100%";
    };

    if (reducedMotion()) {
      if (percent) percent.textContent = "100%";
      if (progress) progress.style.width = "100%";
      markReady();
      return;
    }

    const start = performance.now();
    const duration = 1150;
    const tick = (now) => {
      if (state.entryDismissed) return;
      const ratio = Math.min(1, (now - start) / duration);
      if (percent) percent.textContent = `${String(Math.round(ratio * 100)).padStart(2, "0")}%`;
      if (progress) progress.style.width = `${ratio * 100}%`;
      if (ratio < 1) requestAnimationFrame(tick);
      else markReady();
    };
    requestAnimationFrame(tick);
  };

  /* ------------------------------------------------------------------------
     Events
     ------------------------------------------------------------------------ */

  const getDocument = (id) => {
    if (id === "cv") {
      return {
        kicker: t("credentials.cvTitle"),
        title: t("credentials.previewTitle"),
        meta: t("credentials.cvMeta"),
        note: t("credentials.previewNote"),
        pages: content.profile.cvPreviewPages,
      };
    }

    if (id.startsWith("project-")) {
      const projectId = id.slice("project-".length);
      const project = content.projects.find((item) => item.id === projectId);
      if (!project) return null;
      const gallery = Array.isArray(project.gallery)
        ? project.gallery.filter(Boolean)
        : [];
      if (gallery.length < 1) return null;
      return {
        kicker: tr(project.type),
        title: project.name,
        meta:
          project.stack?.length > 0
            ? project.stack.join(" · ")
            : t("work.techPending"),
        note: project.summary ? tr(project.summary) : t("work.summaryPending"),
        pages: gallery,
        kind: "gallery",
        device: project.device,
      };
    }

    if (id.startsWith("cert-")) {
      const certificateId = id.slice("cert-".length);
      const certificate = content.certifications.find(
        (item) => item.id === certificateId
      );
      if (!certificate?.preview?.length) return null;
      return {
        kicker: t("credentials.certifications"),
        title: certificate.name,
        meta: `${certificate.issuer} · ${
          certificate.period
            ? formatPeriod(certificate.period)
            : t("credentials.datePending")
        }`,
        note: t("credentials.certificateNote"),
        pages: certificate.preview,
      };
    }

    if (id.startsWith("training-")) {
      const trainingId = id.slice("training-".length);
      const training = content.training.find((item) => item.id === trainingId);
      if (!training?.preview?.length) return null;
      return {
        kicker: t("credentials.training"),
        title: tr(training.name),
        meta: `${training.issuer} · ${formatPeriod(training.period)}`,
        note: t("credentials.certificateNote"),
        pages: training.preview,
      };
    }

    return null;
  };

  const renderDocumentPages = (documentData) => {
    const total = documentData.pages.length;
    const isGallery = documentData.kind === "gallery";
    const deviceFrameMap = {
      iphone: "phone",
      ipad: "tablet-portrait",
      tv: "laptop",
      laptop: "laptop",
    };
    const fixedFrame = isGallery
      ? deviceFrameMap[documentData.device] || null
      : null;

    return documentData.pages
      .map((src, index) => {
        const alt = t("credentials.documentPageAlt")
          .replace("{page}", String(index + 1))
          .replace("{total}", String(total))
          .replace("{title}", documentData.title);
        const image = `<img
          src="${escapeHtml(src)}"
          alt="${escapeHtml(alt)}"
          loading="eager"
          decoding="async"
          ${isGallery ? 'data-device-screen' : ""}
        />`;

        if (!isGallery) {
          return `
            <figure class="doc-page">
              ${image}
              <figcaption>${pad(index + 1)} / ${pad(total)}</figcaption>
            </figure>`;
        }

        const frameType = fixedFrame || "phone";
        const frameAttributes = fixedFrame ? 'data-fixed-frame="true"' : "";

        return `
          <figure class="doc-page doc-page--device" data-frame="${frameType}">
            <button
              class="device-preview"
              type="button"
              data-image-preview="${escapeHtml(src)}"
              aria-haspopup="dialog"
              aria-controls="image-lightbox"
              aria-label="${escapeHtml(
                `${t("work.imagePreview")}: ${documentData.title} — ${pad(index + 1)}`
              )}"
            >
              <span
                class="device-frame device-frame--${frameType}"
                data-device-frame
                ${frameAttributes}
              >
                ${image}
                <span class="device-zoom" aria-hidden="true">
                  <svg class="icon"><use href="#icon-eye"></use></svg>
                </span>
              </span>
            </button>
            <figcaption>${pad(index + 1)} / ${pad(total)}</figcaption>
          </figure>`;
      })
      .join("");
  };

  const applyDeviceFrames = (container) => {
    $$("[data-device-screen]", container).forEach((image) => {
      const frame = image.closest("[data-device-frame]");
      const page = image.closest(".doc-page");
      if (!frame || frame.hasAttribute("data-fixed-frame")) return;

      const classify = () => {
        if (!image.naturalWidth || !image.naturalHeight) return;
        const ratio = image.naturalWidth / image.naturalHeight;
        const isLarge = image.naturalWidth >= 1400;
        const type =
          ratio < 0.9
            ? isLarge
              ? "tablet-portrait"
              : "phone"
            : ratio < 1.25
              ? isLarge
                ? "tablet"
                : "phone-landscape"
              : ratio < 1.55
                ? "tablet"
                : "laptop";
        frame.className = `device-frame device-frame--${type}`;
        if (page) page.dataset.frame = type;
      };

      if (image.complete) classify();
      else image.addEventListener("load", classify, { once: true });
    });
  };

  const setupDocumentPreview = () => {
    const modal = $("[data-doc-modal]");
    if (!modal) return;

    const kicker = $("[data-doc-kicker]", modal);
    const title = $("[data-doc-title]", modal);
    const meta = $("[data-doc-meta]", modal);
    const note = $("[data-doc-note]", modal);
    const footer = $(".doc-modal-footer", modal);
    const pages = $("[data-doc-pages]", modal);
    const closeButton = $("[data-doc-close]", modal);
    let lastTrigger = null;

    const openDocument = (id, trigger) => {
      const documentData = getDocument(id);
      if (!documentData) return;

      lastTrigger = trigger;
      modal.classList.toggle("doc-modal--single", documentData.pages.length === 1);
      modal.classList.toggle("doc-modal--gallery", documentData.kind === "gallery");
      modal.classList.toggle("doc-modal--ipad", documentData.device === "ipad");
      if (kicker) kicker.textContent = documentData.kicker;
      if (title) title.textContent = documentData.title;
      if (meta) meta.textContent = documentData.meta;
      if (note) {
        note.textContent = documentData.note || "";
        note.hidden = !documentData.note;
      }
      if (footer) footer.hidden = !documentData.note;
      if (pages) {
        pages.innerHTML = renderDocumentPages(documentData);
        pages.scrollTop = 0;
        if (documentData.kind === "gallery") applyDeviceFrames(pages);
      }

      if (typeof modal.showModal === "function") {
        modal.showModal();
        document.body.classList.add("modal-open");
        closeButton?.focus();
      } else if (documentData.pages[0]) {
        window.open(documentData.pages[0], "_blank", "noopener,noreferrer");
      }
    };

    document.addEventListener("click", (event) => {
      const trigger = event.target.closest("[data-doc-preview]");
      if (!trigger) return;
      event.preventDefault();
      openDocument(trigger.dataset.docPreview, trigger);
    });

    closeButton?.addEventListener("click", () => {
      if (modal.open) modal.close();
    });

    modal.addEventListener("click", (event) => {
      if (event.target === modal && modal.open) modal.close();
    });

    modal.addEventListener("close", () => {
      document.body.classList.remove("modal-open");
      if (lastTrigger instanceof HTMLElement) lastTrigger.focus();
    });
  };

  const setupImageLightbox = () => {
    const modal = $("[data-image-lightbox]");
    if (!modal) return;

    const image = $("[data-lightbox-image]", modal);
    const title = $("[data-image-lightbox-title]", modal);
    const closeButton = $("[data-lightbox-close]", modal);
    let lastTrigger = null;

    const open = (event) => {
      if (!(event.target instanceof Element)) return;
      const trigger = event.target.closest("[data-image-preview]");
      if (!trigger) return;

      const src = trigger.getAttribute("data-image-preview");
      if (!src) return;

      lastTrigger = trigger;
      const sourceImage = $("img", trigger);
      if (image) {
        image.src = src;
        image.alt = sourceImage?.alt || "";
      }
      const docTitle = trigger
        .closest("[data-doc-modal]")
        ?.querySelector("[data-doc-title]")
        ?.textContent?.trim();
      if (title) {
        title.textContent = docTitle
          ? `${t("work.imagePreview")} — ${docTitle}`
          : t("work.imagePreview");
      }

      if (typeof modal.showModal === "function") {
        if (!modal.open) modal.showModal();
      } else {
        modal.setAttribute("open", "");
      }
      closeButton?.focus();
    };

    document.addEventListener("click", open);

    closeButton?.addEventListener("click", () => {
      if (typeof modal.close === "function") modal.close();
      else modal.removeAttribute("open");
    });

    modal.addEventListener("click", (event) => {
      if (event.target === modal && modal.open) {
        if (typeof modal.close === "function") modal.close();
        else modal.removeAttribute("open");
      }
    });

    modal.addEventListener("close", () => {
      if (image) {
        image.removeAttribute("src");
        image.alt = "";
      }
      if (lastTrigger instanceof HTMLElement) {
        lastTrigger.focus({ preventScroll: true });
      }
      lastTrigger = null;
    });
  };

  const setupEvents = () => {
    const languageTrigger = $("[data-language-trigger]");
    const languageMenu = $("[data-language-menu]");
    const languageSwitcher = $("[data-language-switcher]");
    const menuToggle = $("[data-menu-toggle]");
    const mobileMenu = $("[data-mobile-menu]");
    const mobileLanguages = $("[data-mobile-languages]");

    menuToggle?.addEventListener("click", () => {
      if (state.menuOpen) closeMenu();
      else openMenu();
    });

    mobileMenu?.addEventListener("click", (event) => {
      const languageButton = event.target.closest("[data-language-option]");
      if (languageButton) {
        setLanguage(languageButton.dataset.languageOption);
        return;
      }

      const link = event.target.closest('a[href^="#"]');
      if (link) closeMenu({ restoreFocus: false });
    });

    $$(".mobile-nav a", mobileMenu ?? document).forEach((link) => {
      link.addEventListener("click", () => closeMenu({ restoreFocus: false }));
    });

    languageTrigger?.addEventListener("click", (event) => {
      event.stopPropagation();
      if (state.languageOpen) closeLanguageMenu();
      else openLanguageMenu();
    });

    languageTrigger?.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        if (!state.languageOpen) openLanguageMenu();
      }
    });

    languageMenu?.addEventListener("click", (event) => {
      const option = event.target.closest("[data-language-option]");
      if (!option) return;
      const code = option.dataset.languageOption;
      closeLanguageMenu();
      setLanguage(code);
      languageTrigger?.focus();
    });

    languageMenu?.addEventListener("keydown", (event) => {
      const options = $$("[data-language-option]", languageMenu);
      const currentIndex = options.indexOf(document.activeElement);
      if (event.key === "Escape") {
        event.preventDefault();
        closeLanguageMenu(true);
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const direction = event.key === "ArrowDown" ? 1 : -1;
        const nextIndex = (currentIndex + direction + options.length) % options.length;
        options[nextIndex]?.focus();
      } else if (event.key === "Home" || event.key === "End") {
        event.preventDefault();
        options[event.key === "Home" ? 0 : options.length - 1]?.focus();
      } else if (event.key === "Tab") {
        closeLanguageMenu();
      }
    });

    mobileLanguages?.addEventListener("click", (event) => {
      const option = event.target.closest("[data-language-option]");
      if (!option) return;
      setLanguage(option.dataset.languageOption);
    });

    document.addEventListener("click", (event) => {
      if (!state.languageOpen || !languageSwitcher) return;
      if (!languageSwitcher.contains(event.target)) closeLanguageMenu();
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        if (state.languageOpen) closeLanguageMenu(true);
        if (state.menuOpen) closeMenu();
      }
      trapMenuFocus(event);
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth > 1020) {
        if (state.menuOpen) closeMenu({ restoreFocus: false });
        if (state.languageOpen) closeLanguageMenu();
      }
    });

    document.addEventListener("click", (event) => {
      const anchor = event.target.closest('a[href^="#"]');
      if (!anchor) return;
      const id = anchor.getAttribute("href");
      if (!id || id === "#") return;
      const target = document.querySelector(id);
      if (!target) return;
      if (state.menuOpen) closeMenu({ restoreFocus: false });
    });

    const mobileQuery = window.matchMedia("(max-width: 1020px)");
    const handleBreakpoint = (event) => {
      if (!event.matches && state.menuOpen) closeMenu({ restoreFocus: false });
    };
    if (typeof mobileQuery.addEventListener === "function") {
      mobileQuery.addEventListener("change", handleBreakpoint);
    }
  };

  /* ------------------------------------------------------------------------
     Init
     ------------------------------------------------------------------------ */

  const init = () => {
    state.lang = getStoredLanguage();
    renderAll();
    setupEvents();
    setupDocumentPreview();
    setupImageLightbox();
    setupScrollEffects();
    setupPortalEntrance();
    setupReveal();
    setupTilt();
    setupMusic();
    setupPointerLayer();
    setupEntryGate();

    REDUCED_MOTION.addEventListener?.("change", () => {
      setupSectionTextAnimations();
      setupReveal();
      updateScrollEffects();
    });

    updateScrollEffects();
  };

  try {
    init();
  } catch (error) {
    console.error("Portfolio initialisation failed:", error);
    document.body.classList.remove("is-loading");
    document.body.classList.add("is-ready");
    const loader = $("[data-entry-loader]");
    if (loader) loader.hidden = true;
    [$("[data-header]"), $("#main"), $(".site-footer")].forEach((element) => {
      if (element) element.inert = false;
    });
    $$(".reveal").forEach((element) => element.classList.add("is-visible"));
  }
})();
