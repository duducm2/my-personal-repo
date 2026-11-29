(() => {
  const SIGNATURE = {
    en: {
      warm: "Best,\nEduardo",
      professional: "Best regards,\nEduardo Figueiredo",
    },
    pt: {
      warm: "Abraço,\nEduardo",
      professional: "Atenciosamente,\nEduardo Figueiredo",
    },
  };

  const LANGUAGES = [
    { id: "en", label: "English (EN)" },
    { id: "pt", label: "Português (PT-BR)" },
  ];

  const CHANNELS = [
    { id: "email", label: "Email" },
    { id: "linkedin_dm", label: "LinkedIn DM" },
    { id: "linkedin_invite", label: "LinkedIn Invite (≤300)", limit: 300 },
  ];

  const TONES = [
    { id: "warm", label: "Warm" },
    { id: "professional", label: "Professional" },
  ];

  const CAREER_PATHS = {
    "data-analyst": {
      id: "data-analyst",
      label: "Data Analyst",
      shortLabel: "Data Analyst",
      profileUrlKey: "site_data_analyst_url",
      portfolioUrl: "https://duducm2.github.io/my-personal-repo/data-analyst/",
      pitch: {
        en: {
          warm: "I work in Data Analytics, using SQL, Python, and Power BI to turn operational data into clear decisions.",
          professional:
            "My focus is Data Analytics, working with SQL, Python, and Power BI to support operational and product decisions.",
        },
        pt: {
          warm: "Atuo com Análise de Dados, usando SQL, Python e Power BI para transformar dados operacionais em decisões claras.",
          professional:
            "Meu foco atual é Análise de Dados, trabalhando com SQL, Python e Power BI para apoiar decisões de produto e operação.",
        },
      },
      shortPitch: {
        en: "I work in Data Analytics (SQL, Python, Power BI).",
        pt: "Atuo com Análise de Dados (SQL, Python, Power BI).",
      },
    },
    "ux-researcher": {
      id: "ux-researcher",
      label: "UX Researcher & Design Tech",
      shortLabel: "UX Research",
      profileUrlKey: "site_ux_researcher_url",
      portfolioUrl:
        "https://duducm2.github.io/my-personal-repo/ux-researcher/",
      pitch: {
        en: {
          warm: "I work across UX Research and Design Technology, combining user studies, usability evaluation, and working prototypes.",
          professional:
            "My focus is UX Research and Design Technology, combining user studies, usability metrics, and interactive prototyping.",
        },
        pt: {
          warm: "Atuo com UX Research e Design Technology, unindo pesquisa com usuários, avaliação de usabilidade e protótipos funcionais.",
          professional:
            "Meu foco atual é UX Research e Design Technology, combinando pesquisa com usuários, métricas de usabilidade e prototipagem.",
        },
      },
      shortPitch: {
        en: "I work in UX Research and Design Technology.",
        pt: "Atuo com UX Research e Design Technology.",
      },
    },
    "product-owner": {
      id: "product-owner",
      label: "Product Owner",
      shortLabel: "Product Owner",
      profileUrlKey: "site_product_owner_url",
      portfolioUrl:
        "https://duducm2.github.io/my-personal-repo/product-owner/",
      pitch: {
        en: {
          warm: "I work as a Product Owner, translating business goals and user evidence into clear backlogs and measurable releases.",
          professional:
            "My focus is Product Ownership, aligning discovery, backlog prioritization, and delivery metrics across engineering and business.",
        },
        pt: {
          warm: "Atuo como Product Owner, conectando objetivos de negócio e evidências de uso em backlogs claros e entregas mensuráveis.",
          professional:
            "Meu foco atual é Product Ownership, alinhando discovery, priorização de backlog e métricas de entrega entre produto e engenharia.",
        },
      },
      shortPitch: {
        en: "I work as a Product Owner focused on discovery and delivery.",
        pt: "Atuo como Product Owner com foco em discovery e entregas.",
      },
    },
    "digital-solution-architect": {
      id: "digital-solution-architect",
      label: "Digital Solution Architect",
      shortLabel: "Solution Architect",
      profileUrlKey: "site_digital_solution_architect_url",
      portfolioUrl:
        "https://duducm2.github.io/my-personal-repo/digital-solution-architect/",
      pitch: {
        en: {
          warm: "I work in Digital Solution Architecture, connecting data pipelines, software systems, and operational workflows.",
          professional:
            "My focus is Digital Solution Architecture, designing practical integrations across data pipelines, APIs, and business systems.",
        },
        pt: {
          warm: "Atuo com Arquitetura de Soluções Digitais, conectando pipelines de dados, sistemas e fluxos operacionais.",
          professional:
            "Meu foco atual é Arquitetura de Soluções Digitais, desenhando integrações práticas entre dados, APIs e sistemas corporativos.",
        },
      },
      shortPitch: {
        en: "I work in Digital Solution Architecture and systems integration.",
        pt: "Atuo com Arquitetura de Soluções Digitais e integrações.",
      },
    },
  };

  const CAREER_PATH_LIST = Object.values(CAREER_PATHS);

  const SOURCES = {
    alumni: {
      id: "alumni",
      label: "Unicamp Alumni Portal",
      subjectTag: { en: "Unicamp alumni", pt: "Ex-aluno Unicamp" },
      opening: {
        en: {
          warm: (c) =>
            c
              ? `I came across your profile on Unicamp's alumni portal and saw your work at ${c}.`
              : "I came across your profile on Unicamp's alumni portal and wanted to say hello.",
          professional: (c) =>
            c
              ? `I found your profile through the Unicamp alumni network and noticed your role at ${c}.`
              : "I found your profile through the Unicamp alumni network and wanted to connect.",
        },
        pt: {
          warm: (c) =>
            c
              ? `Encontrei seu perfil no portal de ex-alunos da Unicamp e vi seu trabalho na ${c}.`
              : "Encontrei seu perfil no portal de ex-alunos da Unicamp e quis mandar um oi.",
          professional: (c) =>
            c
              ? `Encontrei seu perfil na rede de ex-alunos da Unicamp e vi sua atuação na ${c}.`
              : "Encontrei seu perfil na rede de ex-alunos da Unicamp e gostaria de me conectar.",
        },
      },
      shortOpening: {
        en: (c) =>
          c
            ? `Fellow Unicamp alum here; saw your profile at ${c}.`
            : "Fellow Unicamp alum here; found you on the alumni portal.",
        pt: (c) =>
          c
            ? `Também sou ex-aluno da Unicamp e vi seu perfil na ${c}.`
            : "Também sou ex-aluno da Unicamp e encontrei seu perfil no portal.",
      },
    },
    linkedin_suggestions: {
      id: "linkedin_suggestions",
      label: "LinkedIn Suggestions",
      subjectTag: { en: "LinkedIn connection", pt: "Conexão pelo LinkedIn" },
      opening: {
        en: {
          warm: (c) =>
            c
              ? `Your profile came up in my LinkedIn suggestions and your work at ${c} caught my attention.`
              : "Your profile came up in my LinkedIn suggestions and your background caught my attention.",
          professional: (c) =>
            c
              ? `I came across your profile on LinkedIn while following work at ${c}.`
              : "I came across your profile on LinkedIn and noticed our shared area of work.",
        },
        pt: {
          warm: (c) =>
            c
              ? `Seu perfil apareceu nas minhas sugestões do LinkedIn e seu trabalho na ${c} chamou minha atenção.`
              : "Seu perfil apareceu nas minhas sugestões do LinkedIn e sua trajetória chamou minha atenção.",
          professional: (c) =>
            c
              ? `Encontrei seu perfil no LinkedIn acompanhando o trabalho da ${c}.`
              : "Encontrei seu perfil no LinkedIn e notei pontos em comum na nossa área.",
        },
      },
      shortOpening: {
        en: (c) =>
          c
            ? `Saw your profile on LinkedIn and your work at ${c}.`
            : "Saw your profile on LinkedIn and wanted to connect.",
        pt: (c) =>
          c
            ? `Vi seu perfil no LinkedIn e seu trabalho na ${c}.`
            : "Vi seu perfil no LinkedIn e gostaria de me conectar.",
      },
    },
    cold_discovery: {
      id: "cold_discovery",
      label: "Web Search / Cold Discovery",
      subjectTag: { en: "Quick introduction", pt: "Breve apresentação" },
      opening: {
        en: {
          warm: (c) =>
            c
              ? `I was researching teams at ${c} and came across your work.`
              : "I came across your work while researching teams in this space.",
          professional: (c) =>
            c
              ? `I have been researching ${c} and found your profile while looking into the team.`
              : "I found your profile while researching teams working in this area.",
        },
        pt: {
          warm: (c) =>
            c
              ? `Estava pesquisando times da ${c} e encontrei o seu trabalho.`
              : "Encontrei seu trabalho enquanto pesquisava times na área.",
          professional: (c) =>
            c
              ? `Pesquisando a atuação da ${c}, cheguei ao seu perfil e ao trabalho do time.`
              : "Cheguei ao seu perfil enquanto pesquisava times atuando nessa frente.",
        },
      },
      shortOpening: {
        en: (c) =>
          c
            ? `Found your work while researching ${c}.`
            : "Found your work while researching teams in this space.",
        pt: (c) =>
          c
            ? `Encontrei seu trabalho pesquisando a ${c}.`
            : "Encontrei seu trabalho pesquisando times da área.",
      },
    },
    event_mutual: {
      id: "event_mutual",
      label: "Event / Mutual Connection",
      subjectTag: { en: "Following up", pt: "Seguindo contato" },
      opening: {
        en: {
          warm: (c) =>
            c
              ? `It was good seeing your name through our shared circle and learning about your work at ${c}.`
              : "It was good seeing your name through our shared circle and wanted to connect directly.",
          professional: (c) =>
            c
              ? `Following our shared connection, I wanted to reach out regarding your work at ${c}.`
              : "Following our shared connection, I wanted to introduce myself briefly.",
        },
        pt: {
          warm: (c) =>
            c
              ? `Foi muito bom conhecer seu trabalho na ${c} pelo nosso contato em comum.`
              : "Foi muito bom chegar até você pelo nosso contato em comum e quis me conectar direto.",
          professional: (c) =>
            c
              ? `A partir do nosso contato em comum, gostaria de me apresentar e conhecer mais sobre sua atuação na ${c}.`
              : "A partir do nosso contato em comum, gostaria de me apresentar brevemente.",
        },
      },
      shortOpening: {
        en: (c) =>
          c
            ? `Connecting via our mutual contact; saw your work at ${c}.`
            : "Connecting via our mutual contact and wanted to say hi.",
        pt: (c) =>
          c
            ? `Cheguei pelo nosso contato em comum e vi seu trabalho na ${c}.`
            : "Cheguei pelo nosso contato em comum e gostaria de me conectar.",
      },
    },
  };

  const SOURCE_LIST = Object.values(SOURCES);

  const PROFILE_BACKGROUND = {
    en: {
      warm: "I have worked at Bosch for 10 years and built a strong technical background along the way. Right now I am enrolled in a talent program focused on growing as a specialist rather than a people leader, aiming to step into a senior-level role. People count on me for being hard-working and autonomous, and while English is my second language, I work at full capacity in it for technical discussions, documentation, and daily collaboration.",
      professional:
        "I have worked at Bosch for 10 years, building a strong technical background. I am currently enrolled in a talent program focused on becoming a specialist rather than a people leader, with the goal of advancing to a senior-level role. I am hard-working and autonomous, and although English is my second language, I operate at full professional capacity in it across technical discussions, documentation, and international collaboration.",
    },
    pt: {
      warm: "Trabalho na Bosch há 10 anos e construí uma base técnica forte nessa trajetória. Hoje participo de um programa de talentos voltado para a trilha de especialista, em vez de gestão de pessoas, com foco em avançar para um cargo sênior. Sou dedicado e autônomo no dia a dia e, mesmo com o inglês como segunda língua, trabalho com capacidade completa no idioma em conversas técnicas, documentação e colaboração.",
      professional:
        "Trabalho na Bosch há 10 anos, onde construí uma base técnica sólida. Atualmente participo de um programa de talentos focado em me desenvolver como especialista, e não como líder de pessoas, com o objetivo de avançar para um nível sênior. Tenho perfil dedicado e autônomo e, embora o inglês seja minha segunda língua, atuo com capacidade profissional completa no idioma em discussões técnicas, documentação e colaboração internacional.",
    },
  };

  const GOALS = {
    coffee_chat: {
      id: "coffee_chat",
      label: "Networking / Coffee Chat",
      cta: {
        en: {
          warm: "To keep this more useful than a standard intro, I would be happy to share a quick technical case from my recent work or hear what technical challenge is top of mind for your team right now. Would you be open to a quick 15-minute chat sometime next week?",
          professional:
            "To make this more than a cold note, I would be glad to share a short technical case from my work or hear which technical bottleneck is taking most of your team's focus right now. If you have 15 minutes over the next couple of weeks, I would appreciate the chance to connect.",
        },
        pt: {
          warm: "Para deixar esse contato mais útil do que um oi genérico, posso dividir um caso técnico rápido do meu trabalho recente ou ouvir qual desafio técnico está no topo das prioridades do seu time. Você toparia um papo rápido de 15 minutos na próxima semana?",
          professional:
            "Para ir além de uma apresentação comum, posso compartilhar um caso técnico breve do meu trabalho ou ouvir qual gargalo técnico mais exige atenção do seu time hoje. Se tiver 15 minutos nas próximas semanas, gostaria de conversar.",
        },
      },
    },
    role_inquiry: {
      id: "role_inquiry",
      label: "Role Inquiry",
      cta: {
        en: {
          warm: (c) =>
            c
              ? `To make this concrete, I would be happy to walk through a short technical case connected to your team's work. Are there any current or upcoming openings on your team at ${c} where this background could help?`
              : "To make this concrete, I would be happy to walk through a short technical case connected to your team's work. Are there any current or upcoming openings on your team where this background could help?",
          professional: (c) =>
            c
              ? `To make this concrete, I would be glad to share a brief technical case tied to what your team is building. Could you share whether your team at ${c} has open or planned senior-track roles aligned with this profile?`
              : "To make this concrete, I would be glad to share a brief technical case tied to what your team is building. Could you share whether your team has open or planned senior-track roles aligned with this profile?",
        },
        pt: {
          warm: (c) =>
            c
              ? `Para tornar isso mais concreto, posso mostrar um caso técnico curto conectado ao trabalho do seu time. Existe alguma vaga aberta ou prevista no seu time na ${c} em que esse perfil possa ajudar?`
              : "Para tornar isso mais concreto, posso mostrar um caso técnico curto conectado ao trabalho do seu time. Existe alguma vaga aberta ou prevista no seu time em que esse perfil possa ajudar?",
          professional: (c) =>
            c
              ? `Para deixar o contato mais concreto, posso compartilhar um caso técnico breve ligado ao que o seu time constrói. Você saberia dizer se há posições abertas ou previstas no seu time na ${c} com esse perfil?`
              : "Para deixar o contato mais concreto, posso compartilhar um caso técnico breve ligado ao que o seu time constrói. Você saberia dizer se há posições abertas ou previstas no seu time com esse perfil?",
        },
      },
    },
    portfolio_share: {
      id: "portfolio_share",
      label: "Portfolio Share",
      cta: {
        en: {
          warm: "To make it easy to scan, the portfolio walks straight through real technical cases and outcomes. I wanted to put it on your radar in case it is useful for any upcoming projects.",
          professional:
            "To save you time, the portfolio highlights concrete technical cases with measurable outcomes. I am sharing it as a brief reference in case my background aligns with upcoming initiatives on your team.",
        },
        pt: {
          warm: "Para poupar seu tempo, o portfólio vai direto aos casos técnicos e resultados reais. Quis deixar no seu radar caso faça sentido para projetos futuros.",
          professional:
            "Para facilitar a leitura, o portfólio traz casos técnicos concretos com resultados mensuráveis. Compartilho como referência breve caso meu perfil faça sentido para futuras iniciativas do time.",
        },
      },
    },
  };

  const GOAL_LIST = Object.values(GOALS);

  function cleanText(v) {
    return v == null ? "" : String(v).trim();
  }

  function extractFirstName(fullName) {
    const cleaned = cleanText(fullName);
    if (!cleaned || cleaned.toLowerCase() === "new person") return "";
    return cleaned.split(/\s+/)[0];
  }

  function cleanCompany(company) {
    const c = cleanText(company);
    if (!c || c.toLowerCase() === "no company") return "";
    return c;
  }

  function formatHook(rawHook) {
    const hook = cleanText(rawHook);
    if (!hook) return "";
    return /[.!?]$/.test(hook) ? hook : `${hook}.`;
  }

  function resolvePortfolioUrl(pathConfig, portfolioOverrides) {
    if (
      portfolioOverrides &&
      pathConfig.profileUrlKey &&
      cleanText(portfolioOverrides[pathConfig.profileUrlKey])
    ) {
      return cleanText(portfolioOverrides[pathConfig.profileUrlKey]);
    }
    return pathConfig.portfolioUrl;
  }

  function normalizeWhitespace(text) {
    return text
      .replace(/[ \t]+/g, " ")
      .replace(/ +\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  function buildSubject(lang, sourceObj, pathObj, company) {
    const tag = sourceObj.subjectTag[lang] || sourceObj.subjectTag.en;
    const role = pathObj.shortLabel;
    if (company) {
      return `${tag} - ${role} / ${company}`;
    }
    return `${tag} - ${role}`;
  }

  function buildLinkedInInvite({
    lang,
    firstName,
    company,
    sourceObj,
    pathObj,
    portfolioUrl,
    customHook,
    includeProfileFacts,
  }) {
    const greeting = firstName
      ? lang === "pt"
        ? `Olá, ${firstName}!`
        : `Hi ${firstName},`
      : lang === "pt"
        ? "Olá!"
        : "Hi,";

    const shortOpen = sourceObj.shortOpening[lang](company);
    const shortPitch = includeProfileFacts
      ? lang === "pt"
        ? `10 anos na Bosch, trilha de especialista rumo a sênior, perfil autônomo e técnico.`
        : `10 yrs at Bosch, specialist track toward senior, autonomous tech profile.`
      : pathObj.shortPitch[lang];
    const portfolioLine =
      lang === "pt"
        ? `Casos: ${portfolioUrl}`
        : `Cases: ${portfolioUrl}`;
    const hook = formatHook(customHook);

    let candidate = [greeting, shortOpen, hook, shortPitch, portfolioLine]
      .filter(Boolean)
      .join(" ");
    candidate = normalizeWhitespace(candidate);

    if (candidate.length > 300 && hook) {
      const compact = normalizeWhitespace(
        [greeting, shortOpen, shortPitch, portfolioLine]
          .filter(Boolean)
          .join(" "),
      );
      if (compact.length <= 300) {
        return candidate; // Keep user's custom hook visible so counter shows exact overage
      }
    }
    return candidate;
  }

  function buildOutreachMessage(person = {}, params = {}, portfolioOverrides = null) {
    const lang = params.language === "pt" ? "pt" : "en";
    const channel = CHANNELS.some((c) => c.id === params.channel)
      ? params.channel
      : "linkedin_dm";
    const tone = params.tone === "warm" ? "warm" : "professional";
    const pathObj =
      CAREER_PATHS[params.careerPath] || CAREER_PATHS["data-analyst"];
    const sourceObj = SOURCES[params.source] || SOURCES.linkedin_suggestions;
    const goalObj = GOALS[params.goal] || GOALS.coffee_chat;
    const includeProfileFacts = params.includeProfileFacts !== false;

    const firstName = extractFirstName(
      person.firstName || person.full_name || person.name,
    );
    const company = cleanCompany(person.company || person.company_name);
    const portfolioUrl = resolvePortfolioUrl(pathObj, portfolioOverrides);
    const customHook = cleanText(params.customHook);

    if (channel === "linkedin_invite") {
      const body = buildLinkedInInvite({
        lang,
        firstName,
        company,
        sourceObj,
        pathObj,
        portfolioUrl,
        customHook,
        includeProfileFacts,
      });
      return {
        subject: "",
        body,
        charCount: body.length,
        limit: 300,
        isOverLimit: body.length > 300,
      };
    }

    // Block 1: Subject (Email only)
    const subject =
      channel === "email"
        ? buildSubject(lang, sourceObj, pathObj, company)
        : "";

    // Block 2: Greeting
    const greeting = firstName
      ? lang === "pt"
        ? `Olá, ${firstName},`
        : `Hi ${firstName},`
      : lang === "pt"
        ? "Olá,"
        : "Hi,";

    // Block 3: Source + Context Hook
    const openingLine = sourceObj.opening[lang][tone](company);
    const hookSentence = formatHook(customHook);
    const contextBlock = [openingLine, hookSentence].filter(Boolean).join(" ");

    // Block 4: Background Facts + Career Positioning + Portfolio Link
    const backgroundBlock = includeProfileFacts
      ? PROFILE_BACKGROUND[lang][tone]
      : "";
    const pitchLine = pathObj.pitch[lang][tone];
    const portfolioSentence =
      lang === "pt"
        ? `Você pode ver alguns projetos aqui: ${portfolioUrl}`
        : `You can see a few recent projects here: ${portfolioUrl}`;
    const positioningBlock = `${pitchLine} ${portfolioSentence}`;

    // Block 5: Goal CTA (with engaging element) + Sign-off
    const ctaTemplate = goalObj.cta[lang][tone];
    const ctaLine =
      typeof ctaTemplate === "function" ? ctaTemplate(company) : ctaTemplate;
    const signOff = SIGNATURE[lang][tone];

    let body;
    if (channel === "email") {
      body = [
        greeting,
        contextBlock,
        backgroundBlock,
        positioningBlock,
        ctaLine,
        signOff,
      ]
        .filter(Boolean)
        .join("\n\n");
    } else {
      // LinkedIn DM: tighter spacing, no subject
      body = [
        greeting,
        [contextBlock, backgroundBlock].filter(Boolean).join("\n"),
        positioningBlock,
        ctaLine,
        signOff,
      ]
        .filter(Boolean)
        .join("\n\n");
    }

    body = normalizeWhitespace(body);
    return {
      subject,
      body,
      charCount: body.length,
      limit: null,
      isOverLimit: false,
    };
  }

  function inferCareerPath(person = {}, companyObj = null, linkedOpenings = []) {
    const direct = cleanText(person.career_path || person.careerPath).toLowerCase();
    if (CAREER_PATHS[direct]) return direct;

    const haystack = [
      person.hiring_for,
      person.headline,
      person.notes,
      ...(Array.isArray(linkedOpenings)
        ? linkedOpenings.map((o) => `${o.role_title || ""} ${o.career_path || ""}`)
        : []),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    if (/\b(ux|user research|design tech|usability|pesquisa|designer)\b/.test(haystack)) {
      return "ux-researcher";
    }
    if (/\b(product owner|product manager|\bpo\b|\bpm\b|backlog|produto)\b/.test(haystack)) {
      return "product-owner";
    }
    if (/\b(solution architect|architect|arquitet|integration|integra)\b/.test(haystack)) {
      return "digital-solution-architect";
    }
    if (/\b(data|dados|analytics|bi|sql|python|ia|ai|llm|machine learning)\b/.test(haystack)) {
      return "data-analyst";
    }

    if (companyObj) {
      if (cleanText(companyObj.fit_data_analyst).toLowerCase() === "yes")
        return "data-analyst";
      if (cleanText(companyObj.fit_ux_researcher).toLowerCase() === "yes")
        return "ux-researcher";
      if (cleanText(companyObj.fit_product_owner).toLowerCase() === "yes")
        return "product-owner";
      if (
        cleanText(companyObj.fit_digital_solution_architect).toLowerCase() ===
        "yes"
      )
        return "digital-solution-architect";
    }
    return "data-analyst";
  }

  function inferLanguage(person = {}, companyObj = null) {
    const text = [
      person.location,
      person.headline,
      person.hiring_for,
      person.company_name,
      companyObj?.city,
      companyObj?.region,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    if (
      /\b(brasil|brazil|campinas|são paulo|sao paulo|sp\b|rj\b|mg\b|analista|engenharia|dados|pesquisa|tecnologia|gestão)\b/.test(
        text,
      )
    ) {
      return "pt";
    }
    return "en";
  }

  function inferSource(person = {}) {
    const direct = cleanText(person.source).toLowerCase();
    if (SOURCES[direct]) return direct;
    const notes = cleanText(person.notes).toLowerCase();
    if (/unicamp|alumni|ex-aluno/.test(notes)) return "alumni";
    if (/event|evento|mutual|indica|indicado|refer/.test(notes))
      return "event_mutual";
    if (/web|search|site|cold|blog/.test(notes)) return "cold_discovery";
    return "linkedin_suggestions";
  }

  function inferDefaultsFromPerson(person = {}, companyObj = null, linkedOpenings = []) {
    const isNetwork = cleanText(person.kind).toLowerCase() === "network";
    const storedChannel = cleanText(person.channel).toLowerCase();
    let channel = "linkedin_dm";
    if (storedChannel === "email") channel = "email";
    else if (storedChannel === "linkedin") channel = "linkedin_dm";

    return {
      language: inferLanguage(person, companyObj),
      channel,
      tone: isNetwork ? "warm" : "professional",
      careerPath: inferCareerPath(person, companyObj, linkedOpenings),
      source: inferSource(person),
      goal: isNetwork ? "coffee_chat" : "role_inquiry",
      customHook: "",
      includeProfileFacts: true,
    };
  }

  window.OutreachEngine = {
    LANGUAGES,
    CHANNELS,
    TONES,
    CAREER_PATHS,
    CAREER_PATH_LIST,
    SOURCES,
    SOURCE_LIST,
    GOALS,
    GOAL_LIST,
    buildOutreachMessage,
    inferDefaultsFromPerson,
    extractFirstName,
    cleanCompany,
  };
})();
