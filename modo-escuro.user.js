// ==UserScript==
// @name         Modo Escuro
// @namespace    modo-escuro
// @version      0.6
// @description  Escurece os sites claros como o modo escuro automático do Chrome (Chromium): fundos claros ficam escuros, texto escuro fica claro e as fotos e os QR codes ficam como estão. Sites que já são escuros não são escurecidos. O texto branco ou cinza fica na cor #EDE7D6, também nos sites que já eram escuros. Age só com o macOS em tema escuro. ⌥⇧D desliga e religa no site atual (a escolha fica lembrada em cada site). Funciona também dentro dos quadros de outros sites (iframes).
// @author       vinivondegurechaff e Claude (Anthropic)
// @match        *://*/*
// @run-at       document-start
// @grant        GM_getValue
// @grant        GM_setValue
// @inject-into  auto
// @updateURL    https://raw.githubusercontent.com/vinivondegurechaff/userscripts/main/modo-escuro.user.js
// @downloadURL  https://raw.githubusercontent.com/vinivondegurechaff/userscripts/main/modo-escuro.user.js
// ==/UserScript==

/*
 * Modo Escuro, versão 0.6
 *
 * O que faz: imita o "modo escuro automático para conteúdo da Web" do
 * Chrome. Pense num pintor que só repinta as paredes claras de uma casa:
 * parede branca vira grafite, letra preta vira clara, e os quadros
 * pendurados (fotos e vídeos) ficam como estão. Na prática, o script troca
 * cada cor da página pela mesma cor com a claridade invertida (a conta é a
 * do Chrome, no espaço de cores LAB, que mexe só na claridade e mantém o
 * tom: azul continua azul). Cores escuras de fundo e cores claras de texto,
 * que já servem para o tema escuro, ficam como estão.
 *
 * Cor do texto: o texto neutro (preto, cinza-escuro, branco) fica na cor
 * #EDE7D6, um branco quente, menos cansativo que o branco puro. Texto
 * colorido (links, destaques) mantém o tom, só fica mais claro. Nos sites
 * que já são escuros, o script não escurece nada, mas o texto branco ou
 * cinza-claro também passa para #EDE7D6 (opção corNosSitesJaEscuros; a cor
 * fica na opção corDoTexto). Sites que mantêm as próprias cores do texto:
 * a lista SITES_SEM_COR, logo abaixo das opções (hoje, o Monkeytype).
 *
 * Sites que já são escuros: antes de agir, o script olha a página como ela
 * é, sem o Modo Escuro. Ele confere a cor que aparece em 25 pontos da tela
 * (pulando fotos, vídeos e véus translúcidos, como o cinza atrás das
 * janelas de aviso), a cor de uma amostra do texto e se o site avisa
 * que tem tema escuro próprio (color-scheme). Se a maior parte for escura,
 * o site já é escuro e não é escurecido. A conferência se repete quando o
 * site troca de tema sozinho (classe ou atributo no <html> ou no <body>,
 * folhas de estilo novas) e logo depois de a página terminar de carregar.
 * O resultado fica lembrado em cada site, para a página já abrir escura
 * na próxima visita, sem o clarão branco. Num site que o script ainda não
 * conhece (primeira visita, ou o Safari apagou a memória do site), a
 * página já abre escurecida, como se fosse clara, até a conferência
 * decidir; se o site for escuro, o escurecimento sai (opção
 * escurecerAoAbrir).
 *
 * Imagens: fotos, vídeos e desenhos coloridos ficam como estão. Ícones e
 * desenhos simples (escuros sobre fundo transparente, ou de traço escuro
 * sobre fundo branco) são invertidos, como no Chrome (opção
 * escurecerIcones). Só dá para examinar as imagens do próprio site: as
 * que vêm de outros endereços ficam como estão.
 *
 * Desenhos com fundo próprio (QR codes, por exemplo): um desenho (SVG)
 * que tem um fundo claro grande e traços escuros por cima fica com as
 * cores originais, como uma foto. Sem isso, o traço escuro clareava e
 * sumia no fundo branco (opção manterDesenhosComFundo).
 *
 * Atalho:
 *   ⌥⇧D  desliga o Modo Escuro no site atual; apertar de novo religa
 *        (aparece "Script Ativado"). Religar num site que o script achou
 *        escuro força o escurecimento nele. A escolha fica lembrada em cada
 *        site, em todas as abas dele, e vale também nos quadros de outros
 *        sites dentro dele. Não age enquanto você digita.
 *
 * Sites sempre desligados: a lista SITES_DESLIGADOS, logo abaixo das opções.
 *
 * Como funciona, por dentro: o script lê as folhas de estilo do site e
 * monta uma folha própria, com as mesmas regras e as cores trocadas; assim
 * os efeitos de passar o mouse e os menus continuam funcionando. Cores que
 * ele não consegue ler (folhas de outros endereços, estilos escritos no
 * próprio elemento) são conferidas elemento por elemento, no máximo uma vez
 * por quadro, e só nos elementos novos. As folhas são "construídas" pelo
 * script (adoptedStyleSheets), o que escapa da proteção de alguns sites
 * contra estilos inseridos (CSP); sem esse recurso, vai um <style> comum.
 */
