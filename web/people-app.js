(() => {
  const STATUSES = [
    { id: "to-contact", label: "To contact" },
    { id: "contacted", label: "Contacted" },
    { id: "replied", label: "Replied" },
    { id: "paused", label: "Paused" },
  ];
  const CHANNELS = [
    { id: "", label: "Channel…" },
    { id: "email", label: "Email" },
    { id: "linkedin", label: "LinkedIn" },
    { id: "other", label: "Other" },
  ];
  const KINDS = [
    { id: "hiring", label: "Hiring" },
    { id: "network", label: "Network" },
  ];

  let collections = {};
  let people = [];
  let dirty = false;
  let saving = false;
  let saveTimer = null;
  let saveGeneration = 0;
  const SAVE_DEBOUNCE_MS = 500;
  const HUMAN_VOICE = [
    "=== VOICE (mandatory) ===",
    "Every sentence you write must sound like a person wrote it, and stay professional.",
    "An ATS should not be able to flag the text as generated.",
    "Use short sentences and the concrete facts already in the source: tools, dates, employers, outcomes.",
    "Do not open with excitement, passion, or a claim that you are thrilled.",
    "Do not glue clauses with an em dash.",
    'Do not use leverage, delve, robust, seamless, cutting-edge, holistic, foster, pivotal, landscape, tapestry, synergy, teamwork-driven, end-to-end ownership, or "not only ... but".',
    "No stacked adjectives and no padded lists of three.",
    "Copied facts stay exact: names, titles, URLs, dates, requisition numbers, and wording taken straight from the paste.",
    "This applies in English and in Portuguese.",
  ].join("\n");
  let companyFilter = "";
  let statusFilter = "";
  let kindFilter = "";
  let editingId = "";
  let outreachPersonId = "";
  let outreachParams = null;
  let outreachBodyEdited = false;
  let outreachSubjectEdited = false;
  let toastTimer = null;
  const CARD_SEL = "#people-results .company-tile";
  const FILTER_SEL = "#people-filters";
  const CRAFT_ICON_SVG =
    '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M2.25 3.75h11.5v8.5H2.25z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/>' +
    '<path d="M2.5 4.25 8 8.5l5.5-4.25" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>' +
    "</svg>";

  function cell(v) {
    return v == null ? "" : String(v);
  }

  function today() {
    return new Date().toISOString().slice(0, 10);
  }

  function slug(text) {
    const base = cell(text)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60);
    return base || "person";
  }

  function companies() {
    return Array.isArray(collections.companies) ? collections.companies : [];
  }

  function openings() {
    return Array.isArray(collections.jobOpenings)
      ? collections.jobOpenings
      : [];
  }

  function companyById(id) {
    const key = cell(id);
    return companies().find((c) => cell(c.id) === key) || null;
  }

  function companyLabel(row) {
    const linked = companyById(row.company_key);
    if (linked)
      return (
        cell(linked.name_en) || cell(linked.name_pt) || cell(row.company_name)
      );
    return cell(row.company_name) || "No company";
  }

  function splitIds(raw) {
    return cell(raw)
      .split(/[|;,\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  function setDirty(next) {
    if (next) {
      dirty = true;
      saveGeneration += 1;
      document.body.classList.add("is-dirty");
      scheduleSave();
      return;
    }
    dirty = false;
    document.body.classList.remove("is-dirty");
  }

  function setSaveStatus(message, kind) {
    const el = document.getElementById("save-status");
    if (!el) return;
    el.textContent = message || "";
    el.className = "save-status" + (kind ? " " + kind : "");
  }

  function scheduleSave() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveTimer = null;
      void saveAll();
    }, SAVE_DEBOUNCE_MS);
  }

  async function saveAll() {
    if (saving) return false;
    if (!dirty) return true;
    const gen = saveGeneration;
    saving = true;
    setSaveStatus("Saving…");
    try {
      collections.hiringPeople = people;
      const res = await fetch("/api/state", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ collections }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok || payload.ok === false) {
        throw new Error(payload.error || `HTTP ${res.status}`);
      }
      if (saveGeneration === gen) {
        dirty = false;
        document.body.classList.remove("is-dirty");
      }
      setSaveStatus("Saved.", "ok");
      return true;
    } catch (err) {
      setSaveStatus("Error: " + (err.message || String(err)), "err");
      return false;
    } finally {
      saving = false;
      if (dirty) scheduleSave();
    }
  }

  function personKind(row) {
    return cell(row && row.kind).toLowerCase() === "network"
      ? "network"
      : "hiring";
  }

  function blankPerson() {
    return {
      id: "",
      sort_order: String(people.length + 1),
      pinned: "",
      kind: kindFilter || "hiring",
      company_key: "",
      company_name: "",
      full_name: "",
      headline: "",
      linkedin_url: "",
      hiring_for: "",
      opening_ids: "",
      location: "",
      status: "to-contact",
      channel: "",
      source: "",
      career_path: "",
      contacted_on: "",
      notes: "",
      found_on: today(),
    };
  }

  function uniqueId(base) {
    let id = base;
    let n = 2;
    const taken = new Set(people.map((p) => cell(p.id)));
    while (taken.has(id)) {
      id = `${base}-${n}`;
      n += 1;
    }
    return id;
  }

  function visiblePeople() {
    return people.filter((row) => {
      if (
        companyFilter &&
        cell(row.company_key) !== companyFilter &&
        companyLabel(row) !== companyFilter
      ) {
        return false;
      }
      if (kindFilter && personKind(row) !== kindFilter) return false;
      if (statusFilter && cell(row.status) !== statusFilter) return false;
      return true;
    });
  }

  function renderFilters() {
    const host = document.getElementById("people-filters");
    if (!host) return;
    host.replaceChildren();

    const kindRow = document.createElement("div");
    kindRow.className = "company-filter-row";
    const kindLabelEl = document.createElement("span");
    kindLabelEl.className = "company-filter-label";
    kindLabelEl.textContent = "Category";
    kindRow.append(kindLabelEl);
    for (const kind of KINDS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className =
        "filter-chip" + (kindFilter === kind.id ? " is-active" : "");
      btn.textContent = kind.label;
      btn.addEventListener("click", () => {
        kindFilter = kindFilter === kind.id ? "" : kind.id;
        render();
      });
      kindRow.append(btn);
    }

    const companyRow = document.createElement("div");
    companyRow.className = "company-filter-row";
    const companyLabelEl = document.createElement("span");
    companyLabelEl.className = "company-filter-label";
    companyLabelEl.textContent = "Company";
    const company = document.createElement("select");
    company.className = "field-input";
    company.setAttribute("aria-label", "Company");
    const all = document.createElement("option");
    all.value = "";
    all.textContent = "All companies";
    company.append(all);
    const seen = new Set();
    for (const row of people) {
      const key = cell(row.company_key) || companyLabel(row);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      const opt = document.createElement("option");
      opt.value = key;
      opt.textContent = companyLabel(row);
      company.append(opt);
    }
    company.value = [...company.options].some((o) => o.value === companyFilter)
      ? companyFilter
      : "";
    company.addEventListener("change", () => {
      companyFilter = company.value;
      render();
    });
    companyRow.append(companyLabelEl, company);

    const statusRow = document.createElement("div");
    statusRow.className = "company-filter-row";
    const statusLabel = document.createElement("span");
    statusLabel.className = "company-filter-label";
    statusLabel.textContent = "Status";
    statusRow.append(statusLabel);
    for (const status of STATUSES) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className =
        "filter-chip" + (statusFilter === status.id ? " is-active" : "");
      btn.textContent = status.label;
      btn.addEventListener("click", () => {
        statusFilter = statusFilter === status.id ? "" : status.id;
        render();
      });
      statusRow.append(btn);
    }

    host.append(kindRow, companyRow, statusRow);
  }

  function toggleContactStatus(id, focusTarget = "card") {
    const row = people.find((p) => cell(p.id) === id);
    if (!row) return false;
    const current = cell(row.status) || "to-contact";
    if (current === "replied" || current === "paused") return false;
    row.status = current === "contacted" ? "to-contact" : "contacted";
    setDirty(true);
    render();
    const card = document.querySelector(
      `${CARD_SEL}[data-id="${CSS.escape(id)}"]`,
    );
    if (card) {
      const target =
        focusTarget === "button"
          ? card.querySelector(".person-status-toggle") || card
          : card;
      target.focus({ preventScroll: true });
    }
    return true;
  }

  function render() {
    renderFilters();
    const host = document.getElementById("people-results");
    const count = document.getElementById("people-count");
    const rows = visiblePeople();
    if (count) {
      const companiesInView = new Set(rows.map(companyLabel)).size;
      const hiringCount = rows.filter(
        (row) => personKind(row) === "hiring",
      ).length;
      const networkCount = rows.length - hiringCount;
      const peopleWord = rows.length === 1 ? "person" : "people";
      const companyWord = companiesInView === 1 ? "company" : "companies";
      count.textContent = rows.length
        ? `${rows.length} ${peopleWord} · ${hiringCount} hiring · ${networkCount} network · ${companiesInView} ${companyWord}`
        : "No people yet. Alt+R pastes a LinkedIn profile.";
    }
    if (!host) return;
    host.replaceChildren();
    if (!rows.length) return;
    for (const kind of KINDS) {
      const kindRows = rows.filter((row) => personKind(row) === kind.id);
      if (!kindRows.length) continue;
      const kindSection = document.createElement("section");
      kindSection.className = "people-kind";
      const kindHeading = document.createElement("h2");
      kindHeading.className = "people-kind-title";
      kindHeading.textContent = `${kind.label} · ${kindRows.length}`;
      kindSection.append(kindHeading);
      const groups = new Map();
      for (const row of kindRows) {
        const label = companyLabel(row);
        if (!groups.has(label)) groups.set(label, []);
        groups.get(label).push(row);
      }
      const groupsGrid = document.createElement("div");
      groupsGrid.className = "people-groups-grid";
      for (const [label, group] of [...groups.entries()].sort((a, b) =>
        a[0].localeCompare(b[0]),
      )) {
        const section = document.createElement("section");
        section.className = "people-group";
        const heading = document.createElement("h3");
        heading.className = "section-title";
        heading.textContent = `${label} · ${group.length}`;
        section.append(heading);
        const grid = document.createElement("div");
        grid.className = "company-bento";
        for (const row of group) {
          const card = document.createElement("article");
          card.className = "company-tile";
          card.setAttribute("tabindex", "0");
          card.dataset.id = row.id;
          const badge = document.createElement("span");
          badge.className = `person-kind is-${kind.id}`;
          badge.textContent = kind.label;
          const title = document.createElement("span");
          title.className = "company-tile-title";
          title.textContent = cell(row.full_name) || "Unnamed";
          const meta = document.createElement("span");
          meta.className = "company-tile-meta";
          const status = STATUSES.find((s) => s.id === cell(row.status));
          const linked = splitIds(row.opening_ids)
            .map((id) => openings().find((o) => cell(o.id) === id))
            .filter(Boolean)
            .map((o) => cell(o.role_title));
          meta.textContent = [
            cell(row.headline),
            cell(row.hiring_for) ? `Hiring: ${cell(row.hiring_for)}` : "",
            linked.length ? linked.join(" · ") : "",
          ]
            .filter(Boolean)
            .join(" · ");

          const controls = document.createElement("div");
          controls.className = "person-card-controls";
          const statusId = cell(row.status) || "to-contact";
          const statusBtn = document.createElement("button");
          statusBtn.type = "button";
          statusBtn.className = `person-status-toggle is-${statusId}`;
          statusBtn.textContent = status ? status.label : "To contact";
          const contactedNote = cell(row.contacted_on)
            ? `Last contacted: ${cell(row.contacted_on)} · `
            : "";
          statusBtn.title =
            statusId === "replied" || statusId === "paused"
              ? `${contactedNote}${statusBtn.textContent} (preserved; edit in modal)`
              : `${contactedNote}Toggle To contact / Contacted (Alt+T)`;
          statusBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            toggleContactStatus(row.id, "button");
          });

          const channelSelect = document.createElement("select");
          channelSelect.className = "person-channel-select";
          channelSelect.setAttribute("aria-label", "Contact channel");
          for (const ch of CHANNELS) {
            const opt = document.createElement("option");
            opt.value = ch.id;
            opt.textContent = ch.label;
            channelSelect.append(opt);
          }
          const currentChannel = cell(row.channel).toLowerCase();
          channelSelect.value = CHANNELS.some((c) => c.id === currentChannel)
            ? currentChannel
            : "";
          channelSelect.addEventListener("click", (e) => e.stopPropagation());
          channelSelect.addEventListener("change", (e) => {
            e.stopPropagation();
            row.channel = channelSelect.value;
            setDirty(true);
          });

          const craftBtn = document.createElement("button");
          craftBtn.type = "button";
          craftBtn.className = "person-craft-btn";
          craftBtn.innerHTML = `${CRAFT_ICON_SVG}<span>Craft Message</span>`;
          craftBtn.title = "Craft outreach message (Alt+M)";
          craftBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            openOutreach(row.id);
          });

          controls.append(statusBtn, channelSelect, craftBtn);
          card.append(badge, title, meta, controls);
          card.addEventListener("click", (e) => {
            if (e.target.closest(".person-card-controls")) return;
            openEditor(row.id);
          });
          card.addEventListener("keydown", (e) => {
            if (e.key === "Enter" && e.target === card) {
              e.preventDefault();
              openEditor(row.id);
            }
          });
          grid.append(card);
        }
        section.append(grid);
        groupsGrid.append(section);
      }
      kindSection.append(groupsGrid);
      host.append(kindSection);
    }
  }

  function fillCompanySelect(select, selected) {
    select.replaceChildren();
    const blank = document.createElement("option");
    blank.value = "";
    blank.textContent = "No linked company";
    select.append(blank);
    for (const company of [...companies()].sort((a, b) =>
      cell(a.name_en).localeCompare(cell(b.name_en)),
    )) {
      const opt = document.createElement("option");
      opt.value = cell(company.id);
      opt.textContent = cell(company.name_en) || cell(company.id);
      select.append(opt);
    }
    if ([...select.options].some((o) => o.value === selected))
      select.value = selected;
  }

  function fillOpeningSelect(select, companyKey, selectedIds) {
    select.replaceChildren();
    const pool = openings().filter(
      (o) => !companyKey || cell(o.company_key) === companyKey,
    );
    const source = pool.length ? pool : openings();
    for (const opening of source) {
      const opt = document.createElement("option");
      opt.value = cell(opening.id);
      opt.textContent = `${cell(opening.role_title)} · ${cell(opening.location)}`;
      opt.selected = selectedIds.includes(opt.value);
      select.append(opt);
    }
  }

  function fillStatusSelect(select, selected) {
    select.replaceChildren();
    for (const status of STATUSES) {
      const opt = document.createElement("option");
      opt.value = status.id;
      opt.textContent = status.label;
      select.append(opt);
    }
    select.value = STATUSES.some((s) => s.id === selected)
      ? selected
      : "to-contact";
  }

  function readEditor(row) {
    row.full_name = cell(document.getElementById("people-edit-name")?.value);
    row.headline = cell(document.getElementById("people-edit-headline")?.value);
    row.company_key = cell(
      document.getElementById("people-edit-company")?.value,
    );
    row.company_name = cell(
      document.getElementById("people-edit-company-name")?.value,
    );
    const linked = companyById(row.company_key);
    if (linked && !row.company_name) row.company_name = cell(linked.name_en);
    row.linkedin_url = cell(
      document.getElementById("people-edit-linkedin")?.value,
    );
    row.kind = personKind({
      kind: document.getElementById("people-edit-kind")?.value,
    });
    row.hiring_for = cell(document.getElementById("people-edit-need")?.value);
    row.location = cell(document.getElementById("people-edit-location")?.value);
    row.status =
      cell(document.getElementById("people-edit-status")?.value) ||
      "to-contact";
    row.channel = cell(document.getElementById("people-edit-channel")?.value);
    row.source = cell(document.getElementById("people-edit-source")?.value);
    row.career_path = cell(
      document.getElementById("people-edit-career-path")?.value,
    );
    row.notes = cell(document.getElementById("people-edit-notes")?.value);
    const openingSelect = document.getElementById("people-edit-openings");
    row.opening_ids = openingSelect
      ? [...openingSelect.selectedOptions].map((o) => o.value).join("|")
      : row.opening_ids;
  }

  function openEditor(id) {
    const row = people.find((p) => cell(p.id) === id);
    if (!row) return;
    editingId = id;
    const kindSelect = document.getElementById("people-edit-kind");
    if (kindSelect) kindSelect.value = personKind(row);
    document.getElementById("people-edit-name").value = cell(row.full_name);
    document.getElementById("people-edit-headline").value = cell(row.headline);
    fillCompanySelect(
      document.getElementById("people-edit-company"),
      cell(row.company_key),
    );
    document.getElementById("people-edit-company-name").value = cell(
      row.company_name,
    );
    document.getElementById("people-edit-linkedin").value = cell(
      row.linkedin_url,
    );
    document.getElementById("people-edit-need").value = cell(row.hiring_for);
    document.getElementById("people-edit-location").value = cell(row.location);
    fillStatusSelect(
      document.getElementById("people-edit-status"),
      cell(row.status),
    );
    const channelEl = document.getElementById("people-edit-channel");
    if (channelEl) {
      const ch = cell(row.channel).toLowerCase();
      channelEl.value = CHANNELS.some((c) => c.id === ch) ? ch : "";
    }
    const sourceEl = document.getElementById("people-edit-source");
    if (sourceEl) {
      sourceEl.value = cell(row.source);
    }
    const careerPathEl = document.getElementById("people-edit-career-path");
    if (careerPathEl) {
      careerPathEl.value = cell(row.career_path);
    }
    document.getElementById("people-edit-notes").value = cell(row.notes);
    fillOpeningSelect(
      document.getElementById("people-edit-openings"),
      cell(row.company_key),
      splitIds(row.opening_ids),
    );
    const link = document.getElementById("people-edit-open-link");
    const url = cell(row.linkedin_url);
    link.href = url || "#";
    link.hidden = !url;
    document.getElementById("people-edit-modal")?.showModal();
  }

  function closeEditor() {
    const row = people.find((p) => cell(p.id) === editingId);
    if (row) {
      readEditor(row);
      setDirty(true);
      render();
    }
    editingId = "";
    const dialog = document.getElementById("people-edit-modal");
    if (dialog && dialog.open) dialog.close();
  }

  function addPerson() {
    const row = blankPerson();
    row.id = uniqueId("person");
    row.full_name = "New person";
    people.push(row);
    setDirty(true);
    render();
    openEditor(row.id);
  }

  function deleteEditing() {
    people = people.filter((p) => cell(p.id) !== editingId);
    editingId = "";
    document.getElementById("people-edit-modal")?.close();
    setDirty(true);
    render();
  }

  function showToast(message, isError = false) {
    const el = document.getElementById("people-toast");
    if (!el) return;
    el.textContent = message;
    el.classList.toggle("is-error", !!isError);
    el.classList.add("is-visible");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove("is-visible");
      toastTimer = null;
    }, 2600);
  }

  async function copyToClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_) {
        // Fall through to execCommand fallback
      }
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-9999px";
    ta.style.left = "-9999px";
    document.body.append(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (_) {
      ok = false;
    }
    ta.remove();
    return ok;
  }

  function profileOverrides() {
    if (Array.isArray(collections.profile) && collections.profile.length) {
      return collections.profile[0];
    }
    return null;
  }

  function outreachPersonPayload(row) {
    const comp = companyLabel(row);
    return {
      full_name: cell(row.full_name),
      company: comp === "No company" ? "" : comp,
      headline: cell(row.headline),
      source: cell(row.source),
      career_path: cell(row.career_path),
    };
  }

  function updateOutreachEditedUi() {
    const edited = outreachBodyEdited || outreachSubjectEdited;
    const badge = document.getElementById("outreach-edited-badge");
    const resetBtn = document.getElementById("outreach-reset-btn");
    if (badge) badge.hidden = !edited;
    if (resetBtn) resetBtn.hidden = !edited;
  }

  function updateOutreachCounter() {
    const counter = document.getElementById("outreach-char-counter");
    const bodyEl = document.getElementById("outreach-body-input");
    if (!counter || !bodyEl || !outreachParams) return;
    const len = bodyEl.value.length;
    const isInvite = outreachParams.channel === "linkedin_invite";
    if (isInvite) {
      counter.textContent = `${len} / 300`;
      counter.classList.add("is-limit-active");
      counter.classList.toggle("is-over", len > 300);
    } else {
      counter.textContent = `${len} chars`;
      counter.classList.remove("is-limit-active", "is-over");
    }
  }

  function renderOutreachPillGroup(containerId, items, paramKey, usePathIcons = false) {
    const host = document.getElementById(containerId);
    if (!host || !outreachParams) return;
    host.replaceChildren();
    for (const item of items) {
      const active = outreachParams[paramKey] === item.id;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "outreach-pill" + (active ? " is-active" : "");
      btn.setAttribute("aria-pressed", active ? "true" : "false");

      const check = document.createElement("span");
      check.className = "outreach-pill-check";
      check.setAttribute("aria-hidden", "true");
      check.textContent = "✓";
      btn.append(check);

      if (usePathIcons && window.CareerPathIcons) {
        const icon = window.CareerPathIcons.pathIconNode(item.id);
        if (icon) btn.append(icon);
      }

      const label = document.createElement("span");
      label.textContent = item.label;
      btn.append(label);

      btn.addEventListener("click", () => {
        if (outreachParams[paramKey] === item.id) return;
        outreachParams[paramKey] = item.id;
        outreachBodyEdited = false;
        outreachSubjectEdited = false;
        renderAllOutreachPills();
        regenerateOutreach(true);
      });
      host.append(btn);
    }
  }

  function renderAllOutreachPills() {
    const eng = window.OutreachEngine;
    if (!eng || !outreachParams) return;
    renderOutreachPillGroup("outreach-group-language", eng.LANGUAGES, "language");
    renderOutreachPillGroup("outreach-group-tone", eng.TONES, "tone");
    renderOutreachPillGroup("outreach-group-channel", eng.CHANNELS, "channel");
    renderOutreachPillGroup(
      "outreach-group-careerPath",
      eng.CAREER_PATH_LIST,
      "careerPath",
      true,
    );
    renderOutreachPillGroup("outreach-group-source", eng.SOURCE_LIST, "source");
    renderOutreachPillGroup("outreach-group-goal", eng.GOAL_LIST, "goal");
  }

  function regenerateOutreach(force = false) {
    const eng = window.OutreachEngine;
    const row = people.find((p) => cell(p.id) === outreachPersonId);
    if (!eng || !row || !outreachParams) return;

    const result = eng.buildOutreachMessage(
      outreachPersonPayload(row),
      outreachParams,
      profileOverrides(),
    );

    const subjectRow = document.getElementById("outreach-subject-row");
    const subjectInput = document.getElementById("outreach-subject-input");
    const bodyInput = document.getElementById("outreach-body-input");

    if (subjectRow) subjectRow.hidden = outreachParams.channel !== "email";
    if (subjectInput && (force || !outreachSubjectEdited)) {
      subjectInput.value = result.subject;
    }
    if (bodyInput && (force || !outreachBodyEdited)) {
      bodyInput.value = result.body;
    }
    updateOutreachEditedUi();
    updateOutreachCounter();
  }

  function openOutreach(id) {
    const eng = window.OutreachEngine;
    const row = people.find((p) => cell(p.id) === id);
    if (!eng || !row) return;
    outreachPersonId = id;
    const companyObj = companyById(row.company_key);
    const linkedOpenings = splitIds(row.opening_ids)
      .map((oid) => openings().find((o) => cell(o.id) === oid))
      .filter(Boolean);

    outreachParams = eng.inferDefaultsFromPerson(row, companyObj, linkedOpenings);
    outreachBodyEdited = false;
    outreachSubjectEdited = false;

    const metaEl = document.getElementById("outreach-person-meta");
    if (metaEl) {
      const comp = companyLabel(row);
      metaEl.textContent = [
        cell(row.full_name) || "Unnamed",
        cell(row.headline),
        comp !== "No company" ? comp : "",
      ]
        .filter(Boolean)
        .join(" · ");
    }

    const hookEl = document.getElementById("outreach-custom-hook");
    if (hookEl) hookEl.value = "";

    const factsBox = document.getElementById("outreach-include-facts");
    if (factsBox) factsBox.checked = outreachParams.includeProfileFacts !== false;

    const logBox = document.getElementById("outreach-log-contacted");
    if (logBox) {
      const st = cell(row.status) || "to-contact";
      logBox.checked = st === "to-contact";
    }

    renderAllOutreachPills();
    regenerateOutreach(true);
    document.getElementById("people-outreach-modal")?.showModal();
  }

  function closeOutreach() {
    outreachPersonId = "";
    const dialog = document.getElementById("people-outreach-modal");
    if (dialog && dialog.open) dialog.close();
  }

  async function copyOutreachSubject() {
    const subject = cell(document.getElementById("outreach-subject-input")?.value);
    if (!subject) return;
    const ok = await copyToClipboard(subject);
    showToast(
      ok ? "Subject copied to clipboard" : "Could not copy subject",
      !ok,
    );
  }

  async function copyOutreachMessage() {
    const body = cell(document.getElementById("outreach-body-input")?.value);
    if (!body) return;
    const ok = await copyToClipboard(body);
    if (!ok) {
      showToast("Could not copy to clipboard", true);
      return;
    }

    const row = people.find((p) => cell(p.id) === outreachPersonId);
    const logBox = document.getElementById("outreach-log-contacted");
    const shouldMarkContacted = !!logBox?.checked;
    let changed = false;

    if (row && outreachParams) {
      if (outreachParams.source && cell(row.source) !== outreachParams.source) {
        row.source = outreachParams.source;
        changed = true;
      }
      if (
        outreachParams.careerPath &&
        cell(row.career_path) !== outreachParams.careerPath
      ) {
        row.career_path = outreachParams.careerPath;
        changed = true;
      }
      const mappedChannel =
        outreachParams.channel === "email" ? "email" : "linkedin";
      if (!cell(row.channel) || shouldMarkContacted) {
        if (cell(row.channel) !== mappedChannel) {
          row.channel = mappedChannel;
          changed = true;
        }
      }
      if (shouldMarkContacted) {
        const currentStatus = cell(row.status) || "to-contact";
        if (currentStatus !== "replied" && currentStatus !== "paused") {
          row.status = "contacted";
        }
        row.contacted_on = today();
        changed = true;
      }
      if (changed) {
        setDirty(true);
        render();
      }
    }

    showToast(
      shouldMarkContacted
        ? "Copied to clipboard · Marked as Contacted (Today)"
        : "Copied to clipboard",
    );
  }

  function selectedKind(id) {
    return personKind({ kind: document.getElementById(id)?.value });
  }

  function buildPrompt(rawText) {
    const kind = selectedKind("people-prompt-kind");
    const lines = [];
    lines.push(
      "You extract one person from a pasted LinkedIn profile into a people list.",
    );
    lines.push(
      "Return ONLY a JSON object. No markdown fence and no prose. The user will import it and delete anything wrong.",
    );
    lines.push("");
    lines.push(HUMAN_VOICE);
    lines.push(
      "hiring_for and notes follow VOICE. full_name, headline, and linkedin_url are copied from the paste, not rewritten.",
    );
    lines.push(
      "Keys: kind, full_name, headline, company_name, company_key, linkedin_url, hiring_for, opening_ids, location, notes.",
    );
    lines.push(`kind is exactly "${kind}".`);
    if (kind === "network") {
      lines.push(
        "This person is in the user's network. They are not being imported as someone who is hiring.",
      );
      lines.push(
        "Leave hiring_for and opening_ids empty unless the paste explicitly says this person is hiring for a listed opening.",
      );
    } else {
      lines.push(
        "This person is hiring. hiring_for is the role or team they are hiring for, taken from the profile. Leave it empty when the paste does not say.",
      );
      lines.push(
        "opening_ids is a pipe-separated list of ids from OPENINGS that this person is clearly hiring for. Leave it empty when that link is not explicit.",
      );
    }
    lines.push(
      "Both categories can have a company. company_key must be an id from COMPANIES or an empty string. Never invent an id.",
    );
    lines.push(
      "Do not invent a LinkedIn URL. Copy one only if it is in the paste.",
    );
    lines.push("full_name is required.");
    lines.push("");
    lines.push("=== COMPANIES ===");
    for (const company of companies()) {
      lines.push(
        `- ${cell(company.id)} | ${cell(company.name_en) || cell(company.name_pt)}`,
      );
    }
    lines.push("");
    lines.push("=== OPENINGS ===");
    for (const opening of openings()) {
      lines.push(
        `- ${cell(opening.id)} | ${cell(opening.company_key)} | ${cell(opening.role_title)} | ${cell(opening.location)}`,
      );
    }
    lines.push("");
    lines.push("=== LINKEDIN PROFILE ===");
    const text = cell(rawText).trim();
    lines.push(text.length > 50000 ? text.slice(0, 50000) : text || "(empty)");
    return lines.join("\n");
  }

  function openPrompt() {
    const status = document.getElementById("people-prompt-status");
    if (status) {
      status.textContent = "";
      status.className = "save-status";
    }
    const kindSelect = document.getElementById("people-prompt-kind");
    if (kindSelect) kindSelect.value = kindFilter || "hiring";
    document.getElementById("people-prompt-modal")?.showModal();
    document.getElementById("people-prompt-raw")?.focus();
  }

  function openImport(note) {
    const status = document.getElementById("people-import-status");
    const raw = document.getElementById("people-import-raw");
    if (status) {
      status.textContent = note || "";
      status.className = note ? "save-status ok" : "save-status";
    }
    const kindSelect = document.getElementById("people-import-kind");
    if (kindSelect) kindSelect.value = selectedKind("people-prompt-kind");
    document.getElementById("people-import-modal")?.showModal();
    requestAnimationFrame(() => {
      raw?.focus();
      raw?.select();
    });
  }

  async function sendPrompt() {
    const raw = cell(document.getElementById("people-prompt-raw")?.value);
    const status = document.getElementById("people-prompt-status");
    const button = document.getElementById("people-prompt-send");
    if (!raw.trim()) {
      if (status) {
        status.textContent = "Paste a LinkedIn profile first.";
        status.className = "save-status err";
      }
      return;
    }
    if (button) button.disabled = true;
    const dialog = document.getElementById("people-prompt-modal");
    if (dialog) {
      dialog.classList.add("is-generating");
      dialog.setAttribute("aria-busy", "true");
    }
    if (status) {
      status.textContent = "Generating the prompt…";
      status.className = "save-status";
    }
    try {
      const res = await fetch("/api/prompt-send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: buildPrompt(raw) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.ok === false) {
        throw new Error(
          data.error || res.statusText || "Could not send the prompt",
        );
      }
      document.getElementById("people-prompt-modal")?.close();
      openImport("Prompt sent. Paste the companion’s JSON here.");
    } catch (err) {
      if (status) {
        status.textContent = err.message || String(err);
        status.className = "save-status err";
      }
    } finally {
      if (dialog) {
        dialog.classList.remove("is-generating");
        dialog.setAttribute("aria-busy", "false");
      }
      if (button) button.disabled = false;
    }
  }

  function parseImport(raw) {
    let text = cell(raw).trim();
    text = text
      .replace(/^```(?:json)?/i, "")
      .replace(/```$/, "")
      .trim();
    const data = JSON.parse(text);
    const list = Array.isArray(data)
      ? data
      : data && Array.isArray(data.people)
        ? data.people
        : [data];
    return list.filter((item) => item && typeof item === "object");
  }

  function importPeople() {
    const status = document.getElementById("people-import-status");
    const raw = cell(document.getElementById("people-import-raw")?.value);
    try {
      const list = parseImport(raw);
      if (!list.length) throw new Error("JSON has no person.");
      let count = 0;
      for (const item of list) {
        const fullName = cell(item.full_name).trim();
        if (!fullName) throw new Error("full_name is required.");
        const linkedin = cell(item.linkedin_url).trim();
        let row = linkedin
          ? people.find((p) => cell(p.linkedin_url).trim() === linkedin)
          : null;
        if (!row) {
          row = blankPerson();
          const companyKey = cell(item.company_key).trim();
          row.id = uniqueId(
            slug(`${fullName}-${companyKey || cell(item.company_name)}`),
          );
          people.push(row);
        }
        row.full_name = fullName;
        row.headline = cell(item.headline);
        row.company_name = cell(item.company_name);
        const companyKey = cell(item.company_key).trim();
        row.company_key = companyById(companyKey) ? companyKey : "";
        if (!row.company_name && row.company_key)
          row.company_name = companyLabel(row);
        row.linkedin_url = linkedin;
        row.kind = selectedKind("people-import-kind");
        row.hiring_for = cell(item.hiring_for);
        const ids = Array.isArray(item.opening_ids)
          ? item.opening_ids.map((id) => cell(id).trim()).filter(Boolean)
          : splitIds(item.opening_ids);
        const known = new Set(openings().map((o) => cell(o.id)));
        row.opening_ids = ids.filter((id) => known.has(id)).join("|");
        row.location = cell(item.location);
        row.notes = cell(item.notes);
        if (!row.found_on) row.found_on = today();
        if (!row.status) row.status = "to-contact";
        count += 1;
      }
      setDirty(true);
      render();
      document.getElementById("people-import-modal")?.close();
      setSaveStatus(`Imported ${count} person${count === 1 ? "" : "s"}.`, "ok");
    } catch (err) {
      if (status) {
        status.textContent = err.message || String(err);
        status.className = "save-status err";
      }
    }
  }

  function isTypingTarget(el) {
    if (!el) return false;
    const tag = el.tagName;
    return (
      tag === "INPUT" ||
      tag === "TEXTAREA" ||
      tag === "SELECT" ||
      el.isContentEditable
    );
  }

  function init() {
    document
      .getElementById("people-add-btn")
      ?.addEventListener("click", addPerson);
    document
      .getElementById("people-prompt-btn")
      ?.addEventListener("click", openPrompt);
    document
      .getElementById("people-prompt-close")
      ?.addEventListener("click", () => {
        document.getElementById("people-prompt-modal")?.close();
      });
    document
      .getElementById("people-prompt-send")
      ?.addEventListener("click", () => void sendPrompt());
    document
      .getElementById("people-import-close")
      ?.addEventListener("click", () => {
        document.getElementById("people-import-modal")?.close();
      });
    document
      .getElementById("people-import-run")
      ?.addEventListener("click", importPeople);
    const editDialog = document.getElementById("people-edit-modal");
    if (editDialog) {
      editDialog.addEventListener("close", () => {
        if (editingId) {
          const row = people.find((p) => cell(p.id) === editingId);
          if (row) {
            readEditor(row);
            setDirty(true);
            render();
          }
          editingId = "";
        }
      });
      editDialog.addEventListener("click", (e) => {
        if (e.target === editDialog) closeEditor();
      });
    }

    const editFields = [
      "people-edit-kind",
      "people-edit-name",
      "people-edit-headline",
      "people-edit-company-name",
      "people-edit-linkedin",
      "people-edit-need",
      "people-edit-location",
      "people-edit-status",
      "people-edit-channel",
      "people-edit-source",
      "people-edit-career-path",
      "people-edit-notes",
    ];
    for (const fid of editFields) {
      const el = document.getElementById(fid);
      if (!el) continue;
      const evt = el.tagName === "SELECT" ? "change" : "input";
      el.addEventListener(evt, () => {
        if (!editingId) return;
        const row = people.find((p) => cell(p.id) === editingId);
        if (row) {
          readEditor(row);
          setDirty(true);
        }
      });
    }

    const promptDialog = document.getElementById("people-prompt-modal");
    if (promptDialog) {
      promptDialog.addEventListener("click", (e) => {
        if (e.target === promptDialog) promptDialog.close();
      });
    }

    const importDialog = document.getElementById("people-import-modal");
    if (importDialog) {
      importDialog.addEventListener("click", (e) => {
        if (e.target === importDialog) importDialog.close();
      });
    }

    const outreachDialog = document.getElementById("people-outreach-modal");
    if (outreachDialog) {
      outreachDialog.addEventListener("click", (e) => {
        if (e.target === outreachDialog) closeOutreach();
      });
      outreachDialog.addEventListener("close", () => {
        outreachPersonId = "";
      });
    }
    document
      .getElementById("outreach-close")
      ?.addEventListener("click", closeOutreach);
    document
      .getElementById("outreach-custom-hook")
      ?.addEventListener("input", (e) => {
        if (!outreachParams) return;
        outreachParams.customHook = e.target.value;
        outreachBodyEdited = false;
        regenerateOutreach(true);
      });
    document
      .getElementById("outreach-include-facts")
      ?.addEventListener("change", (e) => {
        if (!outreachParams) return;
        outreachParams.includeProfileFacts = !!e.target.checked;
        outreachBodyEdited = false;
        regenerateOutreach(true);
      });
    document
      .getElementById("outreach-body-input")
      ?.addEventListener("input", () => {
        outreachBodyEdited = true;
        updateOutreachEditedUi();
        updateOutreachCounter();
      });
    document
      .getElementById("outreach-subject-input")
      ?.addEventListener("input", () => {
        outreachSubjectEdited = true;
        updateOutreachEditedUi();
      });
    document
      .getElementById("outreach-reset-btn")
      ?.addEventListener("click", () => {
        outreachBodyEdited = false;
        outreachSubjectEdited = false;
        regenerateOutreach(true);
      });
    document
      .getElementById("outreach-copy-subject")
      ?.addEventListener("click", () => void copyOutreachSubject());
    document
      .getElementById("outreach-copy-message")
      ?.addEventListener("click", () => void copyOutreachMessage());
    document
      .getElementById("people-edit-craft")
      ?.addEventListener("click", () => {
        const id = editingId;
        if (!id) return;
        closeEditor();
        openOutreach(id);
      });
    document
      .getElementById("people-edit-delete")
      ?.addEventListener("click", deleteEditing);
    document
      .getElementById("people-edit-company")
      ?.addEventListener("change", () => {
        const key = cell(document.getElementById("people-edit-company")?.value);
        const name = document.getElementById("people-edit-company-name");
        const linked = companyById(key);
        if (name && linked && !cell(name.value).trim())
          name.value = cell(linked.name_en);
        fillOpeningSelect(
          document.getElementById("people-edit-openings"),
          key,
          [
            ...(document.getElementById("people-edit-openings")
              ?.selectedOptions || []),
          ].map((o) => o.value),
        );
      });
    document.addEventListener(
      "keydown",
      (event) => {
        if (event.key !== "Escape") return;
        const editDlg = document.getElementById("people-edit-modal");
        const promptDlg = document.getElementById("people-prompt-modal");
        const importDlg = document.getElementById("people-import-modal");
        const outreachDlg = document.getElementById("people-outreach-modal");
        if (outreachDlg?.open) {
          event.preventDefault();
          event.stopPropagation();
          closeOutreach();
          return;
        }
        if (editDlg?.open) {
          event.preventDefault();
          event.stopPropagation();
          closeEditor();
          return;
        }
        if (promptDlg?.open) {
          event.preventDefault();
          event.stopPropagation();
          promptDlg.close();
          return;
        }
        if (importDlg?.open) {
          event.preventDefault();
          event.stopPropagation();
          importDlg.close();
          return;
        }
        if (companyFilter || statusFilter || kindFilter) {
          event.preventDefault();
          event.stopPropagation();
          companyFilter = "";
          statusFilter = "";
          kindFilter = "";
          render();
          return;
        }
      },
      true,
    );

    document.addEventListener("keydown", (event) => {
      const modalOpen = [
        "people-prompt-modal",
        "people-import-modal",
        "people-edit-modal",
        "people-outreach-modal",
      ].some((id) => document.getElementById(id)?.open);
      const typing = isTypingTarget(document.activeElement);

      if (
        (event.ctrlKey || event.metaKey || event.shiftKey) &&
        event.key === "Enter"
      ) {
        if (
          (event.ctrlKey || event.metaKey) &&
          document.getElementById("people-outreach-modal")?.open
        ) {
          event.preventDefault();
          void copyOutreachMessage();
        } else if (document.getElementById("people-edit-modal")?.open) {
          event.preventDefault();
          closeEditor();
        } else if (document.getElementById("people-prompt-modal")?.open) {
          event.preventDefault();
          void sendPrompt();
        } else if (document.getElementById("people-import-modal")?.open) {
          event.preventDefault();
          importPeople();
        }
        return;
      }

      if (event.key === "Home" && !typing && !modalOpen) {
        if (window.CardNav?.goHome()) {
          event.preventDefault();
          return;
        }
      }

      if (
        (event.key === "ArrowDown" ||
          event.key === "ArrowUp" ||
          event.key === "ArrowLeft" ||
          event.key === "ArrowRight") &&
        !typing &&
        !modalOpen
      ) {
        const delta =
          event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : -1;
        if (window.CardNav?.moveInContext(CARD_SEL, FILTER_SEL, delta)) {
          event.preventDefault();
          return;
        }
      }

      if (
        event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.shiftKey &&
        (event.code === "KeyF" || (event.key || "").toLowerCase() === "f") &&
        !modalOpen &&
        !typing
      ) {
        event.preventDefault();
        window.CardNav?.toggleCardsFilters(CARD_SEL, FILTER_SEL);
        return;
      }

      if (
        !typing &&
        !modalOpen &&
        window.CardNav?.isJumpKey(event) &&
        window.CardNav.jumpInContext(CARD_SEL, FILTER_SEL, event.key)
      ) {
        event.preventDefault();
        return;
      }

      if (
        !event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        event.shiftKey &&
        (event.code === "KeyN" || (event.key || "").toLowerCase() === "n") &&
        !modalOpen &&
        !typing
      ) {
        event.preventDefault();
        addPerson();
        return;
      }

      if (
        event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.shiftKey &&
        (event.code === "KeyN" || (event.key || "").toLowerCase() === "n") &&
        !modalOpen &&
        !typing
      ) {
        event.preventDefault();
        addPerson();
        return;
      }

      if (
        event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.shiftKey &&
        (event.code === "KeyT" || (event.key || "").toLowerCase() === "t") &&
        !modalOpen &&
        !typing
      ) {
        const card = document.activeElement?.closest(CARD_SEL);
        if (card?.dataset.id) {
          event.preventDefault();
          toggleContactStatus(card.dataset.id, "card");
          return;
        }
      }

      if (
        event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.shiftKey &&
        (event.code === "KeyM" || (event.key || "").toLowerCase() === "m") &&
        !modalOpen &&
        !typing
      ) {
        const card = document.activeElement?.closest(CARD_SEL);
        if (card?.dataset.id) {
          event.preventDefault();
          openOutreach(card.dataset.id);
          return;
        }
      }

      if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
        return;
      if (event.code !== "KeyR") return;
      if (modalOpen || isTypingTarget(document.activeElement)) return;
      event.preventDefault();
      openPrompt();
    });
    window.CardNav?.configureHome(CARD_SEL, FILTER_SEL);
    window.addEventListener("beforeunload", () => {
      if (!dirty) return;
      collections.hiringPeople = people;
      fetch("/api/state", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ collections }),
        keepalive: true,
      });
    });
  }

  async function load() {
    const res = await fetch("/api/state");
    if (!res.ok) throw new Error(`GET /api/state failed (${res.status})`);
    const payload = await res.json();
    collections = payload.collections || {};
    people = Array.isArray(collections.hiringPeople)
      ? collections.hiringPeople.map((row) => ({
          ...row,
          kind: personKind(row),
        }))
      : [];
    collections.hiringPeople = people;
    render();
  }

  init();
  load().catch((err) =>
    setSaveStatus("Load error: " + (err.message || String(err)), "err"),
  );
})();