(function () {
  'use strict';

  /* ------------------------------------------------------------ opções */

  const OPCOES = {
    /* ----- Quando escurecer ----- */
    soComTemaEscuroDoSistema: true, // só age com o macOS em tema escuro (false = escurece os sites claros sempre)
    escurecerAoAbrir: true,      // site ainda desconhecido: a página já abre escurecida até o script saber se o site é claro (evita o clarão branco)

    /* ----- Cores ----- */
    corDoTexto: '#EDE7D6',       // cor do texto neutro (preto, cinza, branco) ('' = só inverte a claridade, como o Chrome)
    corNosSitesJaEscuros: true,  // nos sites que já são escuros, o texto branco ou cinza-claro também fica na corDoTexto
    escurecerIcones: true,       // ícones e desenhos simples em imagens do próprio site são invertidos, como no Chrome
    manterDesenhosComFundo: true, // desenhos (SVG) com fundo claro próprio e traço escuro, como QR codes, ficam com as cores originais

    /* ----- Sites ----- */
    lembrarPorSite: true,        // ⌥⇧D desliga e religa no site atual, e a escolha fica lembrada
    rodarEmIframes: true,        // age também dentro dos quadros de outros sites (comentários, posts incorporados…)

    /* ----- Avisos ----- */
    usarIcones: true,            // avisos de estado e de valor com ícones de pixels, como no Controle de Vídeo (false = todos em texto)
    avisoMaiorEmTelaGrande: true, // em janelas com 2.500 px de largura ou mais, o aviso fica 1,5 vez maior (pixels de 3 px)

    /* ----- Avançado ----- */
    diagnostico: false           // true = mostra mensagens no console
  };

  /* Sites em que o Modo Escuro nunca age (vale também para os subdomínios). Exemplo: ['monkeytype.com', 'docs.google.com'] */
  const SITES_DESLIGADOS = [];

  /* Sites em que a cor do texto não é trocada pela corDoTexto (o escurecimento, quando houver, só inverte a claridade; vale também para os subdomínios) */
  const SITES_SEM_COR = ['monkeytype.com'];

  const VERSAO = '0.6';

  const log = (...a) => { if (OPCOES.diagnostico) console.log('[Modo Escuro]', ...a); };

  const EM_IFRAME = window.top !== window.self;
  if (EM_IFRAME && !OPCOES.rodarEmIframes) return;

  /* Página que é só uma imagem, um vídeo ou um som: o navegador já a mostra num fundo escuro */
  if (/^(image|video|audio)\//.test(document.contentType || '')) return;

  /* Marca das mensagens entre a página principal e os quadros */
  const MENSAGEM = 'modo-escuro';

  /* ------------------------------------------------------------ site da aba */

  /*
   * Dentro de um quadro (iframe), a escolha que vale é a do site da aba, e
   * não a do site do quadro: desligar no Reddit desliga também os quadros de
   * outros sites que aparecem dentro do Reddit.
   */
  function siteDaAba () {
    if (!EM_IFRAME) return location.hostname || '';
    try {
      const origens = location.ancestorOrigins;
      const origem = origens && origens.length ? origens[origens.length - 1] : document.referrer;
      return origem ? new URL(origem).hostname : '';
    } catch (err) {
      return '';
    }
  }

  const SITE = siteDaAba().replace(/^www\./, '');
  const naLista = (lista) => lista.some((s) => SITE === s || SITE.endsWith('.' + s));
  if (naLista(SITES_DESLIGADOS)) {
    log('site na lista SITES_DESLIGADOS:', SITE);
    return;
  }

  /* ------------------------------------------------------------ escolha lembrada */

  /*
   * A escolha do site ('desligado' ou 'ligado'; sem escolha, o script decide
   * sozinho) fica no localStorage do próprio site, que responde na hora, e
   * tem uma reserva no armazenamento do AdGuard, separada por site. A
   * reserva só é consultada quando o site não tem a escolha guardada (o
   * Safari pode apagar os dados de um site depois de uns 7 dias sem visita),
   * e pode chegar com atraso. Dentro dos quadros, o localStorage é de outro
   * site: lá vale só a reserva do AdGuard.
   */
  const temGM = typeof GM_getValue === 'function' && typeof GM_setValue === 'function';
  const CHAVE_LOCAL = 'modo-escuro:escolha';
  const CHAVE_GM = 'escolha:' + SITE;
  const ESCOLHAS = ['auto', 'ligado', 'desligado'];
  const paraEscolha = (bruto) => (ESCOLHAS.includes(bruto) ? bruto : null);

  function lerDoSite () {
    if (EM_IFRAME) return null;
    try {
      return paraEscolha(localStorage.getItem(CHAVE_LOCAL));
    } catch (err) {
      log('não consegui ler a escolha deste site', err);
      return null;
    }
  }

  function guardarNoSite (valor) {
    if (EM_IFRAME) return;
    try {
      localStorage.setItem(CHAVE_LOCAL, valor);
    } catch (err) {
      log('não consegui guardar a escolha neste site', err);
    }
  }

  /* Consulta a reserva do AdGuard; aoChegar recebe a escolha (nada, se não houver escolha guardada) */
  function lerReserva (aoChegar) {
    if (!temGM || !SITE) return;
    try {
      const bruto = GM_getValue(CHAVE_GM, null);
      const usar = (valor) => {
        const v = paraEscolha(valor);
        if (!v) return;
        guardarNoSite(v);
        aoChegar(v);
      };
      if (bruto && typeof bruto.then === 'function') {
        bruto.then(usar, (err) => log('não consegui ler a reserva do AdGuard', err));
      } else {
        usar(bruto);
      }
    } catch (err) {
      log('não consegui ler a reserva do AdGuard', err);
    }
  }

  function gravarEscolha (valor) {
    guardarNoSite(valor);
    if (!temGM || !SITE) return;
    try {
      const r = GM_setValue(CHAVE_GM, valor);
      if (r && typeof r.then === 'function') r.then(null, (err) => log('não consegui gravar a reserva no AdGuard', err));
    } catch (err) {
      log('não consegui gravar a reserva no AdGuard', err);
    }
  }

  /*
   * Aparência do site na última visita ('claro' ou 'escuro'), guardada no
   * próprio site. Serve só para a página já abrir escura, sem o clarão
   * branco; a conferência de verdade acontece de novo a cada visita.
   */
  const CHAVE_APARENCIA = 'modo-escuro:aparencia';

  function lerAparenciaGuardada () {
    try {
      const v = localStorage.getItem(CHAVE_APARENCIA);
      return v === 'claro' || v === 'escuro' ? v : null;
    } catch (err) {
      return null;
    }
  }

  function guardarAparencia (v) {
    try {
      if (localStorage.getItem(CHAVE_APARENCIA) !== v) localStorage.setItem(CHAVE_APARENCIA, v);
    } catch (err) { /* sem localStorage */ }
  }

  /* ------------------------------------------------------------ cores */

  /*
   * As contas do Chrome (Blink, dark_mode_filter): o brilho de uma cor é
   * (vermelho × 299 + verde × 587 + azul × 114) / 1000, de 0 a 255. Texto
   * com brilho abaixo de 150 é clareado; fundo com brilho acima do limite é
   * escurecido. Escurecer ou clarear = inverter a claridade no espaço LAB:
   * claridade nova = 110 − claridade (no máximo 100). Branco (100) vira 10,
   * um grafite quase preto, e não o preto puro.
   * Diferença proposital: o Chrome só escurece fundos com brilho acima de
   * 205; aqui o limite é 150, igual ao do texto. Com 205, um fundo
   * cinza-claro (#ccc) ficava claro e o texto preto dele virava claro
   * também: letra clara em fundo claro. Com os dois limites iguais, cada
   * par "letra escura em fundo claro" vira "letra clara em fundo escuro".
   */
  const LIMIAR_TEXTO = 150;
  const LIMIAR_FUNDO = 150;
  const CLARIDADE_MINIMA_TEXTO = 60; /* texto clareado fica com pelo menos esta claridade LAB (0 a 100), para dar leitura */
  const BEGE_A_PARTIR_DE = 75;       /* texto neutro com esta claridade ou mais (≈ #b9b9b9) fica na corDoTexto */
  const NEUTRO_ATE = 12;             /* croma LAB até este valor conta como cor neutra (preto, cinza, branco) */

  const NOMEADAS = {
    black: [0, 0, 0], white: [255, 255, 255], gray: [128, 128, 128], grey: [128, 128, 128],
    silver: [192, 192, 192], gainsboro: [220, 220, 220], lightgray: [211, 211, 211], lightgrey: [211, 211, 211],
    darkgray: [169, 169, 169], darkgrey: [169, 169, 169], dimgray: [105, 105, 105], dimgrey: [105, 105, 105],
    whitesmoke: [245, 245, 245], snow: [255, 250, 250], ivory: [255, 255, 240], ghostwhite: [248, 248, 255],
    aliceblue: [240, 248, 255], azure: [240, 255, 255], beige: [245, 245, 220], linen: [250, 240, 230],
    floralwhite: [255, 250, 240], honeydew: [240, 255, 240], mintcream: [245, 255, 250], seashell: [255, 245, 238],
    oldlace: [253, 245, 230], lavender: [230, 230, 250], cornsilk: [255, 248, 220], lightyellow: [255, 255, 224],
    red: [255, 0, 0], green: [0, 128, 0], blue: [0, 0, 255], navy: [0, 0, 128], yellow: [255, 255, 0],
    orange: [255, 165, 0], purple: [128, 0, 128], maroon: [128, 0, 0], teal: [0, 128, 128], olive: [128, 128, 0]
  };

  const limitar = (v, min, max) => (v < min ? min : v > max ? max : v);

  /*
   * Cores modernas: oklch(), oklab(), lab(), lch() e color(srgb …). Sites
   * novos (Tailwind 4, color-mix()) escrevem as cores assim, e o navegador
   * as devolve nesse formato, sem converter para rgb(). Sem ler esses
   * formatos, o script não reconhecia o fundo branco desses sites, e ele
   * ficava branco (achado no PyPI). As contas abaixo convertem para sRGB.
   */
  const codificar = (x) => 255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(Math.max(x, 0), 1 / 2.4) - 0.055);
  const numero = (p, escalaPorcento) => (p === 'none' ? 0 : p.endsWith('%') ? parseFloat(p) * escalaPorcento / 100 : parseFloat(p));
  const angulo = (p) => {
    if (p === 'none') return 0;
    const v = parseFloat(p);
    if (/turn$/.test(p)) return v * 2 * Math.PI;
    if (/grad$/.test(p)) return v * Math.PI / 200;
    if (/rad$/.test(p)) return v;
    return v * Math.PI / 180;
  };

  function linearParaCor (r, g, b, a) {
    const c = { r: limitar(codificar(r), 0, 255), g: limitar(codificar(g), 0, 255), b: limitar(codificar(b), 0, 255), a: limitar(a, 0, 1) };
    return [c.r, c.g, c.b, c.a].every(isFinite) ? c : null;
  }

  function deOklab (L, A, B, a) {
    const l = Math.pow(L + 0.3963377774 * A + 0.2158037573 * B, 3);
    const m = Math.pow(L - 0.1055613458 * A - 0.0638541728 * B, 3);
    const s = Math.pow(L - 0.0894841775 * A - 1.2914855480 * B, 3);
    return linearParaCor(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s, a);
  }

  /* lab() do CSS usa o branco D50 */
  function deLabD50 (L, A, B, a) {
    const fy = (L + 16) / 116;
    const fx = fy + A / 500;
    const fz = fy - B / 200;
    const inv = (t) => (t * t * t > 0.008856 ? t * t * t : (116 * t - 16) / 903.3);
    const X = 0.96422 * inv(fx);
    const Y = L > 8 ? fy * fy * fy : L / 903.3;
    const Z = 0.82521 * inv(fz);
    return linearParaCor(3.1338561 * X - 1.6168667 * Y - 0.4906146 * Z,
      -0.9787684 * X + 1.9161415 * Y + 0.0334540 * Z,
      0.0719453 * X - 0.2289914 * Y + 1.4052427 * Z, a);
  }

  function lerCorModerna (funcao, dentro) {
    const [cor, alfaTexto] = dentro.split('/');
    const alfa = alfaTexto === undefined ? 1 : numero(alfaTexto.trim(), 1);
    const partes = cor.trim().split(/[\s,]+/).filter(Boolean);
    if (funcao === 'color') {
      const espaco = partes.shift();
      if (partes.length !== 3) return null;
      const [r, g, b] = partes.map((p) => numero(p, 1));
      /* display-p3 e outros espaços largos: tratados como sRGB (diferença pequena para as contas de claro e escuro) */
      if (espaco === 'srgb-linear') return linearParaCor(r, g, b, alfa);
      if (!/^(srgb|display-p3|a98-rgb|rec2020|prophoto-rgb)$/.test(espaco)) return null;
      const c = { r: limitar(r * 255, 0, 255), g: limitar(g * 255, 0, 255), b: limitar(b * 255, 0, 255), a: limitar(alfa, 0, 1) };
      return [c.r, c.g, c.b, c.a].every(isFinite) ? c : null;
    }
    if (partes.length !== 3) return null;
    if (funcao === 'oklab') return deOklab(numero(partes[0], 1), numero(partes[1], 0.4), numero(partes[2], 0.4), alfa);
    if (funcao === 'oklch') {
      const C = numero(partes[1], 0.4);
      const h = angulo(partes[2]);
      return deOklab(numero(partes[0], 1), C * Math.cos(h), C * Math.sin(h), alfa);
    }
    if (funcao === 'lab') return deLabD50(numero(partes[0], 100), numero(partes[1], 125), numero(partes[2], 125), alfa);
    if (funcao === 'lch') {
      const C = numero(partes[1], 150);
      const h = angulo(partes[2]);
      return deLabD50(numero(partes[0], 100), C * Math.cos(h), C * Math.sin(h), alfa);
    }
    return null;
  }

  /* Lê uma cor escrita em CSS (#rgb, #rrggbb, rgb(), rgba(), hsl(), hsla(), oklch(), oklab(), lab(), lch(), color(srgb …), nomes comuns); outras formas ficam como estão */
  function lerCor (valor) {
    if (!valor) return null;
    const s = String(valor).trim().toLowerCase();
    if (s === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
    if (s[0] === '#') {
      const h = s.slice(1);
      if (!/^[0-9a-f]+$/.test(h)) return null;
      if (h.length === 3 || h.length === 4) {
        const v = h.split('').map((x) => parseInt(x + x, 16));
        return { r: v[0], g: v[1], b: v[2], a: h.length === 4 ? v[3] / 255 : 1 };
      }
      if (h.length === 6 || h.length === 8) {
        const v = [0, 2, 4, 6].map((i) => parseInt(h.slice(i, i + 2), 16));
        return { r: v[0], g: v[1], b: v[2], a: h.length === 8 ? v[3] / 255 : 1 };
      }
      return null;
    }
    const m = /^(rgba?|hsla?)\(([^()]*)\)$/.exec(s);
    if (m) {
      const partes = m[2].split(/[\s,/]+/).filter(Boolean);
      if (partes.length < 3 || partes.length > 4) return null;
      const alfa = partes.length === 4 ? (partes[3].endsWith('%') ? parseFloat(partes[3]) / 100 : parseFloat(partes[3])) : 1;
      if (m[1][0] === 'r') {
        const canal = (p) => (p.endsWith('%') ? parseFloat(p) * 2.55 : parseFloat(p));
        const [r, g, b] = partes.slice(0, 3).map(canal);
        if ([r, g, b, alfa].some((x) => !isFinite(x))) return null;
        return { r: limitar(r, 0, 255), g: limitar(g, 0, 255), b: limitar(b, 0, 255), a: limitar(alfa, 0, 1) };
      }
      const h = parseFloat(partes[0]);
      const sat = parseFloat(partes[1]) / 100;
      const luz = parseFloat(partes[2]) / 100;
      if ([h, sat, luz, alfa].some((x) => !isFinite(x)) || /turn|rad/.test(partes[0])) return null;
      const k = (n) => (n + h / 30) % 12;
      const q = sat * Math.min(luz, 1 - luz);
      const f = (n) => luz - q * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
      return { r: limitar(f(0) * 255, 0, 255), g: limitar(f(8) * 255, 0, 255), b: limitar(f(4) * 255, 0, 255), a: limitar(alfa, 0, 1) };
    }
    const moderna = /^(oklch|oklab|lab|lch|color)\(([^()]*)\)$/.exec(s);
    if (moderna) return lerCorModerna(moderna[1], moderna[2]);
    const n = NOMEADAS[s];
    return n ? { r: n[0], g: n[1], b: n[2], a: 1 } : null;
  }

  /* Escreve a cor do jeito que o navegador mostra no estilo calculado: rgb(1, 2, 3) ou rgba(1, 2, 3, 0.5) */
  function escreverCor (c) {
    const a = Math.round(c.a * 1000) / 1000;
    const rgb = Math.round(c.r) + ', ' + Math.round(c.g) + ', ' + Math.round(c.b);
    return a >= 1 ? 'rgb(' + rgb + ')' : 'rgba(' + rgb + ', ' + a + ')';
  }

  const chaveCor = (c) => Math.round(c.r) + ',' + Math.round(c.g) + ',' + Math.round(c.b) + ',' + Math.round(c.a * 100);
  const brilho = (c) => (c.r * 299 + c.g * 587 + c.b * 114) / 1000;

  function paraLinear (v) {
    v /= 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  }

  function deLinear (v) {
    if (v <= 0) return 0;
    const s = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
    return limitar(Math.round(s * 255), 0, 255);
  }

  /* sRGB → LAB (claridade de 0 a 100, a e b = o tom) */
  function paraLab (c) {
    const R = paraLinear(c.r);
    const G = paraLinear(c.g);
    const B = paraLinear(c.b);
    const x = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047;
    const y = 0.2126 * R + 0.7152 * G + 0.0722 * B;
    const z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
    const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const fx = f(x);
    const fy = f(y);
    const fz = f(z);
    return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
  }

  /*
   * LAB → sRGB. Uma cor muito viva com a claridade invertida pode não
   * existir na tela (um azul-escuro bem forte, clareado); aí o script vai
   * tirando a força da cor até ela caber, sem mudar o tom nem a claridade.
   * Sem isso, cada canal seria cortado sozinho e o azul viraria rosa.
   */
  function deLab (L, A, B, alfa) {
    let c = deLabCru(L, A, B, alfa);
    if (!c.fora) return c;
    let baixo = 0;
    let alto = 1;
    for (let i = 0; i < 12; i++) {
      const meio = (baixo + alto) / 2;
      if (deLabCru(L, A * meio, B * meio, alfa).fora) alto = meio;
      else baixo = meio;
    }
    c = deLabCru(L, A * baixo, B * baixo, alfa);
    delete c.fora;
    return c;
  }

  function deLabCru (L, A, B, alfa) {
    const fy = (L + 16) / 116;
    const fx = fy + A / 500;
    const fz = fy - B / 200;
    const g = (t) => { const t3 = t * t * t; return t3 > 0.008856 ? t3 : (t - 16 / 116) / 7.787; };
    const x = g(fx) * 0.95047;
    const y = g(fy);
    const z = g(fz) * 1.08883;
    const lr = 3.2406 * x - 1.5372 * y - 0.4986 * z;
    const lg = -0.9689 * x + 1.8758 * y + 0.0415 * z;
    const lb = 0.0557 * x - 0.2040 * y + 1.0570 * z;
    const c = { r: deLinear(lr), g: deLinear(lg), b: deLinear(lb), a: alfa };
    if (lr < -0.001 || lg < -0.001 || lb < -0.001 || lr > 1.001 || lg > 1.001 || lb > 1.001) c.fora = true;
    return c;
  }

  /* A mesma cor com a claridade invertida, como no Chrome (110 − claridade, no máximo 100) */
  function inverterClaridade (c, minima) {
    const [L, A, B] = paraLab(c);
    let novo = Math.min(110 - L, 100);
    if (minima) novo = Math.max(novo, minima);
    return deLab(novo, A, B, c.a);
  }

  const COR_TEXTO = !naLista(SITES_SEM_COR) && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(OPCOES.corDoTexto || '') ? lerCor(OPCOES.corDoTexto) : null;

  /* Texto neutro e claro (branco, cinza-claro) recebe a corDoTexto */
  function bege (c) {
    if (!COR_TEXTO) return c;
    const [L, A, B] = paraLab(c);
    if (L >= BEGE_A_PARTIR_DE && Math.hypot(A, B) <= NEUTRO_ATE) return { r: COR_TEXTO.r, g: COR_TEXTO.g, b: COR_TEXTO.b, a: c.a };
    return c;
  }

  const igual = (a, b) => Math.round(a.r) === Math.round(b.r) && Math.round(a.g) === Math.round(b.g) &&
    Math.round(a.b) === Math.round(b.b) && Math.abs(a.a - b.a) < 0.01;

  /*
   * O que acontece com cada cor, conforme o papel dela. Devolve a cor nova,
   * ou null quando ela fica como está.
   *   fundo: claro → escuro; escuro fica.
   *   texto: escuro → claro (com claridade mínima); neutro claro → corDoTexto.
   *   borda: clara → escura (como o fundo); escura fica.
   *   svg (preenchimento e traço dos desenhos): escuro → claro, como no Chrome.
   *   soTexto (sites que já são escuros): só o neutro claro → corDoTexto.
   */
  const TROCAS = {
    fundo: (c) => (brilho(c) > LIMIAR_FUNDO ? inverterClaridade(c) : null),
    borda: (c) => (brilho(c) > LIMIAR_FUNDO ? inverterClaridade(c) : null),
    svg: (c) => (brilho(c) < LIMIAR_TEXTO ? inverterClaridade(c) : null),
    texto: (c) => bege(brilho(c) < LIMIAR_TEXTO ? inverterClaridade(c, CLARIDADE_MINIMA_TEXTO) : c),
    soTexto: (c) => bege(c)
  };

  let produzidas = new Set();    /* cores e gradientes que o próprio script escreveu (não são trocados de novo) */
  let trocasGuardadas = new Map();

  /* Troca uma cor (já lida) pelo papel; devolve a cor nova ou null */
  function trocarCor (c, papel) {
    if (!c || c.a === 0) return null;
    const chave = papel + '|' + chaveCor(c);
    let r = trocasGuardadas.get(chave);
    if (r === undefined) {
      const nova = TROCAS[papel](c);
      r = nova && !igual(nova, c) ? nova : null;
      trocasGuardadas.set(chave, r);
      if (r) produzidas.add(familia(papel) + chaveCor(r));
    }
    return r;
  }

  /* As cores feitas para cada papel ficam separadas: um branco feito para um ícone não pode impedir que um fundo branco seja escurecido */
  const familia = (papel) => papel + '|';
  const foiProduzida = (c, papel) => produzidas.has(familia(papel) + chaveCor(c));

  /* Troca as cores de dentro de um gradiente (sem imagens: um url() pode ter nomes de cores no endereço) */
  const COR_NO_TEXTO = /#[0-9a-f]{3,8}\b|(?:rgba?|hsla?|oklch|oklab|lab|lch|color)\([^()]*\)|\b(?:white|black|transparent|gray|grey|silver|whitesmoke|gainsboro|lightgray|lightgrey)\b/gi;

  function trocarGradiente (valor) {
    if (!/gradient\(/i.test(valor) || /url\(/i.test(valor)) return null;
    let mudou = false;
    const novo = valor.replace(COR_NO_TEXTO, (pedaco) => {
      const t = trocarCor(lerCor(pedaco), 'fundo');
      if (!t) return pedaco;
      mudou = true;
      return escreverCor(t);
    });
    if (!mudou) return null;
    produzidas.add(novo);
    return novo;
  }

  /* ------------------------------------------------------------ folhas do script */

  /*
   * Duas folhas: a "base" (o tema escuro da página e as regras do site com as
   * cores trocadas) e a dos "pinos" (cores conferidas elemento por elemento).
   * Cada uma é construída (adoptedStyleSheets), o que escapa da proteção de
   * estilos de alguns sites (CSP); nos navegadores sem esse recurso, vai um
   * <style> comum.
   */
  const podeConstruir = (() => {
    try {
      return typeof CSSStyleSheet === 'function' && 'adoptedStyleSheets' in document && !!new CSSStyleSheet().replaceSync;
    } catch (err) {
      return false;
    }
  })();

  function novaFolha (id) {
    const f = { id, construida: null, estilo: null, texto: null, presa: false };
    if (podeConstruir) {
      try { f.construida = new CSSStyleSheet(); } catch (err) { f.construida = null; }
    }
    return f;
  }

  function prenderEstilo (f) {
    if (!f.estilo) {
      f.estilo = document.createElement('style');
      f.estilo.id = f.id;
    }
    if (!f.estilo.isConnected) {
      const pai = document.head || document.documentElement;
      if (pai) pai.appendChild(f.estilo);
    }
  }

  function adotar (f, sim) {
    if (!f.construida) return false;
    try {
      const atuais = Array.from(document.adoptedStyleSheets || []);
      const tem = atuais.includes(f.construida);
      if (sim && !tem) document.adoptedStyleSheets = atuais.concat(f.construida);
      else if (!sim && tem) document.adoptedStyleSheets = atuais.filter((s) => s !== f.construida);
      return true;
    } catch (err) {
      log('não consegui usar a folha construída', err);
      f.construida = null;
      return false;
    }
  }

  function definirFolha (f, css) {
    if (f.texto === css && f.presa) return;
    f.texto = css;
    f.presa = true;
    if (f.construida) {
      try {
        f.construida.replaceSync(css);
        if (adotar(f, true)) return;
      } catch (err) {
        log('folha construída recusou o CSS', err);
        f.construida = null;
      }
    }
    prenderEstilo(f);
    f.estilo.textContent = css;
  }

  function acrescentarRegra (f, regra) {
    if (!f.presa) definirFolha(f, '');
    const folha = f.construida || (f.estilo && f.estilo.sheet);
    if (!folha) {
      definirFolha(f, (f.texto || '') + regra + '\n');
      return;
    }
    try {
      folha.insertRule(regra, folha.cssRules.length);
      f.texto = null; /* o texto guardado não confere mais com a folha */
    } catch (err) {
      log('regra recusada', regra, err);
    }
  }

  function tirarFolha (f) {
    f.presa = false;
    f.texto = null;
    if (f.construida) {
      adotar(f, false);
      try { f.construida.replaceSync(''); } catch (err) { /* nada */ }
    }
    if (f.estilo) {
      f.estilo.textContent = '';
      if (f.estilo.isConnected) f.estilo.remove();
    }
  }

  /* Desliga por um instante (para medir a página como ela é, sem o Modo Escuro) */
  function pausarFolha (f, pausar) {
    if (f.construida) f.construida.disabled = pausar;
    if (f.estilo && f.estilo.sheet) f.estilo.sheet.disabled = pausar;
  }

  /* O site pode trocar a lista de folhas construídas, ou montar o <head> depois: confere se as folhas continuam no lugar */
  function conferirNoLugar (f) {
    if (!f.presa) return;
    if (f.construida) adotar(f, true);
    else prenderEstilo(f);
  }

  const folhaBase = novaFolha('modo-escuro-css');
  const folhaPinos = novaFolha('modo-escuro-pinos');

  /* ------------------------------------------------------------ regras do site, com as cores trocadas */

  const PAPEL_DA_PROPRIEDADE = new Map([
    ['background-color', 'fundo'], ['background-image', 'gradiente'],
    ['color', 'texto'], ['-webkit-text-fill-color', 'texto'], ['caret-color', 'texto'], ['text-decoration-color', 'texto'],
    ['border-top-color', 'borda'], ['border-right-color', 'borda'], ['border-bottom-color', 'borda'], ['border-left-color', 'borda'],
    ['border-block-start-color', 'borda'], ['border-block-end-color', 'borda'],
    ['border-inline-start-color', 'borda'], ['border-inline-end-color', 'borda'],
    ['outline-color', 'borda'], ['column-rule-color', 'borda'],
    ['fill', 'svg'], ['stroke', 'svg']
  ]);

  /* Quando o site escreve "background: var(--x)", só o atalho guarda o texto; as propriedades de dentro ficam vazias */
  const ATALHOS = {
    'background-color': ['background'], 'background-image': ['background'],
    'border-top-color': ['border-top', 'border-color', 'border'], 'border-right-color': ['border-right', 'border-color', 'border'],
    'border-bottom-color': ['border-bottom', 'border-color', 'border'], 'border-left-color': ['border-left', 'border-color', 'border'],
    'outline-color': ['outline'], 'text-decoration-color': ['text-decoration']
  };

  /* Folhas dos outros scripts deste projeto: ficam como estão */
  const FOLHAS_DOS_SCRIPTS = /^(modo-escuro|trocar-fontes|controle-de-video|modo-teatro|busca-de-palavras|monkeytype|youtube-script|reddit-limpo|mega-limpo|gemini-limpo|x-alternavel|x-sempre|x-tela-cheia)/;

  const VARIAVEL = /var\(\s*(--[\w-]+)/g;
  const temCSSLayer = typeof CSSLayerBlockRule !== 'undefined';
  const temCSSContainer = typeof CSSContainerRule !== 'undefined';
  let folhasIlegiveis = 0;
  let contagemDasFolhas = new Map(); /* folha → número de regras na última leitura */

  function trocarValor (valor, papel) {
    if (papel === 'gradiente') return trocarGradiente(valor);
    const c = lerCor(valor);
    if (!c) return null;
    const t = trocarCor(c, papel);
    return t ? escreverCor(t) : null;
  }

  /*
   * Lê as folhas de estilo do site e devolve as mesmas regras, só com as
   * cores trocadas (e só as declarações de cor). As regras ficam dentro das
   * mesmas condições (@media, @supports, @container) e das mesmas camadas
   * (@layer), para a ordem do site não mudar. Variáveis com cor (--fundo:
   * #fff) são trocadas pelo papel em que o site as usa (fundo, texto,
   * borda); usadas em papéis que se contradizem, ficam como estão, e os
   * elementos são conferidos um por um.
   */
  /*
   * Folhas já lidas ficam guardadas com o resultado (as regras com as cores
   * trocadas). Pense num tradutor que guarda as páginas já traduzidas: quando
   * o site acrescenta uma folha nova, só ela é lida, em vez de todas de novo.
   * Em sites grandes (o YouTube tem mais de 20 mil regras), reler tudo a cada
   * folha nova custava uns 50 ms por vez, uma travadinha visível. Uma folha
   * cujo número de regras mudou, ou cuja condição (media) mudou, é lida de novo.
   */
  let folhasLidas = new WeakMap();

  function lerFolha (folha, abreFolha, fechaFolha) {
    const lida = { saida: [], definicoes: [], usos: [], apelidos: [], ilegiveis: 0 };

    const anotarVariaveis = (texto, papel) => {
      for (const m of texto.matchAll(VARIAVEL)) lida.usos.push([m[1], papel === 'gradiente' ? 'fundo' : papel]);
    };

    function regraDeEstilo (r, abre, fecha) {
      const st = r.style;
      let decl = '';
      for (let k = 0; k < st.length; k++) {
        const nome = st[k];
        if (nome.startsWith('--')) {
          const v = st.getPropertyValue(nome).trim();
          const apelido = /^var\(\s*(--[\w-]+)\s*\)$/.exec(v);
          if (apelido) lida.apelidos.push([nome, apelido[1]]);
          else if (v.length < 40 && lerCor(v)) {
            lida.definicoes.push({ abre: abre + r.selectorText + '{', fecha: '}' + fecha, nome, valor: v, imp: st.getPropertyPriority(nome), pos: lida.saida.length });
            lida.saida.push('');
          }
          continue;
        }
        const papel = PAPEL_DA_PROPRIEDADE.get(nome);
        if (!papel) continue;
        const v = st.getPropertyValue(nome);
        if (!v) {
          for (const atalho of (ATALHOS[nome] || [])) {
            const va = st.getPropertyValue(atalho);
            if (va && va.includes('var(')) { anotarVariaveis(va, papel); break; }
          }
          continue;
        }
        if (v.includes('var(')) { anotarVariaveis(v, papel); continue; }
        const novo = trocarValor(v, papel);
        if (novo) decl += nome + ':' + novo + (st.getPropertyPriority(nome) ? ' !important' : '') + ';';
      }
      if (decl) lida.saida.push(abre + r.selectorText + '{' + decl + '}' + fecha);
    }

    function percorrer (lista, abre, fecha, fundura) {
      if (!lista || fundura > 10) return;
      for (let i = 0; i < lista.length; i++) {
        const r = lista[i];
        try {
          if (r instanceof CSSStyleRule) {
            regraDeEstilo(r, abre, fecha);
            if (r.cssRules && r.cssRules.length) percorrer(r.cssRules, abre + r.selectorText + '{', '}' + fecha, fundura + 1);
          } else if (r instanceof CSSMediaRule) {
            percorrer(r.cssRules, abre + '@media ' + r.media.mediaText + '{', '}' + fecha, fundura + 1);
          } else if (r instanceof CSSSupportsRule) {
            percorrer(r.cssRules, abre + '@supports ' + r.conditionText + '{', '}' + fecha, fundura + 1);
          } else if (temCSSLayer && r instanceof CSSLayerBlockRule) {
            /* Camada sem nome: não dá para pôr regras nela; os elementos são conferidos um por um */
            if (r.name) percorrer(r.cssRules, abre + '@layer ' + r.name + '{', '}' + fecha, fundura + 1);
          } else if (temCSSContainer && r instanceof CSSContainerRule) {
            percorrer(r.cssRules, abre + '@container ' + r.conditionText + '{', '}' + fecha, fundura + 1);
          } else if (r instanceof CSSImportRule) {
            if (r.layerName === '') continue;
            let a = abre;
            let f = fecha;
            const media = r.media && r.media.mediaText;
            if (media && media !== 'all') { a += '@media ' + media + '{'; f = '}' + f; }
            if (r.layerName) { a += '@layer ' + r.layerName + '{'; f = '}' + f; }
            let regras = null;
            try { regras = r.styleSheet && r.styleSheet.cssRules; } catch (err) { lida.ilegiveis++; }
            percorrer(regras, a, f, fundura + 1);
          }
        } catch (err) {
          log('regra pulada', err);
        }
      }
    }

    percorrer(folha.cssRules, abreFolha, fechaFolha, 0);
    return lida;
  }

  /*
   * Lê as folhas de estilo do site e devolve as mesmas regras, só com as
   * cores trocadas (e só as declarações de cor). As regras ficam dentro das
   * mesmas condições (@media, @supports, @container) e das mesmas camadas
   * (@layer), para a ordem do site não mudar. Variáveis com cor (--fundo:
   * #fff) são trocadas pelo papel em que o site as usa (fundo, texto,
   * borda); usadas em papéis que se contradizem, ficam como estão, e os
   * elementos são conferidos um por um.
   */
  function reescreverFolhas () {
    const lidas = [];
    folhasIlegiveis = 0;
    contagemDasFolhas = new Map();

    for (const folha of Array.from(document.styleSheets)) {
      const dono = folha.ownerNode;
      if (dono && dono.id && FOLHAS_DOS_SCRIPTS.test(dono.id)) continue;
      if (folha.disabled) continue;
      let regras;
      try {
        regras = folha.cssRules;
      } catch (err) {
        folhasIlegiveis++;
        continue;
      }
      if (!regras) continue;
      contagemDasFolhas.set(folha, regras.length);
      const media = (folha.media && folha.media.mediaText) || '';
      let lida = folhasLidas.get(folha);
      if (!lida || lida.n !== regras.length || lida.media !== media) {
        const comMedia = media && media !== 'all';
        lida = lerFolha(folha, comMedia ? '@media ' + media + '{' : '', comMedia ? '}' : '');
        lida.n = regras.length;
        lida.media = media;
        folhasLidas.set(folha, lida);
      }
      folhasIlegiveis += lida.ilegiveis;
      lidas.push(lida);
    }

    /* Papéis de cada variável, somados de todas as folhas */
    const papeis = new Map();
    for (const lida of lidas) {
      for (const [nome, papel] of lida.usos) {
        let s = papeis.get(nome);
        if (!s) papeis.set(nome, (s = new Set()));
        s.add(papel);
      }
    }

    /* --a: var(--b): --b ganha os papéis de --a */
    for (let volta = 0; volta < 3; volta++) {
      for (const lida of lidas) {
        for (const [a, b] of lida.apelidos) {
          const pa = papeis.get(a);
          if (!pa) continue;
          let pb = papeis.get(b);
          if (!pb) papeis.set(b, (pb = new Set()));
          pa.forEach((p) => pb.add(p));
        }
      }
    }

    const papelUnico = (s) => {
      if (!s) return null;
      if (s.has('fundo')) return s.has('texto') || s.has('svg') ? null : 'fundo';
      if (s.has('texto')) return 'texto';
      if (s.has('svg')) return 'svg';
      if (s.has('borda')) return 'borda';
      return null;
    };

    const saida = [];
    for (const lida of lidas) {
      if (!lida.definicoes.length) {
        for (const r of lida.saida) if (r) saida.push(r);
        continue;
      }
      const pedacos = lida.saida.slice();
      for (const d of lida.definicoes) {
        const papel = papelUnico(papeis.get(d.nome));
        if (!papel) continue;
        const novo = trocarValor(d.valor, papel);
        if (novo) pedacos[d.pos] = d.abre + d.nome + ':' + novo + (d.imp ? ' !important' : '') + ';' + d.fecha;
      }
      for (const r of pedacos) if (r) saida.push(r);
    }
    return saida.join('\n');
  }

  /* As folhas do site mudaram desde a última leitura? (sites que acrescentam regras por JavaScript, sem mexer no HTML) */
  function folhasMudaram () {
    const atuais = Array.from(document.styleSheets).filter((f) => {
      const dono = f.ownerNode;
      return !(dono && dono.id && FOLHAS_DOS_SCRIPTS.test(dono.id)) && !f.disabled;
    });
    let legiveis = 0;
    for (const f of atuais) {
      let n;
      try { n = f.cssRules.length; } catch (err) { continue; }
      legiveis++;
      if (contagemDasFolhas.get(f) !== n) return true;
    }
    return legiveis !== contagemDasFolhas.size;
  }

  /* Tema escuro da página: barras de rolagem e campos do navegador escuros, e o fundo da página como no Chrome */
  function cssDaBase () {
    const fundo = escreverCor(inverterClaridade({ r: 255, g: 255, b: 255, a: 1 }));
    produzidas.add('fundo|' + chaveCor(lerCor(fundo)));
    return ':root{color-scheme:dark !important}\n' +
      ':where(html){background-color:' + fundo + '}\n' +
      '[data-modo-escuro-imagem]{filter:invert(1) hue-rotate(180deg) !important}\n';
  }

  let ultimaReescrita = 0;
  let reescritaPedida = 0;

  function montarBase () {
    const inicio = performance.now();
    const css = cssDaBase() + reescreverFolhas();
    definirFolha(folhaBase, css);
    ultimaReescrita = performance.now();
    log('folhas reescritas em ' + (ultimaReescrita - inicio).toFixed(1) + ' ms (' + css.length + ' caracteres; folhas ilegíveis: ' + folhasIlegiveis + ')');
  }

  /* Reescreve no máximo uma vez a cada 250 ms (a página pode acrescentar dezenas de folhas ao abrir) */
  function pedirReescrita () {
    if (modo !== 'escurecer' || reescritaPedida) return;
    const espera = Math.max(0, 250 - (performance.now() - ultimaReescrita));
    reescritaPedida = setTimeout(() => {
      reescritaPedida = 0;
      if (modo !== 'escurecer') return;
      /*
       * Escurecimento provisório (site ainda desconhecido) num site que avisa
       * ter tema escuro próprio (color-scheme: dark, com o sistema escuro): o
       * site vai aparecer escuro sozinho. Para antes de reescrever as folhas
       * dele, que em sites grandes custa dezenas de milissegundos à toa.
       */
      if (provisorio && !aparencia && siteTemTemaEscuroSemOScript()) {
        provisorio = false;
        log('site avisa que tem tema escuro: escurecimento provisório parado');
        aplicarModo('parado');
        return;
      }
      montarBase();
      pedirConferenciaGeral();
    }, espera);
  }

  /* ------------------------------------------------------------ conferência elemento por elemento */

  /*
   * Cores que as regras reescritas não alcançam (folhas de outros endereços,
   * estilos escritos no próprio elemento, camadas sem nome, variáveis com
   * papéis misturados): o script lê a cor calculada de cada elemento e, se
   * ela ainda estiver "errada" (fundo claro, texto escuro), prende a cor nova
   * nele com um atributo (data-modo-escuro="n") e uma regra na folha dos
   * pinos. Pense num fiscal que passa depois do pintor, olhando parede por
   * parede. Lê tudo de um lote primeiro e só depois marca, para o navegador
   * não recalcular o estilo a cada elemento.
   */
  const ATRIBUTO = 'data-modo-escuro';
  const ATRIBUTO_IMAGEM = 'data-modo-escuro-imagem';
  let fichas = new Map(); /* declarações → número da regra */

  function ficha (declaracoes) {
    let n = fichas.get(declaracoes);
    if (n === undefined) {
      n = String(fichas.size + 1);
      fichas.set(declaracoes, n);
      acrescentarRegra(folhaPinos, '[' + ATRIBUTO + '="' + n + '"]{' + declaracoes + '}');
    }
    return n;
  }

  /* Avisos e painéis dos scripts deste projeto: ficam como estão */
  const INTERFACES_DOS_SCRIPTS = new Set([
    'modo-escuro-aviso', 'trocar-fontes-aviso', 'controle-de-video-aviso', 'controle-de-video-progresso', 'modo-teatro-aviso',
    'modo-teatro-camada', 'mega-aviso', 'reddit-aviso', 'busca-de-palavras-aviso', 'busca-de-palavras-painel', 'monkeytype-ultimo-teste'
  ]);
  const PULAR = new Set(['SCRIPT', 'STYLE', 'LINK', 'META', 'TITLE', 'HEAD', 'NOSCRIPT', 'TEMPLATE', 'BR', 'WBR', 'IFRAME', 'VIDEO', 'AUDIO', 'CANVAS', 'EMBED', 'OBJECT', 'SOURCE', 'TRACK', 'PICTURE']);
  const FORMAS_SVG = new Set(['path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'text', 'tspan', 'textPath', 'use']);
  const CONTROLES = new Set(['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON']);
  const LADOS = [
    ['borderTopStyle', 'borderTopWidth', 'borderTopColor', 'border-top-color'],
    ['borderRightStyle', 'borderRightWidth', 'borderRightColor', 'border-right-color'],
    ['borderBottomStyle', 'borderBottomWidth', 'borderBottomColor', 'border-bottom-color'],
    ['borderLeftStyle', 'borderLeftWidth', 'borderLeftColor', 'border-left-color']
  ];

  const filtroDosElementos = {
    acceptNode: (el) => {
      if (PULAR.has(el.tagName)) return NodeFilter.FILTER_REJECT;
      if (el.id && INTERFACES_DOS_SCRIPTS.has(el.id)) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    }
  };

  function dentroDeInterface (el) {
    for (let e = el; e; e = e.parentElement) {
      if (e.id && INTERFACES_DOS_SCRIPTS.has(e.id)) return true;
    }
    return false;
  }

  /* Junta "raiz" e os elementos de dentro dela (pulando scripts, mídia e as interfaces dos scripts) */
  function juntar (raiz, destino, limite) {
    if (!raiz || raiz.nodeType !== 1) return;
    if (PULAR.has(raiz.tagName) || dentroDeInterface(raiz)) return;
    destino.push(raiz);
    const andador = document.createTreeWalker(raiz, NodeFilter.SHOW_ELEMENT, filtroDosElementos);
    let el;
    let n = 0;
    while ((el = andador.nextNode())) {
      destino.push(el);
      if (limite && ++n >= limite) break;
    }
  }

  function temTextoProprio (el) {
    if (CONTROLES.has(el.tagName) || !el.firstChild) return true; /* elemento vazio: pode mostrar um ícone de fonte (::before) */
    for (let n = el.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3 && n.data.trim()) return true;
    }
    return false;
  }

  /* Que cores deste elemento precisam ser presas? Devolve as declarações ('' = nenhuma) */
  function declaracoesDo (el, cs) {
    let d = '';
    const corTexto = (papel) => {
      if (!temTextoProprio(el)) return;
      const c = lerCor(cs.color);
      if (c && c.a > 0 && !foiProduzida(c, papel)) {
        const t = trocarCor(c, papel);
        if (t) d += 'color:' + escreverCor(t) + ' !important;';
      }
    };
    if (modo === 'so-texto') {
      corTexto('soTexto');
      return d;
    }
    if (el instanceof SVGElement) {
      if (FORMAS_SVG.has(el.tagName)) {
        const original = coresOriginais.get(el);
        if (original !== undefined) return original;
        for (const prop of ['fill', 'stroke']) {
          const c = lerCor(cs[prop]);
          if (c && c.a > 0 && !foiProduzida(c, 'svg')) {
            const t = trocarCor(c, 'svg');
            if (t) d += prop + ':' + escreverCor(t) + ' !important;';
          }
        }
      }
      return d;
    }
    const f = lerCor(cs.backgroundColor);
    if (f && f.a > 0 && !foiProduzida(f, 'fundo')) {
      const t = trocarCor(f, 'fundo');
      if (t) d += 'background-color:' + escreverCor(t) + ' !important;';
    }
    const bi = cs.backgroundImage;
    if (bi && bi !== 'none' && !produzidas.has(bi)) {
      const t = trocarGradiente(bi);
      if (t) d += 'background-image:' + t + ' !important;';
    }
    if (cs.borderStyle !== 'none') {
      for (const [estilo, largura, cor, prop] of LADOS) {
        if (cs[estilo] === 'none' || !(parseFloat(cs[largura]) > 0)) continue;
        const c = lerCor(cs[cor]);
        if (c && c.a > 0 && !foiProduzida(c, 'borda')) {
          const t = trocarCor(c, 'borda');
          if (t) d += prop + ':' + escreverCor(t) + ' !important;';
        }
      }
    }
    corTexto('texto');
    return d;
  }

  let fila = [];          /* elementos esperando a conferência */
  let filaRefazer = new Set(); /* elementos que o site mudou (classe ou estilo): solta o pino e confere de novo */
  let conferenciaPedida = 0;
  let conferirTudoPedido = false;
  const ORCAMENTO_MS = 8; /* tempo máximo de cada rodada de conferência; o resto fica para o próximo quadro */

  function pedirConferencia () {
    if (!conferenciaPedida && modo !== 'parado') conferenciaPedida = requestAnimationFrame(conferir);
  }

  function pedirConferenciaGeral () {
    conferirTudoPedido = true;
    pedirConferencia();
  }

  function conferir () {
    conferenciaPedida = 0;
    if (modo === 'parado') { fila = []; filaRefazer.clear(); return; }
    const inicio = performance.now();
    if (conferirTudoPedido) {
      conferirTudoPedido = false;
      fila = [];
      juntar(document.documentElement, fila, 0);
    }
    if (filaRefazer.size) {
      /* Solta os pinos de uma vez (um recálculo só) e confere de novo esses elementos */
      filaRefazer.forEach((el) => { if (el.hasAttribute(ATRIBUTO)) el.removeAttribute(ATRIBUTO); fila.push(el); });
      filaRefazer.clear();
    }
    let total = 0;
    while (fila.length) {
      const lote = fila.splice(0, 400);
      const marcar = [];
      if (OPCOES.manterDesenhosComFundo && modo === 'escurecer') examinarDesenhos(lote);
      for (const el of lote) {
        if (!el.isConnected) continue;
        let cs;
        try { cs = getComputedStyle(el); } catch (err) { continue; }
        const d = declaracoesDo(el, cs);
        const atual = el.getAttribute(ATRIBUTO);
        if (d) {
          /* Já preso: soma as declarações novas às que ele tinha (o site pode ter mudado só uma cor) */
          const n = ficha(atual && fichasAoContrario().has(atual) ? juntarDeclaracoes(fichasAoContrario().get(atual), d) : d);
          if (n !== atual) marcar.push([el, n]);
        }
        if (OPCOES.escurecerIcones && modo === 'escurecer' && el.tagName === 'IMG') imagens.push(el);
      }
      marcar.forEach(([el, n]) => el.setAttribute(ATRIBUTO, n));
      total += lote.length;
      if (performance.now() - inicio > ORCAMENTO_MS) break;
    }
    if (imagens.length) pedirImagens();
    if (fila.length) pedirConferencia();
    if (OPCOES.diagnostico && total > 300) log('conferidos ' + total + ' elementos em ' + (performance.now() - inicio).toFixed(1) + ' ms; faltam ' + fila.length);
  }

  let mapaAoContrario = null;
  function fichasAoContrario () {
    if (!mapaAoContrario || mapaAoContrario.size !== fichas.size) {
      mapaAoContrario = new Map();
      fichas.forEach((n, d) => mapaAoContrario.set(n, d));
    }
    return mapaAoContrario;
  }

  /* Junta duas listas de declarações; a nova vence quando as duas mexem na mesma propriedade */
  function juntarDeclaracoes (velhas, novas) {
    const mapa = new Map();
    for (const lista of [velhas, novas]) {
      lista.split(';').forEach((d) => {
        const i = d.indexOf(':');
        if (i > 0) mapa.set(d.slice(0, i), d);
      });
    }
    return Array.from(mapa.values()).join(';') + ';';
  }

  /* ------------------------------------------------------------ desenhos com fundo próprio */

  /*
   * Um QR code em SVG costuma ser um quadrado branco com quadradinhos pretos
   * por cima. A regra dos desenhos (traço escuro → claro) clareava os
   * quadradinhos e deixava o fundo branco: tudo branco. Pense num quadro
   * pendurado na parede: o pintor repinta a parede, mas não o quadro. O
   * script examina cada desenho uma vez, com as folhas dele desligadas por
   * um instante (sem pintar nada na tela): se a forma de baixo (a primeira
   * pintada) é clara e há formas escuras por cima, o desenho tem fundo
   * próprio e todas as formas dele ficam presas às cores originais. Não
   * mede tamanhos, e por isso vale também para desenhos ainda escondidos
   * (um QR code gerado numa janela que só aparece depois). Desligar as
   * folhas custa um recálculo da página: por isso só os desenhos cuja forma
   * de baixo já é clara (o script nunca escurece desenhos) passam por ele;
   * os ícones comuns ficam de fora.
   */
  const desenhosExaminados = new WeakSet(); /* <svg> já examinados */
  const coresOriginais = new WeakMap();     /* forma → declarações com as cores originais ('' = nenhuma) */
  const SELETOR_FORMAS = Array.from(FORMAS_SVG).join(',');

  function examinarDesenhos (lote) {
    let raizes = null;
    for (const el of lote) {
      if (!(el instanceof SVGElement) || !FORMAS_SVG.has(el.tagName)) continue;
      let raiz = el.ownerSVGElement;
      if (!raiz) continue;
      while (raiz.ownerSVGElement) raiz = raiz.ownerSVGElement; /* svg dentro de svg: vale o de fora */
      if (desenhosExaminados.has(raiz) || !raiz.isConnected) continue;
      desenhosExaminados.add(raiz);
      if (!comecaClaro(raiz)) continue;
      (raizes || (raizes = [])).push(raiz);
    }
    if (!raizes) return;
    /* Desliga as folhas do script por um instante, para ler as cores do site */
    pausarFolha(folhaBase, true);
    pausarFolha(folhaPinos, true);
    try {
      for (const raiz of raizes) {
        try { examinarDesenho(raiz); } catch (err) { log('desenho pulado', err); }
      }
    } finally {
      pausarFolha(folhaBase, false);
      pausarFolha(folhaPinos, false);
    }
  }

  /* Formas na ordem em que são pintadas; a primeira com preenchimento é o fundo do desenho */
  function primeiraPreenchida (formas) {
    for (const forma of formas) {
      const c = lerCor(getComputedStyle(forma).fill);
      if (c && c.a > 0) return c;
    }
    return null;
  }

  function comecaClaro (raiz) {
    const formas = raiz.querySelectorAll(SELETOR_FORMAS);
    if (formas.length < 2 || formas.length > 5000) return false;
    const c = primeiraPreenchida(formas);
    return !!c && c.a >= 0.5 && brilho(c) > LIMIAR_FUNDO;
  }

  function examinarDesenho (raiz) {
    const formas = raiz.querySelectorAll(SELETOR_FORMAS);
    if (formas.length < 2 || formas.length > 5000) return;
    const fundo = primeiraPreenchida(formas);
    if (!fundo || fundo.a < 0.5 || brilho(fundo) <= LIMIAR_FUNDO) return;
    let tracoEscuro = false;
    const lidas = [];
    for (const forma of formas) {
      const cs = getComputedStyle(forma);
      let d = '';
      for (const prop of ['fill', 'stroke']) {
        const c = lerCor(cs[prop]);
        if (!c || c.a === 0) continue;
        d += prop + ':' + escreverCor(c) + ' !important;';
        if (c.a < 0.5) continue;
        if (brilho(c) < LIMIAR_TEXTO) tracoEscuro = true;
      }
      lidas.push([forma, d]);
    }
    if (!tracoEscuro) return;
    lidas.forEach(([forma, d]) => coresOriginais.set(forma, d));
    log('desenho com fundo próprio mantido', raiz);
  }

  /* ------------------------------------------------------------ ícones em imagens */

  /*
   * Como o Chrome, o script inverte só as imagens que parecem ícones ou
   * desenhos simples: poucas cores, quase nada colorido e, ou traço escuro
   * sobre fundo transparente (um logotipo preto, que sumiria no fundo
   * escuro), ou traço escuro sobre fundo branco (um diagrama). Fotos e
   * desenhos coloridos ficam como estão. A imagem é reduzida para 32 × 32
   * pontos e examinada num quadro de desenho escondido. Imagens de outros
   * endereços não podem ser lidas pelo script (o navegador bloqueia) e
   * ficam como estão.
   */
  let imagens = [];
  let imagensPedidas = 0;
  const examinadas = new WeakSet();
  let quadroDeExame = null;

  function pedirImagens () {
    if (!imagensPedidas) imagensPedidas = setTimeout(examinarImagens, 50);
  }

  function examinarImagens () {
    imagensPedidas = 0;
    if (modo !== 'escurecer') { imagens = []; return; }
    const inicio = performance.now();
    while (imagens.length && performance.now() - inicio < ORCAMENTO_MS) {
      const img = imagens.shift();
      if (examinadas.has(img) || !img.isConnected) continue;
      if (!img.complete || !img.naturalWidth) {
        img.addEventListener('load', () => { imagens.push(img); pedirImagens(); }, { once: true });
        continue;
      }
      examinadas.add(img);
      if (pareceIcone(img)) img.setAttribute(ATRIBUTO_IMAGEM, '');
    }
    if (imagens.length) pedirImagens();
  }

  function pareceIcone (img) {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (!w || !h || w * h > 4000 * 4000) return false;
    /* Imagem grande na tela: é foto ou ilustração, não ícone */
    if (img.clientWidth * img.clientHeight > 700 * 700) return false;
    const lado = 32;
    const escala = Math.min(1, lado / Math.max(w, h));
    const cw = Math.max(1, Math.round(w * escala));
    const ch = Math.max(1, Math.round(h * escala));
    if (!quadroDeExame) quadroDeExame = document.createElement('canvas');
    quadroDeExame.width = cw;
    quadroDeExame.height = ch;
    let dados;
    try {
      const ctx = quadroDeExame.getContext('2d', { willReadFrequently: true });
      ctx.clearRect(0, 0, cw, ch);
      ctx.drawImage(img, 0, 0, cw, ch);
      dados = ctx.getImageData(0, 0, cw, ch).data;
    } catch (err) {
      return false; /* imagem de outro endereço: o navegador não deixa ler */
    }
    let transparentes = 0;
    let opacos = 0;
    let coloridos = 0;
    let claros = 0;
    let somaBrilho = 0;
    const baldes = new Set();
    for (let i = 0; i < dados.length; i += 4) {
      const r = dados[i];
      const g = dados[i + 1];
      const b = dados[i + 2];
      if (dados[i + 3] < 64) { transparentes++; continue; }
      opacos++;
      const br = (r * 299 + g * 587 + b * 114) / 1000;
      somaBrilho += br;
      if (br > 200) claros++;
      if (Math.max(r, g, b) - Math.min(r, g, b) > 40) coloridos++;
      baldes.add((r >> 4) << 8 | (g >> 4) << 4 | (b >> 4));
    }
    const total = transparentes + opacos;
    if (!opacos || coloridos / opacos > 0.1 || baldes.size > 40) return false;
    const fracaoTransparente = transparentes / total;
    const brilhoMedio = somaBrilho / opacos;
    if (fracaoTransparente >= 0.1) return brilhoMedio < 110;   /* traço escuro sobre fundo transparente */
    return claros / opacos >= 0.6 && claros < opacos;            /* traço escuro sobre fundo branco */
  }

  /* ------------------------------------------------------------ o site já é escuro? */

  /*
   * Antes de escurecer, o script olha a página como ela é, com as folhas
   * dele desligadas por um instante (sem pintar nada na tela). Três pistas:
   *   1. fundo: a cor que aparece em 25 pontos da tela, de cima para baixo
   *      na pilha de elementos (fotos e vídeos não contam);
   *   2. texto: a cor de uma amostra de até 300 trechos de texto;
   *   3. o site avisa que tem tema escuro próprio (color-scheme: dark).
   * O fundo pesa mais, o texto desempata, e o aviso do site soma um pouco.
   * Devolve 'escuro', 'claro' ou null (a página ainda está vazia).
   */
  const MIDIA = new Set(['IMG', 'VIDEO', 'CANVAS', 'IFRAME', 'EMBED', 'OBJECT', 'PICTURE']);

  function sistemaEscuro () {
    try { return matchMedia('(prefers-color-scheme: dark)').matches; } catch (err) { return false; }
  }

  /* O site diz que tem tema escuro (color-scheme no <html> ou na etiqueta <meta name="color-scheme">)? */
  function siteTemTemaEscuro () {
    let esquema = '';
    try { esquema = getComputedStyle(document.documentElement).colorScheme || ''; } catch (err) { /* nada */ }
    if (!esquema || esquema === 'normal') {
      const meta = document.querySelector('meta[name="color-scheme"]');
      esquema = meta ? (meta.getAttribute('content') || '') : '';
    }
    if (!/dark/.test(esquema)) return false;
    return !/light/.test(esquema) || sistemaEscuro();
  }

  const OPACIDADE_MINIMA = 0.8; /* camadas mais transparentes que isso não contam como fundo */

  /* O mesmo, com a folha do script desligada por um instante (ela mesma declara color-scheme: dark) */
  function siteTemTemaEscuroSemOScript () {
    pausarFolha(folhaBase, true);
    try { return siteTemTemaEscuro(); } finally { pausarFolha(folhaBase, false); }
  }

  /* Cor do fundo que aparece num ponto da tela (null = foto, vídeo ou imagem de fundo) */
  function fundoNoPonto (x, y, temaDoSite) {
    let pilha;
    try { pilha = document.elementsFromPoint(x, y); } catch (err) { return null; }
    for (const el of pilha) {
      if (el.id && INTERFACES_DOS_SCRIPTS.has(el.id)) continue;
      if (MIDIA.has(el.tagName)) return null;
      const cs = getComputedStyle(el);
      const opacidade = parseFloat(cs.opacity);
      if (cs.visibility === 'hidden' || opacidade < 0.1) continue;
      /*
       * Camada translúcida (o véu cinza atrás de uma janela de aviso, com
       * opacidade 0,5): não é a cor do site, é uma película por cima dele.
       * Fica de fora, e vale a camada de baixo. Sem isso, abrir uma janela
       * de aviso num site claro fazia o script achar que o site tinha
       * ficado escuro, e o escurecimento saía.
       */
      const opaca = (c) => c && c.a * opacidade >= OPACIDADE_MINIMA;
      const bi = cs.backgroundImage;
      if (bi && bi !== 'none') {
        if (/url\(/.test(bi)) { if (opacidade >= OPACIDADE_MINIMA) return null; continue; }
        const primeira = (bi.match(COR_NO_TEXTO) || []).map(lerCor).find(opaca);
        if (primeira) return primeira;
      }
      const c = lerCor(cs.backgroundColor);
      if (opaca(c)) return c;
    }
    /*
     * Nada pintado: aparece o fundo da própria janela. Ele tem a cor do <html>
     * ou, se o <html> não tiver cor, a do <body> (mesmo abaixo do fim do
     * <body>); sem nenhuma das duas, é escuro só quando o site usa o tema
     * escuro do navegador.
     */
    for (const el of [document.documentElement, document.body]) {
      const c = el && lerCor(getComputedStyle(el).backgroundColor);
      if (c && c.a >= 0.5) return c;
    }
    return temaDoSite ? { r: 18, g: 18, b: 18, a: 1 } : { r: 255, g: 255, b: 255, a: 1 };
  }

  function medirAparencia () {
    if (!document.body || !document.body.firstElementChild) return null;
    const W = window.innerWidth;
    const H = window.innerHeight;
    if (!W || !H) return null;
    const pausar = modo === 'escurecer';
    if (pausar) { pausarFolha(folhaBase, true); pausarFolha(folhaPinos, true); }
    try {
      const temaDoSite = siteTemTemaEscuro();
      let escuros = 0;
      let claros = 0;
      let pontos = 0;
      for (let i = 0; i < 5; i++) {
        for (let j = 0; j < 5; j++) {
          const c = fundoNoPonto(W * (0.1 + 0.2 * i), H * (0.1 + 0.2 * j), temaDoSite);
          if (c === null) continue;
          pontos++;
          /*
           * Fundo de tema escuro é quase preto (claridade LAB abaixo de 30:
           * #1e1e1e, #0d1117, #15202b). Uma faixa colorida de cor média (o azul
           * do topo do PyPI, por exemplo) não conta para nenhum lado.
           */
          const L = paraLab(c)[0];
          if (L < 30) escuros++;
          else if (L > 70) claros++;
        }
      }
      let textoClaro = 0;
      let textoEscuro = 0;
      const andador = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
        acceptNode: (t) => (t.data.trim().length > 1 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT)
      });
      let t;
      let n = 0;
      while ((t = andador.nextNode()) && n < 300) {
        const el = t.parentElement;
        if (!el || PULAR.has(el.tagName) || dentroDeInterface(el)) continue;
        n++;
        const c = lerCor(getComputedStyle(el).color);
        if (!c || c.a < 0.4) continue;
        const peso = Math.min(t.data.length, 200);
        const b = brilho(c);
        if (b > LIMIAR_TEXTO) textoClaro += peso;
        else if (b < 110) textoEscuro += peso;
      }
      const fundo = escuros + claros ? (escuros - claros) / Math.max(escuros + claros, 5) : 0;
      const texto = textoClaro + textoEscuro ? (textoClaro - textoEscuro) / (textoClaro + textoEscuro) : 0;
      let nota = 0.65 * fundo + 0.35 * texto + (temaDoSite ? 0.15 : 0);
      /* Tela só de fotos e vídeos, sem texto: trata como escura (o fundo é a própria mídia) */
      if (!(escuros + claros) && !(textoClaro + textoEscuro)) nota = temaDoSite || !pontos ? 1 : -0.01;
      const resposta = nota > 0 ? 'escuro' : 'claro';
      log('aparência: ' + resposta + ' (fundo ' + escuros + ' escuros e ' + claros + ' claros em ' + pontos + ' pontos; texto ' +
        Math.round(textoClaro) + ' claro / ' + Math.round(textoEscuro) + ' escuro; tema do site: ' + temaDoSite + '; nota ' + nota.toFixed(2) + ')');
      return resposta;
    } catch (err) {
      log('não consegui medir a aparência', err);
      return null;
    } finally {
      if (pausar) { pausarFolha(folhaBase, false); pausarFolha(folhaPinos, false); }
    }
  }

  /* ------------------------------------------------------------ modos */

  /*
   * Três modos:
   *   escurecer: o site é claro (ou você forçou com ⌥⇧D);
   *   so-texto:  o site já é escuro; só o texto neutro claro vai para a corDoTexto;
   *   parado:    nada (desligado no site, tema claro do sistema, ou site escuro sem a troca de cor).
   */
  let modo = 'parado';
  let escolha = 'auto';
  let aparencia = null;
  /* Quadro pequeno (anúncios, botões de outros sites): fica parado. Medido na hora, porque o quadro pode começar sem tamanho */
  const quadroPequeno = () => EM_IFRAME && (window.innerWidth < 200 || window.innerHeight < 100);

  function modoDesejado () {
    if (escolha === 'desligado' || quadroPequeno()) return 'parado';
    if (escolha === 'ligado') return 'escurecer';
    if (OPCOES.soComTemaEscuroDoSistema && !sistemaEscuro()) return 'parado';
    if (aparencia === 'claro') return 'escurecer';
    if (aparencia === 'escuro') return COR_TEXTO && OPCOES.corNosSitesJaEscuros ? 'so-texto' : 'parado';
    if (provisorio) return 'escurecer';
    return modo;
  }

  /*
   * Site ainda desconhecido: a página ficaria branca até o HTML terminar de
   * chegar (é quando o script confere se o site é claro). Pense num goleiro
   * que já sai do gol antes do chute, porque quase todo chute vem para o
   * mesmo lado: a maioria dos sites é clara, então a página já abre
   * escurecida. Se a conferência achar que o site é escuro, o escurecimento
   * sai (num site escuro, quase nada muda na tela, porque fundo escuro e
   * texto claro ficam como estão). Só na página principal: quadros de
   * outros sites podem ter fundo transparente de propósito.
   */
  let provisorio = false;

  /* Precisa medir a página? (não precisa quando a resposta não muda nada) */
  const precisaMedir = () => !(escolha === 'desligado' || escolha === 'ligado' || quadroPequeno() ||
    (OPCOES.soComTemaEscuroDoSistema && !sistemaEscuro()));

  function reavaliar () {
    if (precisaMedir()) {
      const ap = medirAparencia();
      if (ap) {
        aparencia = ap;
        guardarAparencia(ap);
      }
    }
    if (aparencia) provisorio = false;
    aplicarModo(modoDesejado());
  }

  let reavaliacaoPedida = 0;
  function pedirReavaliacao (espera) {
    if (reavaliacaoPedida) return;
    reavaliacaoPedida = setTimeout(() => { reavaliacaoPedida = 0; reavaliar(); }, espera === undefined ? 300 : espera);
  }

  function aplicarModo (novo) {
    if (novo === modo) return;
    desmontar();
    modo = novo;
    log('modo: ' + modo);
    if (modo === 'parado') return;
    if (modo === 'escurecer') montarBase();
    vigiar();
    if (document.body) pedirConferenciaGeral();
  }

  function desmontar () {
    pararDeVigiar();
    tirarFolha(folhaBase);
    tirarFolha(folhaPinos);
    if (reescritaPedida) { clearTimeout(reescritaPedida); reescritaPedida = 0; }
    if (conferenciaPedida) { cancelAnimationFrame(conferenciaPedida); conferenciaPedida = 0; }
    fila = [];
    filaRefazer.clear();
    imagens = [];
    fichas = new Map();
    mapaAoContrario = null;
    produzidas = new Set();
    trocasGuardadas = new Map();
    folhasLidas = new WeakMap(); /* os resultados guardados dependem das cores produzidas */
    try {
      document.querySelectorAll('[' + ATRIBUTO + '],[' + ATRIBUTO_IMAGEM + ']').forEach((el) => {
        el.removeAttribute(ATRIBUTO);
        el.removeAttribute(ATRIBUTO_IMAGEM);
      });
    } catch (err) { /* página sem DOM */ }
  }

  /* ------------------------------------------------------------ vigias */

  /*
   * Um vigia só (MutationObserver) para a página inteira:
   *   - elementos novos: entram na fila da conferência (só eles);
   *   - classe ou estilo mudados num elemento: ele é conferido de novo (com o
   *     site, um menu que abre muda de cor; até 300 elementos de dentro);
   *   - folhas de estilo novas, trocadas ou desligadas: as regras são
   *     reescritas (no máximo uma vez a cada 250 ms);
   *   - tema trocado pelo próprio site (classe ou atributo no <html> ou no
   *     <body>): a aparência é medida de novo.
   * Tudo fica para o próximo quadro (requestAnimationFrame).
   */
  const ATRIBUTOS_DE_TEMA = ['class', 'style', 'data-theme', 'data-color-mode', 'data-color-scheme', 'data-mode', 'data-bs-theme', 'theme', 'dark'];
  const ATRIBUTOS_VIGIADOS = ATRIBUTOS_DE_TEMA.concat(['media', 'disabled', 'rel']);
  let vigia = null;
  let ultimaConferenciaDeFolhas = 0;

  const ehFolha = (no) => no.nodeType === 1 && (no.tagName === 'STYLE' || (no.tagName === 'LINK' && /stylesheet/i.test(no.rel || ''))) &&
    !(no.id && FOLHAS_DOS_SCRIPTS.test(no.id));

  function vigiar () {
    if (vigia || typeof MutationObserver !== 'function') return;
    vigia = new MutationObserver(aoMudar);
    vigia.observe(document.documentElement || document, {
      childList: true, subtree: true, characterData: modo === 'escurecer', attributes: true, attributeFilter: ATRIBUTOS_VIGIADOS
    });
    if (modo === 'escurecer') document.addEventListener('load', aoCarregarAlgo, true);
  }

  function pararDeVigiar () {
    if (vigia) { vigia.disconnect(); vigia = null; }
    document.removeEventListener('load', aoCarregarAlgo, true);
  }

  /* Uma folha de estilo (<link>) terminou de carregar */
  function aoCarregarAlgo (event) {
    const alvo = event.target;
    if (alvo && alvo.tagName === 'LINK' && ehFolha(alvo)) pedirReescrita();
  }

  function aoMudar (registros) {
    if (modo === 'parado') return;
    let reescrever = false;
    let reavaliarTema = false;
    let algoNovo = false;
    for (const r of registros) {
      const alvo = r.target;
      if (r.type === 'childList') {
        if (alvo.nodeName === 'STYLE') { reescrever = true; continue; }
        for (const no of r.addedNodes) {
          if (no.nodeType !== 1) continue;
          if (ehFolha(no)) { reescrever = true; continue; }
          if (no.tagName === 'BODY') reavaliarTema = true;
          juntar(no, fila, 0);
          algoNovo = true;
        }
        for (const no of r.removedNodes) if (ehFolha(no)) reescrever = true;
      } else if (r.type === 'characterData') {
        if (alvo.parentNode && alvo.parentNode.nodeName === 'STYLE') reescrever = true;
      } else if (r.type === 'attributes') {
        if (ehFolha(alvo)) { reescrever = true; continue; }
        if ((alvo === document.documentElement || alvo === document.body) && ATRIBUTOS_DE_TEMA.includes(r.attributeName)) reavaliarTema = true;
        if (r.attributeName === 'class' || r.attributeName === 'style') {
          if (alvo.nodeType === 1 && !PULAR.has(alvo.tagName)) {
            filaRefazer.add(alvo);
            if (alvo.firstElementChild && r.attributeName === 'class') juntar(alvo, fila, 300);
            algoNovo = true;
          }
        }
      }
    }
    if (reescrever && modo === 'escurecer') pedirReescrita();
    if (reavaliarTema || reescrever) pedirReavaliacao();
    /* Regras acrescentadas por JavaScript (sem mexer no HTML): confere a contagem no máximo a cada 500 ms */
    if (algoNovo && modo === 'escurecer' && performance.now() - ultimaConferenciaDeFolhas > 500) {
      ultimaConferenciaDeFolhas = performance.now();
      if (folhasMudaram()) pedirReescrita();
    }
    if (algoNovo || filaRefazer.size) pedirConferencia();
  }

  /* ------------------------------------------------------------ quadros (iframes) */

  /*
   * Quando você liga ou desliga com ⌥⇧D, a página principal avisa os quadros
   * dela, e cada quadro avisa os quadros de dentro dele. A mensagem leva só
   * a escolha ('auto', 'ligado' ou 'desligado'). Cada quadro só aceita o
   * aviso do quadro de cima (a página que o contém).
   */
  function avisarQuadros () {
    for (let i = 0; i < window.frames.length; i++) {
      try {
        window.frames[i].postMessage({ [MENSAGEM]: true, escolha: escolha }, '*');
      } catch (err) { /* quadro fechado */ }
    }
  }

  if (EM_IFRAME) {
    window.addEventListener('message', (event) => {
      if (event.source !== window.parent) return;
      const dados = event.data;
      if (!dados || typeof dados !== 'object' || dados[MENSAGEM] !== true) return;
      const v = paraEscolha(dados.escolha);
      if (!v) return;
      escolha = v;
      reavaliar();
      avisarQuadros();
    });
  }
  /* ------------------------------------------------------------ utilidades */

  function isEditable (el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.isContentEditable) return true;
    const tag = el.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    return el.getAttribute('role') === 'textbox';
  }

  function fullscreenElement () {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }

  /* A página está invertida por um filtro no <html> (de outra extensão de tema escuro, por exemplo)? */
  function paginaInvertida () {
    try {
      return /invert\(/.test(getComputedStyle(document.documentElement).filter || '');
    } catch (err) {
      return false;
    }
  }

  /* ------------------------------------------------------------ aviso na tela */

  // Visual de videogame antigo (16 bits): moldura em degraus, setinha ▶ e
  // letras de pixels desenhadas pelo próprio script num canvas (um "quadro de
  // desenho"), sem baixar fonte nenhuma. Se o texto tiver um caractere fora do
  // alfabeto, ou não couber, o aviso usa a fonte monoespaçada do sistema.
  // Tela cheia: se o próprio vídeo (ou um iframe) estiver em tela cheia, o
  // aviso entra na camada de cima da página (popover); nos outros casos, vai
  // para dentro do elemento em tela cheia (ou do shadow DOM dele, quando
  // houver). Altura fixa de 40px (48px com a moldura). Com a página invertida por um
  // filtro no <html>, o aviso recebe o filtro inverso, para não sair com as cores trocadas.
  // Só há aviso ao religar o Modo Escuro com ⌥⇧D ("Script Ativado"); ao desligar, nada aparece.
  const DURACAO_AVISO = 1250;   // tempo do aviso na tela, em ms (1,25 s)
  /* Janela muito larga (monitor grande em tela cheia): o aviso inteiro fica 1,5 vez maior */
  const LARGURA_GRANDE = 2500;
  const fatorAviso = () => (OPCOES.avisoMaiorEmTelaGrande && window.innerWidth >= LARGURA_GRANDE ? 1.5 : 1);
  /* f = 1: 40px de altura (48px com a moldura); f = 1,5: 60px (72px com a moldura) */
  const DISTANCIA_DO_CANTO = 40; /* px do topo e da esquerda da janela até a moldura (também em tela grande; no player embutido, a área do player) */
  const estiloAviso = (f) => 'all:initial;position:fixed;top:' + DISTANCIA_DO_CANTO + 'px;left:' + DISTANCIA_DO_CANTO + 'px;margin:' + 4 * f + 'px;' +
    'z-index:2147483647;display:flex;align-items:center;gap:16px;box-sizing:border-box;height:' + 40 * f + 'px;max-width:calc(90vw - ' + 8 * f + 'px);' +
    'padding:' + 7 * f + 'px ' + 14 * f + 'px ' + 9 * f + 'px;border-radius:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;' +
    'font:600 ' + 14 * f + 'px/' + 24 * f + 'px ui-monospace,Menlo,monospace;pointer-events:none;';
  /* Moldura em degraus: quatro sombras sem desfoque, uma de cada lado, deixam os cantos recortados */
  const moldura = (cor, l) => 'box-shadow:0 -' + l + 'px 0 0 ' + cor + ',0 ' + l + 'px 0 0 ' + cor + ',-' + l + 'px 0 0 0 ' + cor + ',' + l + 'px 0 0 0 ' + cor + ';';
  /* Tema único dos avisos (desde 14/12/2026): fundo grafite, letras brancas e moldura cinza-clara,
   * iguais no tema claro e no escuro do sistema. O aviso fica sobre o vídeo ou a página, que podem ser
   * claros ou escuros em qualquer tema: o fundo escuro destaca o aviso nas cenas claras, e a moldura
   * clara, nas escuras. */
  const CORES_AVISO = { fundo: '#28282c', texto: '#ffffff', moldura: '#9a9a9a' };
  /* Texto do aviso: escondido para os leitores de tela quando o aviso é desenhado em pixels */
  const LEGENDA_OCULTA = 'all:initial;position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;pointer-events:none;';
  const LEGENDA_VISIVEL = 'all:initial;display:block;min-width:0;font:inherit;color:inherit;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none;';
  const SETINHA = '▶ ';

  /*
   * Texto desenhado no aviso: com usarIcones, cada parte (separada por " · ")
   * que tem ícone vira o ícone; as outras ficam como estão. A setinha só
   * aparece quando o aviso começa com texto. O " · " ganha um espaço fino de
   * cada lado. O texto por extenso continua sendo o que o leitor de tela lê.
   */
  const ICONE_DO_ESTADO = { 'Mudo': '🔇', 'Som': '🔊', 'Pausado': '⏸', 'Reproduzindo': '⏵', 'Tela Cheia': '⛶', 'Picture in Picture': '⧉' };
  const ICONE_DO_VALOR = [['Velocidade: ', '⏩ '], ['Avanço: ', '↻ '], ['Retrocesso: ', '↺ ']];
  const SEPARADOR_DESENHADO = ' \u2009·\u2009 ';

  function textoDesenhado (texto) {
    if (!OPCOES.usarIcones) return SETINHA + texto.split(' · ').join(SEPARADOR_DESENHADO);
    let comIcone = false;
    const partes = texto.split(' · ').map((parte, n) => {
      let nova = ICONE_DO_ESTADO[parte];
      if (!nova) {
        const par = ICONE_DO_VALOR.find(([nome]) => parte.startsWith(nome));
        if (par) nova = par[1] + parte.slice(par[0].length);
      }
      if (nova && n === 0) comIcone = true;
      return nova || parte;
    });
    return (comIcone ? '' : SETINHA) + partes.join(SEPARADOR_DESENHADO);
  }
  let aviso = null;
  let quadro = null; /* canvas com as letras de pixels */
  let legenda = null; /* texto do aviso (escondido, ou visível na fonte do sistema) */
  let desenhado = ''; /* texto, cor e largura do último desenho */
  let timerAviso = 0;

  /* --- alfabeto de pixels dos avisos */

  /*
   * Cada letra é desenhada numa grade: # é um pixel aceso e . é apagado; | separa
   * as linhas. A linha 0 é o topo das maiúsculas, a linha 6 é a base das letras
   * e as linhas 7 e 8 são as pernas (g, j, p, q, y) e a cedilha. As minúsculas
   * sem haste começam na linha 2. Cada pixel da grade ocupa 2 × 2 px na tela.
   * Os desenhos ficam guardados nesta função e só são montados quando o
   * primeiro aviso aparece: páginas sem nenhum aviso não os montam.
   */
  function desenhosDoAlfabeto () {
    const FONTE = {
      'A': '.###.|#...#|#...#|#####|#...#|#...#|#...#',
      'B': '####.|#...#|#...#|####.|#...#|#...#|####.',
      'C': '.###.|#...#|#....|#....|#....|#...#|.###.',
      'Ç': '.###.|#...#|#....|#....|#....|#...#|.###.|..#..|.##..',
      'D': '####.|#...#|#...#|#...#|#...#|#...#|####.',
      'E': '#####|#....|#....|####.|#....|#....|#####',
      'F': '#####|#....|#....|####.|#....|#....|#....',
      'G': '.###.|#...#|#....|#.###|#...#|#...#|.####',
      'H': '#...#|#...#|#...#|#####|#...#|#...#|#...#',
      'I': '###|.#.|.#.|.#.|.#.|.#.|###',
      'J': '..###|...#.|...#.|...#.|#..#.|#..#.|.##..',
      'K': '#...#|#..#.|#.#..|##...|#.#..|#..#.|#...#',
      'L': '#....|#....|#....|#....|#....|#....|#####',
      'M': '#...#|##.##|#.#.#|#.#.#|#...#|#...#|#...#',
      'N': '#...#|##..#|#.#.#|#..##|#...#|#...#|#...#',
      'O': '.###.|#...#|#...#|#...#|#...#|#...#|.###.',
      'P': '####.|#...#|#...#|####.|#....|#....|#....',
      'Q': '.###.|#...#|#...#|#...#|#.#.#|#..#.|.##.#',
      'R': '####.|#...#|#...#|####.|#.#..|#..#.|#...#',
      'S': '.####|#....|#....|.###.|....#|....#|####.',
      'T': '#####|..#..|..#..|..#..|..#..|..#..|..#..',
      'U': '#...#|#...#|#...#|#...#|#...#|#...#|.###.',
      'V': '#...#|#...#|#...#|#...#|#...#|.#.#.|..#..',
      'W': '#...#|#...#|#...#|#.#.#|#.#.#|##.##|#...#',
      'X': '#...#|#...#|.#.#.|..#..|.#.#.|#...#|#...#',
      'Y': '#...#|#...#|.#.#.|..#..|..#..|..#..|..#..',
      'Z': '#####|....#|...#.|..#..|.#...|#....|#####',
      'a': '.....|.....|.###.|....#|.####|#...#|.####',
      'b': '#....|#....|####.|#...#|#...#|#...#|####.',
      'c': '....|....|.###|#...|#...|#...|.###',
      'ç': '....|....|.###|#...|#...|#...|.###|..#.|.##.',
      'd': '....#|....#|.####|#...#|#...#|#...#|.####',
      'e': '.....|.....|.###.|#...#|#####|#....|.###.',
      'f': '..##|.#..|####|.#..|.#..|.#..|.#..',
      'g': '.....|.....|.####|#...#|#...#|#...#|.####|....#|.###.',
      'h': '#....|#....|####.|#...#|#...#|#...#|#...#',
      'i': '.#.|...|##.|.#.|.#.|.#.|###',
      'ı': '...|...|##.|.#.|.#.|.#.|###',
      'j': '..#|...|.##|..#|..#|..#|..#|#.#|.#.',
      'k': '#...|#...|#..#|#.#.|##..|#.#.|#..#',
      'l': '##.|.#.|.#.|.#.|.#.|.#.|###',
      'm': '.....|.....|####.|#.#.#|#.#.#|#.#.#|#.#.#',
      'n': '.....|.....|#.##.|##..#|#...#|#...#|#...#',
      'o': '.....|.....|.###.|#...#|#...#|#...#|.###.',
      'p': '.....|.....|####.|#...#|#...#|#...#|####.|#....|#....',
      'q': '.....|.....|.####|#...#|#...#|#...#|.####|....#|....#',
      'r': '....|....|#.##|##..|#...|#...|#...',
      's': '.....|.....|.####|#....|.###.|....#|####.',
      't': '.#..|.#..|####|.#..|.#..|.#..|..##',
      'u': '.....|.....|#...#|#...#|#...#|#..##|.##.#',
      'v': '.....|.....|#...#|#...#|#...#|.#.#.|..#..',
      'w': '.....|.....|#...#|#...#|#.#.#|#.#.#|.#.#.',
      'x': '.....|.....|#...#|.#.#.|..#..|.#.#.|#...#',
      'y': '.....|.....|#...#|#...#|#...#|#...#|.####|....#|.###.',
      'z': '.....|.....|#####|...#.|..#..|.#...|#####',
      '0': '.###.|#...#|#..##|#.#.#|##..#|#...#|.###.',
      '1': '..#..|.##..|..#..|..#..|..#..|..#..|.###.',
      '2': '.###.|#...#|....#|...#.|..#..|.#...|#####',
      '3': '#####|...#.|..#..|...#.|....#|#...#|.###.',
      '4': '...#.|..##.|.#.#.|#..#.|#####|...#.|...#.',
      '5': '#####|#....|####.|....#|....#|#...#|.###.',
      '6': '..##.|.#...|#....|####.|#...#|#...#|.###.',
      '7': '#####|....#|...#.|..#..|.#...|.#...|.#...',
      '8': '.###.|#...#|#...#|.###.|#...#|#...#|.###.',
      '9': '.###.|#...#|#...#|.####|....#|...#.|.##..',
      ' ': '...',
      ':': '.|.|.|#|.|.|#',
      '.': '.|.|.|.|.|.|#',
      ',': '..|..|..|..|..|..|.#|#.',
      '·': '..|..|..|##|##', /* ponto 2×2 no meio da altura dos números (divisória dos avisos) */
      '%': '##..#|##..#|...#.|..#..|.#...|#..##|#..##',
      '°': '.#.|#.#|.#.', /* grau: anel pequeno no alto */
      '-': '...|...|...|###',
      '?': '.###.|#...#|....#|...#.|..#..|.....|..#..',
      '!': '#|#|#|#|#|.|#',
      '(': '..#|.#.|#..|#..|#..|.#.|..#',
      ')': '#..|.#.|..#|..#|..#|.#.|#..',
      '/': '....#|...#.|...#.|..#..|.#...|.#...|#....',
      '⇧': '...#...|..#.#..|.#...#.|###.###|..#.#..|..#.#..|..###..',
      '⌫': '..######|.#.....#|#..#.#.#|#...#..#|#..#.#.#|.#.....#|..######',
      '▶': '#...|##..|###.|####|###.|##..|#...',
      /* Ícones (os mesmos do Controle de Vídeo), na altura das maiúsculas */
      '⏩': '#...#...|##..##..|###.###.|########|###.###.|##..##..|#...#...' /* velocidade */,
      '⏸': '##..##|##..##|##..##|##..##|##..##|##..##|##..##' /* pausado */,
      '🔇': '...#........|..##.##..##.|####..####..|####...##...|####..####..|..##.##..##.|...#........' /* mudo: alto-falante e um x grosso */,
      '⏵': '#.....|###...|#####.|######|#####.|###...|#.....' /* reproduzindo (play), maior que a setinha */,
      '🔊': '...#.....#.|..##..#...#|####...#..#|####...#..#|####...#..#|..##..#...#|...#.....#.' /* som ligado: alto-falante com duas ondas */,
      '⛶': '###.###|#.....#|#.....#|.......|#.....#|#.....#|###.###' /* tela cheia */,
      '⧉': '#########|#.......#|#.......#|#...###.#|#...###.#|#.......#|#########' /* Picture in Picture */,
      '↻': '..###.#|.#...##|#...###|#......|#.....#|.#...#.|..###..' /* avanço */,
      '↺': '#.###..|##...#.|###...#|......#|#.....#|.#...#.|..###..' /* retrocesso */,
      '\u2009': '.|.|.|.|.|.|.' /* espaço fino, em volta do " · " */
    };

    /* Acentos, desenhados sobre a letra: 2 linhas acima das minúsculas e 3 acima das maiúsculas */
    const ACENTOS = {
      agudo: '..#|.#.',
      grave: '#..|.#.',
      circunflexo: '.#.|#.#',
      til: '.##.#|#.##.',
      trema: '#.#'
    };

    /* Letra acentuada: [letra base, acento] */
    const COMPOSTOS = {
      'á': ['a', 'agudo'], 'à': ['a', 'grave'], 'â': ['a', 'circunflexo'], 'ã': ['a', 'til'],
      'é': ['e', 'agudo'], 'ê': ['e', 'circunflexo'], 'í': ['ı', 'agudo'],
      'ó': ['o', 'agudo'], 'ô': ['o', 'circunflexo'], 'õ': ['o', 'til'],
      'ú': ['u', 'agudo'], 'ü': ['u', 'trema'],
      'Á': ['A', 'agudo'], 'À': ['A', 'grave'], 'Â': ['A', 'circunflexo'], 'Ã': ['A', 'til'],
      'É': ['E', 'agudo'], 'Ê': ['E', 'circunflexo'], 'Í': ['I', 'agudo'],
      'Ó': ['O', 'agudo'], 'Ô': ['O', 'circunflexo'], 'Õ': ['O', 'til'],
      'Ú': ['U', 'agudo'], 'Ü': ['U', 'trema']
    };

    return { FONTE, ACENTOS, COMPOSTOS };
  }

  const LINHAS_PIXEL = 12; /* 3 linhas para os acentos das maiúsculas, 7 das maiúsculas e 2 das pernas */
  const TOPO_LETRAS = 3; /* linha do quadro onde fica o topo das maiúsculas */
  /* Quadro de desenho: não recebe cliques nem filtros da página (como um filtro de inversão no <html>) */
  const ESTILO_QUADRO = 'all:initial;display:block;flex:none;pointer-events:none;filter:none !important;';
  let glifos = null; /* alfabeto pronto, montado no primeiro aviso */

  function montarGlifos () {
    const { FONTE, ACENTOS, COMPOSTOS } = desenhosDoAlfabeto();
    glifos = new Map();
    for (const ch of Object.keys(FONTE)) {
      glifos.set(ch, { linhas: FONTE[ch].split('|'), acento: null, maiuscula: false });
    }
    for (const ch of Object.keys(COMPOSTOS)) {
      const [base, nome] = COMPOSTOS[ch];
      glifos.set(ch, { linhas: glifos.get(base).linhas, acento: ACENTOS[nome].split('|'), maiuscula: base !== base.toLowerCase() });
    }
  }

  /* Acende uma linha da grade, juntando os pixels vizinhos num retângulo só */
  function acenderLinha (ctx, linha, x, y, escala) {
    let inicio = -1;
    for (let c = 0; c <= linha.length; c++) {
      if (linha[c] === '#') {
        if (inicio < 0) inicio = c;
      } else if (inicio >= 0) {
        ctx.fillRect((x + inicio) * escala, y * escala, (c - inicio) * escala, escala);
        inicio = -1;
      }
    }
  }

  /*
   * Desenha o texto em pixels num canvas, cabendo em "livre" px de largura.
   * Devolve a largura do desenho na tela, em px, ou 0 se não der: um caractere
   * fora do alfabeto ou um texto que não cabe (aí o aviso usa a fonte do sistema).
   */
  function desenharPixels (canvas, texto, cor, livre) {
    if (!glifos) montarGlifos();
    const lista = [];
    let colunas = 0;
    for (const ch of texto) {
      const g = glifos.get(ch);
      if (!g) {
        log('caractere fora do alfabeto de pixels:', ch);
        return 0;
      }
      lista.push(g);
      colunas += g.linhas[0].length + 1; /* 1 coluna de espaço entre as letras */
    }
    colunas -= 1;

    /* Tamanho do pixel: 2 px (3 px em janela muito larga); se o texto não couber (janela pequena), 1 px */
    const f = fatorAviso();
    const tamanho = f > 1 && colunas * 3 <= livre ? 3 : colunas * 2 <= livre ? 2 : colunas <= livre ? 1 : 0;
    if (!tamanho || colunas <= 0) return 0;

    const dpr = Math.max(1, Math.round(window.devicePixelRatio || 1));
    const escala = tamanho * dpr; /* pixels reais da tela, para as letras ficarem nítidas */
    canvas.width = colunas * escala;
    canvas.height = LINHAS_PIXEL * escala;
    let ctx = null;
    try { ctx = canvas.getContext('2d'); } catch (err) { /* sem canvas */ }
    if (!ctx) return 0;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = cor;

    let x = 0;
    for (const g of lista) {
      g.linhas.forEach((linha, r) => acenderLinha(ctx, linha, x, TOPO_LETRAS + r, escala));
      if (g.acento) {
        const dx = Math.floor((g.linhas[0].length - g.acento[0].length) / 2);
        const topo = TOPO_LETRAS + (g.maiuscula ? -3 : -1);
        g.acento.forEach((linha, r) => acenderLinha(ctx, linha, x + dx, topo + r, escala));
      }
      x += g.linhas[0].length + 1;
    }

    canvas.style.cssText = ESTILO_QUADRO + 'width:' + colunas * tamanho + 'px;height:' + LINHAS_PIXEL * tamanho + 'px;';
    return colunas * tamanho;
  }

  /* Desenha o aviso em pixels; um aviso igual ao anterior não é desenhado de novo */
  function desenharAviso (texto, cor, livre) {
    const chave = texto + '|' + cor + '|' + Math.round(livre) + '|' + (window.devicePixelRatio || 1);
    if (chave === desenhado) return true;
    desenhado = '';
    if (!desenharPixels(quadro, texto, cor, livre)) {
      quadro.style.cssText = 'all:initial;display:none;';
      return false;
    }
    desenhado = chave;
    return true;
  }

  function fecharCamada () {
    try {
      if (aviso.matches(':popover-open')) aviso.hidePopover();
    } catch (e) { /* navegador sem popover */ }
  }

  function esconderAviso () {
    clearTimeout(timerAviso);
    if (!aviso) return;
    fecharCamada();
    aviso.style.display = 'none';
  }

  function criarAviso (id) {
    aviso = document.createElement('div');
    aviso.id = id;
    aviso.setAttribute('role', 'status');
    quadro = document.createElement('canvas');
    quadro.setAttribute('aria-hidden', 'true');
    legenda = document.createElement('span');
    aviso.append(quadro, legenda);
  }

  function mostrarAviso (texto) {
    if (!document.body) return;
    if (!aviso) criarAviso('modo-escuro-aviso');
    const cheia = fullscreenElement();
    const camadaDeCima = !!cheia && (cheia.tagName === 'VIDEO' || cheia.tagName === 'IFRAME');
    const pai = cheia && !camadaDeCima ? (cheia.shadowRoot || cheia) : document.body;
    fecharCamada();
    if (aviso.parentNode !== pai) pai.appendChild(aviso);
    const cores = CORES_AVISO;
    const f = fatorAviso();
    aviso.style.cssText = estiloAviso(f) + 'background:' + cores.fundo + ';color:' + cores.texto + ';' + moldura(cores.moldura, 4 * f) + (!cheia && paginaInvertida() ? 'filter:hue-rotate(180deg) invert(1);' : '');
    const emPixels = desenharAviso(textoDesenhado(texto), cores.texto, window.innerWidth * 0.9 - 36 * f);
    legenda.style.cssText = emPixels ? LEGENDA_OCULTA : LEGENDA_VISIVEL;
    legenda.textContent = emPixels ? texto : SETINHA + texto;
    if (camadaDeCima && typeof aviso.showPopover === 'function') {
      try {
        aviso.setAttribute('popover', 'manual');
        aviso.showPopover();
      } catch (e) { log('aviso fora da camada de cima', e); }
    } else if (aviso.hasAttribute('popover')) {
      aviso.removeAttribute('popover');
    }
    clearTimeout(timerAviso);
    timerAviso = setTimeout(esconderAviso, DURACAO_AVISO);
  }

  /* Ao desligar, nenhum aviso aparece; se o "Script Ativado" ainda estiver na tela, ele some na hora */
  function esconderAvisoDeLigado () {
    if (aviso && legenda && /Script Ativado$/.test(legenda.textContent)) esconderAviso();
  }

  /* ------------------------------------------------------------ teclado */

  /*
   * ⌥⇧D: confere a posição da tecla (code KeyD), porque no Mac o ⌥ troca o
   * caractere digitado (⌥⇧D vira Î). Fica só na página principal: dentro de
   * um quadro, o teclado só chega depois de um clique nele, e quem guarda a
   * escolha é o site da aba.
   *   - Escurecendo: desliga no site (nada aparece; a corDoTexto sai também).
   *   - Sem escurecer: religa. Se o site é claro, volta ao automático; se o
   *     script achou que o site já é escuro (ou o sistema está no tema
   *     claro), força o escurecimento nele.
   */
  function ehAtalho (event) {
    return event.altKey && event.shiftKey && !event.metaKey && !event.ctrlKey &&
      (event.code === 'KeyD' || event.key === 'D' || event.key === 'd');
  }

  function onKeyDown (event) {
    if (!ehAtalho(event)) return;
    if (event.isComposing) return;
    const origem = event.composedPath ? event.composedPath()[0] : event.target;
    if (isEditable(origem)) return;

    event.preventDefault();
    event.stopImmediatePropagation();
    /* Tecla segurada: não repete */
    if (event.repeat) return;

    if (modo === 'escurecer') {
      escolha = 'desligado';
      gravarEscolha(escolha);
      aplicarModo('parado');
      esconderAvisoDeLigado();
    } else {
      escolha = 'auto';
      const ap = medirAparencia();
      if (ap) aparencia = ap;
      if (modoDesejado() !== 'escurecer') escolha = 'ligado';
      gravarEscolha(escolha);
      aplicarModo(modoDesejado());
      mostrarAviso('Script Ativado');
    }
    avisarQuadros();
  }

  if (!EM_IFRAME && OPCOES.lembrarPorSite) window.addEventListener('keydown', onKeyDown, true);

  /* ------------------------------------------------------------ início */

  /*
   * Se o site era claro na última visita, a página já abre escura (as
   * regras do site entram na folha à medida que chegam). A aparência de
   * verdade é medida quando o HTML termina de chegar, de novo quando a
   * página termina de carregar e 1,5 s depois (sites que trocam o tema
   * sozinhos, depois de abrir).
   */
  const doSite = OPCOES.lembrarPorSite ? lerDoSite() : null;
  if (doSite) escolha = doSite;
  aparencia = lerAparenciaGuardada();
  provisorio = OPCOES.escurecerAoAbrir && !EM_IFRAME && !aparencia;
  aplicarModo(modoDesejado());

  if (OPCOES.lembrarPorSite && !doSite) {
    lerReserva((v) => {
      escolha = v;
      reavaliar();
    });
  }

  function aoAbrir () {
    reavaliar();
    conferirNoLugar(folhaBase);
    conferirNoLugar(folhaPinos);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', aoAbrir, { once: true });
  else aoAbrir();
  window.addEventListener('load', () => {
    aoAbrir();
    setTimeout(reavaliar, 1500);
  }, { once: true });

  /* Tema do sistema trocado (claro ↔ escuro) */
  try {
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => reavaliar());
  } catch (err) { /* Safari antigo */ }

  /* Página restaurada pelo cache de voltar e avançar: o tema do sistema ou do site pode ter mudado enquanto você estava fora */
  window.addEventListener('pageshow', (event) => { if (event.persisted) reavaliar(); });

  if (OPCOES.diagnostico) {
    log('carregado, versão ' + VERSAO + (EM_IFRAME
      ? ' (quadro: ' + location.hostname + ', na aba de ' + (SITE || 'desconhecido') + ')'
      : ' (site: ' + SITE + ')') + '; escolha: ' + escolha + '; modo: ' + modo);
  }
})();
