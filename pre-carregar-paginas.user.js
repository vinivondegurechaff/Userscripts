// ==UserScript==
// @name         Pré-carregar Páginas
// @namespace    pre-carregar-paginas
// @version      0.7
// @description  Rolagem sem fim: em sites com páginas numeradas ("Próxima", 1 2 3…), deixa a próxima página carregada de antemão e a junta no fim da atual quando você chega perto do fim, com uma faixa de pixels entre as páginas. ⇧N / ⇧P pulam entre as páginas juntadas (ou vão para a próxima / anterior). ⌥⇧P liga e desliga o script no site. Onde não dá para juntar, só prepara a próxima página (page=N).
// @author       vinivondegurechaff e Claude (Anthropic)
// @match        *://*/*
// @run-at       document-end
// @grant        none
// @inject-into  auto
// @noframes
// @updateURL    https://raw.githubusercontent.com/vinivondegurechaff/userscripts/main/pre-carregar-paginas.user.js
// @downloadURL  https://raw.githubusercontent.com/vinivondegurechaff/userscripts/main/pre-carregar-paginas.user.js
// ==/UserScript==

/*
 * Pré-carregar Páginas v0.7
 *
 * O que faz, com uma analogia: é como um garçom que, enquanto você ainda
 * come o primeiro prato, já traz o segundo para a mesa e o deixa pronto ao
 * lado. Quando você chega perto do fim da página, o script junta o conteúdo
 * da página seguinte logo abaixo, sem você clicar em "Próxima". Na prática:
 * ele acha o link da próxima página, baixa o HTML dela escondido (só o
 * texto da página, sem rodar nada dela), pega a lista principal (os posts,
 * as linhas da tabela, as fotos…) e a encaixa no fim da lista da página
 * que você está lendo.
 *
 * Como acha a próxima página (só no mesmo site, sem adivinhar):
 *  1. <link rel="next"> ou um link com rel="next";
 *  2. um link com o endereço da página seguinte (page=N, /page/N/…);
 *  3. seletores conhecidos de paginação (WordPress, Blogger…);
 *  4. dentro de uma área de paginação: links escritos "Próxima", "Seguinte",
 *     "Next", "›", "»", ou o número seguinte ao da página atual.
 *
 * Como acha a lista: entre os blocos da página que têm três ou mais filhos
 * parecidos, escolhe o que ocupa a maior área e fica perto do link da próxima
 * página (fora de menus, cabeçalhos e rodapés). Na página seguinte, usa o
 * mesmo caminho para achar a mesma lista. Se não achar (ou a página seguinte
 * for diferente), o script para sem mexer em nada e volta ao modo antigo:
 * só deixa a próxima página carregada (prefetch/prerender) em endereços
 * com page=N.
 *
 * Faixa entre as páginas: uma plaquinha de pixels ("Página 2") no visual
 * dos avisos. A última página junta recebe "Última Página".
 *
 * Atalhos (nunca enquanto você digita):
 *   ⇧N   com páginas juntadas: vai ao início da próxima página (junta a
 *        seguinte se ainda não estiver); sem rolagem sem fim: vai para a
 *        próxima página (só em endereços com page=N)
 *   ⇧P   com páginas juntadas: volta ao início da página atual (ou da
 *        anterior); no começo da primeira, vai para a página anterior
 *        (só em endereços com page=N)
 *   ⌥⇧P  liga e desliga o script no site atual (a escolha fica lembrada
 *        no site; ao ligar aparece "Script Ativado"; ao desligar, nada)
 * Sem destino, a tecla segue para o site.
 *
 * Não roda nos sites da lista SITES_DESLIGADOS (apps e sites que já têm a
 * própria rolagem sem fim).
 *
 * Imagens montadas por script: alguns sites (como o Google) não põem as
 * miniaturas no HTML, e sim num script da página, que as coloca no lugar
 * depois. O script não roda nada da página baixada; em vez disso, lê esses
 * trechos como texto (o endereço da imagem e em qual imagem ela entra) e
 * põe a imagem no lugar ele mesmo.
 */

(function () {
  'use strict';

  // =====================================================================
  //  OPÇÕES
  //  true liga, false desliga.
  // =====================================================================
  const OPCOES = {
    // ----- Quando agir -----
    anexarPaginas: true,             // rolagem sem fim: junta a próxima página no fim da atual (false = só deixa a próxima carregada de antemão)
    respeitarEconomiaDeDados: true,  // não age com o "economizar dados" do sistema ou do navegador ligado
    soComAbaVisivel: true,           // numa aba em segundo plano, espera você abrir a aba

    // ----- Rolagem sem fim -----
    limiteDePaginas: 20,             // no máximo, quantas páginas juntar numa aba (0 = sem limite; muitas páginas pesam no navegador)
    esconderPaginacao: true,         // esconde os botões de página do site enquanto as páginas são juntadas (voltam quando termina ou para)
    faixaEntrePaginas: true,         // plaquinha de pixels "Página 2" entre as páginas
    trazerEstilos: true,             // traz junto os estilos da página seguinte que faltam nesta (sites como o Google mandam, em cada página, só os estilos dos resultados dela)

    // ----- Reserva (sem rolagem sem fim, em endereços com page=N) -----
    soComLinkParaProxima: true,      // só prepara a próxima se a página tiver um link para ela (evita passar da última página)
    montarPaginaInteira: true,       // Chromium: monta as páginas inteiras (prerender); false = só baixa o HTML (prefetch)
    manterAnteriorCarregada: true,   // prepara também a página anterior (N-1)

    // ----- Atalhos -----
    atalhos: true,                   // ⇧N próxima página, ⇧P página anterior
    lembrarPorSite: true,            // ⌥⇧P desliga e religa no site atual, e a escolha fica lembrada

    // ----- Avisos -----
    usarIcones: true,                // aviso com ícone de pixels (false = todos em texto)
    avisoMaiorEmTelaGrande: true,    // em janelas com 2.500 px de largura ou mais, avisos e faixas ficam 1,5 vez maiores

    // ----- Avançado -----
    diagnostico: false,              // mensagens no console
  };

  /* Sites em que o script nunca age (vale também para os subdomínios): apps, sites com rolagem sem fim própria e sites onde os outros scripts já cuidam da página */
  const SITES_DESLIGADOS = [
    'youtube.com', 'x.com', 'twitter.com', 'reddit.com', 'instagram.com', 'facebook.com', 'tiktok.com', 'linkedin.com',
    'mega.nz', 'mega.io', 'monkeytype.com', 'gemini.google.com', 'chatgpt.com', 'claude.ai',
    'mail.google.com', 'docs.google.com', 'drive.google.com', 'outlook.live.com', 'outlook.office.com', 'web.whatsapp.com',
    'netflix.com', 'twitch.tv', 'discord.com', 'spotify.com',
  ];
  const VERSAO = '0.7';
  const NOMES_DO_PARAMETRO = ['page', 'pagina', 'paged', 'pg', 'pagenumber']; // trechos do endereço que levam o número da página
  const MARGEM_DO_FIM = 1.2;         // junta a próxima página quando faltam menos de 1,2 telas para o fim
  const PAUSA_ENTRE_PAGINAS_MS = 300; // espera depois de juntar uma página, antes de olhar de novo
  const ESPERA_PELO_LINK_MS = 10000; // por quanto tempo esperar o link da próxima aparecer, se a página o montar depois
  const CHAVE_DESLIGADO = 'pre-carregar-paginas:desligado';
  const MARCA = 'data-pre-carregar-paginas';

  const log = (...a) => { if (OPCOES.diagnostico) console.log('[Pré-carregar Páginas]', ...a); };
  log('script carregado, v' + VERSAO);

  // ---------------------------------------------------------------------
  //  Quando não agir
  // ---------------------------------------------------------------------
  if (!/html/i.test(document.contentType || 'text/html')) return;
  const SITE = (location.hostname || '').replace(/^www\./, '');
  if (SITES_DESLIGADOS.some((s) => SITE === s || SITE.endsWith('.' + s))) { log('site da lista SITES_DESLIGADOS: nada a fazer'); return; }
  if (OPCOES.respeitarEconomiaDeDados) {
    try {
      if (navigator.connection && navigator.connection.saveData) { log('economia de dados ligada: nada a fazer'); return; }
    } catch (_) { /* sem a informação, segue */ }
  }

  let atual;
  try { atual = new URL(location.href); } catch (_) { return; }

  function lerDesligado() {
    try { return localStorage.getItem(CHAVE_DESLIGADO) === '1'; } catch (_) { return false; }
  }
  function gravarDesligado(v) {
    try {
      if (v) localStorage.setItem(CHAVE_DESLIGADO, '1'); else localStorage.removeItem(CHAVE_DESLIGADO);
    } catch (_) { /* sem armazenamento: a escolha vale só até recarregar */ }
  }
  let ativo = !(OPCOES.lembrarPorSite && lerDesligado());

  // ---------------------------------------------------------------------
  //  Endereços: número da página
  // ---------------------------------------------------------------------
  const semHash = (u) => { const c = new URL(u.href); c.hash = ''; return c.href; };

  // Acha o número da página no endereço: ?page=3 (e parentes) ou /page/3/.
  function padraoDaPagina(u) {
    for (const [chave, valor] of u.searchParams) {
      if (NOMES_DO_PARAMETRO.includes(chave.toLowerCase()) && /^\d{1,6}$/.test(valor)) return { chave, numero: parseInt(valor, 10) };
    }
    const m = u.pathname.match(/^(.*\/(?:page|pagina|paginas)\/)(\d{1,6})(\/?)$/i);
    if (m) return { antes: m[1], depois: m[3], numero: parseInt(m[2], 10) };
    return null;
  }

  // O mesmo endereço, trocando só o número
  function enderecoDoNumero(u, padrao, n) {
    const c = new URL(u.href);
    c.hash = '';
    if (padrao.chave) c.searchParams.set(padrao.chave, String(n));
    else c.pathname = padrao.antes + n + padrao.depois;
    return c.href;
  }

  // O endereço u2 é a página n da mesma sequência de base?
  function ehPaginaDaSequencia(u2, base, padrao, n) {
    if (u2.origin !== base.origin) return false;
    const p2 = padraoDaPagina(u2);
    if (!p2 || p2.numero !== n) return false;
    if (padrao.chave) return p2.chave === padrao.chave && u2.pathname === base.pathname;
    return !p2.chave && p2.antes === padrao.antes;
  }

  const padraoAtual = padraoDaPagina(atual);

  // ---------------------------------------------------------------------
  //  Achar o link da próxima página (e da anterior)
  //  Funciona na página aberta e numa página baixada (sem layout).
  // ---------------------------------------------------------------------
  const PAGINACAO = '[class*="pagin" i],[class*="pager" i],[id*="pagin" i],[id*="pager" i],[class*="page-nav" i],[class*="nav-links" i],[aria-label*="pagin" i],[role="navigation"],nav,.wp-pagenavi,.page-numbers';
  const SELETORES_DA_PROXIMA = [
    'a[rel~="next" i]', 'a.next.page-numbers', 'a.nextpostslink', '#blog-pager-older-link', 'a.blog-pager-older-link', 'a#pnnext',
    'a#next_page', 'a.next_page', 'a.page-next', 'li.next > a', '.pagination-next > a', 'a[data-testid="pagination-next"]',
  ];
  const SELETORES_NA_PAGINACAO = ['a[aria-label*="próxima" i]', 'a[aria-label*="proxima" i]', 'a[aria-label*="next" i]', 'a[title*="próxima" i]', 'a[title*="next" i]', 'a.next', 'a[class*="next" i]'];
  const SIMBOLOS_DA_PROXIMA = /^[\s›»>→❯▶⟩〉]+$/;
  const SIMBOLOS_DA_ANTERIOR = /^[\s‹«<←❮◀⟨〈]+$/;
  const TEXTO_DA_PROXIMA = /^(?:(?:pr[óo]xim[oa]s?|seguinte|avan[çc]ar|next|older|mais antig[oa]s?)(?:\s+(?:p[áa]gina|page|posts?|resultados?|results?))?|posts? mais antig[oa]s?|(?:p[áa]gina|page)\s+(?:seguinte|pr[óo]xima|next))$/i;
  const SIMBOLOS_NAS_PONTAS = /^[\s‹«<←❮◀⟨〈›»>→❯▶⟩〉]+|[\s‹«<←❮◀⟨〈›»>→❯▶⟩〉]+$/g;

  function desabilitado(a) {
    return a.getAttribute('aria-disabled') === 'true' || a.hasAttribute('disabled') || !!a.closest('.disabled, li.disabled, [aria-disabled="true"]');
  }

  function pareceProxima(a) {
    const candidatos = [a.textContent, a.getAttribute('aria-label'), a.getAttribute('title')];
    for (const bruto of candidatos) {
      if (!bruto) continue;
      const texto = bruto.replace(/[\s\u00a0]+/g, ' ').trim();
      if (!texto || texto.length > 40) continue;
      if (SIMBOLOS_DA_PROXIMA.test(texto)) return true;
      if (SIMBOLOS_DA_ANTERIOR.test(texto)) continue;
      if (TEXTO_DA_PROXIMA.test(texto.replace(SIMBOLOS_NAS_PONTAS, ''))) return true;
    }
    return false;
  }

  // Devolve { href, el } (el = o link da página, ou null) ou null
  function acharProxima(doc, baseHref) {
    const base = new URL(baseHref);
    const alvo = semHash(base);
    const aoVivo = doc === document;
    const padrao = padraoDaPagina(base);

    const aceitar = (a, ehLinkDeCabecalho) => {
      if (!a) return null;
      if (!ehLinkDeCabecalho && (desabilitado(a) || (aoVivo && a.getClientRects().length === 0))) return null;
      const bruto = (a.getAttribute('href') || '').trim();
      if (!bruto || /^(#|javascript:|mailto:|tel:)/i.test(bruto)) return null;
      let u;
      try { u = new URL(bruto, base); } catch (_) { return null; }
      if (u.origin !== base.origin) return null;
      const href = semHash(u);
      return href === alvo ? null : { href, el: ehLinkDeCabecalho ? null : a, url: u };
    };
    const ligadoAoLink = (r) => { // <link rel="next"> não tem posição na tela: procura um link da página com o mesmo endereço
      if (!r || r.el) return r;
      const links = doc.querySelectorAll('a[href]');
      for (let i = 0; i < links.length && i < 4000; i++) {
        const c = aceitar(links[i], false);
        if (c && c.href === r.href) return c;
      }
      return r;
    };

    // 1. <link rel="next">
    let r = aceitar(doc.querySelector('link[rel~="next" i][href]'), true);
    if (r) return ligadoAoLink(r);

    // 2. o link com o endereço da página seguinte
    const links = doc.querySelectorAll('a[href]');
    const limite = Math.min(links.length, 4000);
    if (padrao) {
      for (let i = 0; i < limite; i++) {
        const c = aceitar(links[i], false);
        if (c && ehPaginaDaSequencia(c.url, base, padrao, padrao.numero + 1)) return c;
      }
    }

    // 3. seletores conhecidos
    for (const sel of SELETORES_DA_PROXIMA) {
      let achados;
      try { achados = doc.querySelectorAll(sel); } catch (_) { continue; }
      for (const a of achados) { r = aceitar(a.tagName === 'A' ? a : a.querySelector('a[href]'), false); if (r) return r; }
    }

    // 4. dentro das áreas de paginação
    let areas;
    try { areas = doc.querySelectorAll(PAGINACAO); } catch (_) { areas = []; }
    for (const area of areas) {
      for (const sel of SELETORES_NA_PAGINACAO) {
        let achados;
        try { achados = area.querySelectorAll(sel); } catch (_) { continue; }
        for (const a of achados) { r = a.tagName === 'A' && pareceProxima(a) ? aceitar(a, false) : null; if (r) return r; }
      }
      const ancoras = area.querySelectorAll('a[href]');
      for (const a of ancoras) {
        if (pareceProxima(a)) { r = aceitar(a, false); if (r) return r; }
      }
      // o número depois da página atual (a página atual é o item marcado)
      const marcado = area.querySelector('[aria-current="page"], [aria-current="true"], .current, .active, li.selected, span.page-numbers.current');
      if (marcado) {
        const item = marcado.closest('li') || marcado;
        const seguinte = item.nextElementSibling;
        const a = seguinte && (seguinte.tagName === 'A' ? seguinte : seguinte.querySelector('a[href]'));
        const texto = a ? (a.textContent || '').trim() : '';
        if (a && /^\d{1,6}$/.test(texto)) { r = aceitar(a, false); if (r) return r; }
      }
      // página 1 sem número no endereço: o link da página 2 (…/page/2/, ?page=2)
      if (!padrao) {
        for (const a of ancoras) {
          const c = aceitar(a, false);
          if (!c) continue;
          const p2 = padraoDaPagina(c.url);
          const raiz = base.pathname.replace(/\/?$/, '/');
          if (p2 && p2.numero === 2 && (p2.chave ? c.url.pathname === base.pathname : c.url.pathname.startsWith(raiz))) return c;
        }
      }
    }
    return null;
  }

  // Endereço da página anterior (só <link rel="prev"> e o link do número anterior), ou null
  function acharAnterior(doc, baseHref) {
    const base = new URL(baseHref);
    const alvo = semHash(base);
    const padrao = padraoDaPagina(base);
    const l = doc.querySelector('link[rel~="prev" i][href], a[rel~="prev" i][href]');
    const resolver = (el) => {
      try {
        const u = new URL(el.getAttribute('href'), base);
        return u.origin === base.origin && semHash(u) !== alvo ? semHash(u) : null;
      } catch (_) { return null; }
    };
    if (l) { const r = resolver(l); if (r) return r; }
    if (padrao && padrao.numero > 1) {
      const links = doc.querySelectorAll('a[href]');
      for (let i = 0; i < links.length && i < 4000; i++) {
        let u;
        try { u = new URL(links[i].getAttribute('href'), base); } catch (_) { continue; }
        if (ehPaginaDaSequencia(u, base, padrao, padrao.numero - 1)) return semHash(u);
      }
    }
    return null;
  }

  // ---------------------------------------------------------------------
  //  Achar a lista principal da página (o que será juntado)
  // ---------------------------------------------------------------------
  const IGNORAR = new Set(['SCRIPT', 'STYLE', 'LINK', 'NOSCRIPT', 'TEMPLATE', 'META', 'BR', 'WBR']);
  const NAO_E_LISTA = new Set(['SELECT', 'DATALIST', 'OPTGROUP', 'NAV', 'HEADER', 'FOOTER', 'ASIDE', 'MENU', 'HEAD', 'SCRIPT', 'STYLE', 'SVG', 'PICTURE']);
  const FORA_DA_LISTA = 'nav, header, footer, aside, menu, select, [role="navigation"], [role="banner"], [role="contentinfo"], [role="complementary"], [role="menu"], [role="listbox"]';
  const ESTADOS_DE_CLASSE = /^(active|current|selected|open|opened|show|shown|hover|focus|visited|disabled|loading|loaded|first|last|odd|even|is-|has-|js-)/i;

  function nomeDeClasseEstavel(c) {
    return c.length <= 40 && !ESTADOS_DE_CLASSE.test(c) && !/\d{3,}/.test(c) && !/^(css|sc|jsx|svelte|styled)-/i.test(c);
  }
  const idEstavel = (id) => /^[A-Za-z][\w-]{0,40}$/.test(id) && !/\d{4,}/.test(id);

  function assinatura(el) {
    return el.tagName + '.' + Array.prototype.filter.call(el.classList, nomeDeClasseEstavel).sort().join('.');
  }

  // Caminhos CSS até o elemento, do mais solto ao mais firme. modo 0: tags e
  // classes; 1: com nth-of-type; 2: só tags e nth-of-type. Cada um só vale se
  // achar exatamente esse elemento na página aberta.
  function caminhos(el) {
    const lista = [];
    for (let modo = 0; modo < 3; modo++) {
      const partes = [];
      let n = el;
      while (n && n.nodeType === 1 && n !== document.documentElement) {
        if (n === document.body) { partes.unshift('body'); break; }
        if (n.id && idEstavel(n.id)) { partes.unshift('#' + CSS.escape(n.id)); break; }
        let p = n.tagName.toLowerCase();
        if (modo < 2) {
          const cls = Array.prototype.filter.call(n.classList, nomeDeClasseEstavel).slice(0, 3);
          for (const c of cls) p += '.' + CSS.escape(c);
        }
        if (modo >= 1 && n.parentElement) {
          const irmaos = Array.prototype.filter.call(n.parentElement.children, (x) => x.tagName === n.tagName);
          if (irmaos.length > 1) p += ':nth-of-type(' + (irmaos.indexOf(n) + 1) + ')';
        }
        partes.unshift(p);
        n = n.parentElement;
      }
      const sel = partes.join(' > ');
      let achados = [];
      try { achados = document.querySelectorAll(sel); } catch (_) { /* seletor inválido */ }
      if (achados.length === 1 && achados[0] === el && !lista.includes(sel)) lista.push(sel);
    }
    return lista;
  }

  // Entre os blocos com 3 ou mais filhos parecidos, o de maior área perto do link da próxima
  function acharLista(proximaEl) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const minimo = 0.25 * vh * Math.min(vw, 1000);
    const rolagem = window.scrollY || 0;
    let pontoDoLink = null;
    if (proximaEl) {
      const r = proximaEl.getBoundingClientRect();
      if (r.width > 0 || r.height > 0) pontoDoLink = r.top + rolagem;
    }
    const todos = document.body.querySelectorAll('*');
    const total = Math.min(todos.length, 30000);
    let melhor = null;
    for (let i = 0; i < total; i++) {
      const el = todos[i];
      const n = el.children.length;
      if (n < 3 || el.namespaceURI !== 'http://www.w3.org/1999/xhtml' || NAO_E_LISTA.has(el.tagName.toUpperCase())) continue;
      const grupos = new Map();
      for (let k = 0; k < n; k++) {
        const c = el.children[k];
        if (IGNORAR.has(c.tagName)) continue;
        const s = assinatura(c);
        const g = grupos.get(s);
        if (g) g.push(c); else grupos.set(s, [c]);
      }
      let grupo = null;
      for (const g of grupos.values()) if (g.length >= 3 && (!grupo || g.length > grupo.length)) grupo = g;
      if (!grupo) continue;
      let area = 0;
      const ate = Math.min(grupo.length, 300);
      for (let k = 0; k < ate; k++) {
        const r = grupo[k].getBoundingClientRect();
        area += r.width * r.height;
      }
      area = area * grupo.length / ate; /* listas enormes: mede 300 itens e estima o resto */
      const rPrimeiro = grupo[0].getBoundingClientRect();
      const rUltimo = grupo[grupo.length - 1].getBoundingClientRect();
      const topo = Math.min(rPrimeiro.top, rUltimo.top) + rolagem;
      const fim = Math.max(rPrimeiro.bottom, rUltimo.bottom) + rolagem;
      if (area < minimo || (melhor && area <= melhor.area)) continue;
      if (el.closest(FORA_DA_LISTA)) continue;
      if (pontoDoLink !== null) {
        const dist = pontoDoLink > fim ? pontoDoLink - fim : (pontoDoLink < topo ? topo - pontoDoLink : 0);
        if (dist > (pontoDoLink < topo ? 800 : 1500)) continue;
      }
      melhor = { el, grupo, area, fracao: grupo.length / n };
    }
    return melhor;
  }

  // ---------------------------------------------------------------------
  //  Baixar e ler a página seguinte
  // ---------------------------------------------------------------------
  function decodificar(buffer, tipo) {
    let cs = (/charset=["']?([\w.:-]+)/i.exec(tipo || '') || [])[1];
    if (!cs) {
      try {
        const inicio = new TextDecoder('iso-8859-1').decode(buffer.slice(0, 3000));
        cs = (/<meta[^>]+charset\s*=\s*["']?([\w.:-]+)/i.exec(inicio) || [])[1];
      } catch (_) { /* segue com UTF-8 */ }
    }
    try { return new TextDecoder(cs || 'utf-8').decode(buffer); } catch (_) { return new TextDecoder('utf-8').decode(buffer); }
  }

  let politicaDeTexto = null;
  function analisar(texto) {
    try {
      return new DOMParser().parseFromString(texto, 'text/html');
    } catch (erro) {
      // Sites com Trusted Types (como o YouTube) pedem um texto "confiável" para ler HTML
      try {
        if (!politicaDeTexto && window.trustedTypes && trustedTypes.createPolicy) {
          politicaDeTexto = trustedTypes.createPolicy('pre-carregar-paginas', { createHTML: (s) => s });
        }
      } catch (_) { /* a política do site não deixa criar */ }
      if (!politicaDeTexto) throw erro;
      return new DOMParser().parseFromString(politicaDeTexto.createHTML(texto), 'text/html');
    }
  }

  async function baixar(url) {
    const res = await fetch(url, { credentials: 'same-origin', cache: 'default' });
    if (!res.ok) throw new Error('resposta ' + res.status);
    const tipo = res.headers.get('content-type') || '';
    if (tipo && !/html/i.test(tipo)) throw new Error('não é uma página (' + tipo + ')');
    const final = new URL(res.url || url);
    if (final.origin !== location.origin) throw new Error('a página mudou de site');
    const doc = analisar(decodificar(await res.arrayBuffer(), tipo));
    if (!doc.body) throw new Error('página sem corpo');
    return { doc, url: semHash(final) };
  }

  // Deixa o trecho trazido de outra página pronto para morar nesta: sem scripts,
  // endereços completos (relativos à página de onde veio) e imagens que o site só
  // carregaria ao rolar já com o endereço certo.
  const ATRIBUTOS_DE_ENDERECO = ['href', 'src', 'poster'];
  const DE_FORA = /^(#|data:|blob:|javascript:|mailto:|tel:|https?:|\/\/)/i;
  function preparar(no, baseUrl) {
    no.querySelectorAll('script, noscript').forEach((s) => s.remove());
    const todos = [no].concat(Array.prototype.slice.call(no.querySelectorAll('*')));
    for (const el of todos) {
      if (el.tagName === 'IMG' || el.tagName === 'SOURCE') {
        const preguicoso = el.getAttribute('data-src') || el.getAttribute('data-original') || el.getAttribute('data-lazy-src') || el.getAttribute('data-lazy');
        const src = el.getAttribute('src') || '';
        if (preguicoso && (!src || /^data:|placeholder|blank|spacer|loading|1x1/i.test(src))) el.setAttribute('src', preguicoso);
        const grupo = el.getAttribute('data-srcset') || el.getAttribute('data-lazy-srcset');
        if (grupo && !el.getAttribute('srcset')) el.setAttribute('srcset', grupo);
      }
      for (const nome of ATRIBUTOS_DE_ENDERECO) {
        const v = el.getAttribute(nome);
        if (v && !DE_FORA.test(v.trim())) {
          try { el.setAttribute(nome, new URL(v, baseUrl).href); } catch (_) { /* deixa como está */ }
        }
      }
      const conjunto = el.getAttribute('srcset');
      if (conjunto && !/^data:/i.test(conjunto)) {
        try {
          el.setAttribute('srcset', conjunto.split(',').map((p) => {
            const [u, ...resto] = p.trim().split(/\s+/);
            return [DE_FORA.test(u) ? u : new URL(u, baseUrl).href].concat(resto).join(' ');
          }).join(', '));
        } catch (_) { /* deixa como está */ }
      }
    }
  }

  // Imagens que o site põe no lugar com scripts da própria página (o Google faz assim
  // com as miniaturas dos resultados). Os scripts da página baixada não rodam: aqui eles
  // são só lidos como texto, e o script copia o endereço da imagem para a <img> certa.
  //   _setImagesSrc:  var s='data:image/jpeg;base64,…';var ii=['dimg_…'];_setImagesSrc(ii,s);
  //   google.ldi:     google.ldi={"dimg_…":"https://…"};
  const SCRIPT_DE_IMAGEM = /var s='([^']+)';var ii=\[([^\]]{0,4000})\];_setImagesSrc\(ii,s\)/g;
  const MAPA_DE_IMAGENS = /google\.ldi=(\{[^{}]+\})/g;
  const desescapar = (t) => t.replace(/\\x([0-9a-fA-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\\//g, '/');
  const enderecoDeImagem = (u) => /^(data:image\/(png|jpe?g|gif|webp|avif);base64,|https:\/\/)/i.test(u);
  function porImagem(doc, id, endereco) {
    if (!id || !enderecoDeImagem(endereco)) return;
    let img = doc.getElementById(id);
    if (!img) { try { img = doc.querySelector('img[data-iid="' + CSS.escape(id) + '"]'); } catch (_) { img = null; } }
    if (!img || img.tagName !== 'IMG') return;
    img.setAttribute('src', endereco);
    img.setAttribute('data-deferred', '2');
  }
  function imagensDosScripts(doc) {
    let n = 0;
    for (const s of doc.querySelectorAll('script:not([src])')) {
      const t = s.textContent || '';
      if (t.indexOf('_setImagesSrc(') >= 0) {
        SCRIPT_DE_IMAGEM.lastIndex = 0;
        let m;
        while ((m = SCRIPT_DE_IMAGEM.exec(t))) {
          const endereco = desescapar(m[1]);
          const ids = m[2].match(/'([^']+)'/g) || [];
          for (const q of ids) { porImagem(doc, q.slice(1, -1), endereco); n++; }
        }
      }
      if (t.indexOf('google.ldi=') >= 0) {
        MAPA_DE_IMAGENS.lastIndex = 0;
        let m;
        while ((m = MAPA_DE_IMAGENS.exec(t))) {
          let mapa = null;
          try { mapa = JSON.parse(desescapar(m[1])); } catch (_) { continue; }
          for (const id of Object.keys(mapa || {})) { if (typeof mapa[id] === 'string') { porImagem(doc, id, mapa[id]); n++; } }
        }
      }
    }
    if (n) log('imagens postas no lugar a partir dos scripts da página:', n);
  }

  // "Impressão digital" dos primeiros itens (texto, link e imagem), para notar quando o site
  // devolve a mesma página de novo (por exemplo, um número de página além da última)
  function resumoDoItem(el) {
    const a = el.querySelector('a[href]');
    const img = el.querySelector('img');
    return (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80) +
      (a ? a.getAttribute('href') : '') + (img ? (img.getAttribute('data-src') || img.getAttribute('src') || '').slice(0, 120) : '');
  }
  const impressaoDosItens = (itens) => itens.slice(0, 3).map(resumoDoItem).join('|');

  // ---------------------------------------------------------------------
  //  Visual de pixels (16 bits): avisos e faixas entre as páginas
  // ---------------------------------------------------------------------
  // Mesmo visual dos avisos dos outros scripts: caixa sem cantos arredondados,
  // moldura em degraus de 4px (quatro sombras sem desfoque), letras de pixels
  // desenhadas num canvas (sem baixar fonte) e, se o texto tiver um caractere
  // fora do alfabeto ou não couber, a fonte monoespaçada do sistema.
  const DURACAO_AVISO = 1250;   // tempo do aviso na tela, em ms (1,25 s)
  const LARGURA_GRANDE = 2500;  // janela muito larga: avisos e faixas ficam 1,5 vez maiores
  const fatorAviso = () => (OPCOES.avisoMaiorEmTelaGrande && window.innerWidth >= LARGURA_GRANDE ? 1.5 : 1);
  const DISTANCIA_DO_CANTO = 40; // px do topo e da esquerda da janela até a moldura do aviso
  /* f = 1: 40px de altura (48px com a moldura); f = 1,5: 60px (72px com a moldura) */
  const estiloAviso = (f) => 'all:initial;position:fixed;top:' + DISTANCIA_DO_CANTO + 'px;left:' + DISTANCIA_DO_CANTO + 'px;margin:' + 4 * f + 'px;' +
    'z-index:2147483647;display:flex;align-items:center;gap:16px;box-sizing:border-box;height:' + 40 * f + 'px;max-width:calc(90vw - ' + 8 * f + 'px);' +
    'padding:' + 7 * f + 'px ' + 14 * f + 'px ' + 9 * f + 'px;border-radius:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;' +
    'font:600 ' + 14 * f + 'px/' + 24 * f + 'px ui-monospace,Menlo,monospace;pointer-events:none;';
  /* Moldura em degraus: quatro sombras sem desfoque, uma de cada lado, deixam os cantos recortados */
  const moldura = (cor, l) => 'box-shadow:0 -' + l + 'px 0 0 ' + cor + ',0 ' + l + 'px 0 0 ' + cor + ',-' + l + 'px 0 0 0 ' + cor + ',' + l + 'px 0 0 0 ' + cor + ';';
  /* Tema único dos avisos: fundo grafite, letras brancas e moldura cinza-clara */
  const CORES_AVISO = { fundo: '#28282c', texto: '#ffffff', moldura: '#9a9a9a' };
  /* Texto escondido para os leitores de tela quando o aviso é desenhado em pixels */
  const LEGENDA_OCULTA = 'all:initial;position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;pointer-events:none;';
  const LEGENDA_VISIVEL = 'all:initial;display:block;min-width:0;font:inherit;color:inherit;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none;';
  const SETINHA = '▶ ';

  /*
   * Texto desenhado no aviso: com usarIcones, o "Script Ativado" vira só o
   * ícone ⏻ (estado); sem ícone, o aviso começa com a setinha. O texto por
   * extenso continua sendo o que o leitor de tela lê.
   */
  const ICONE_DO_ESTADO = { 'Script Ativado': '⏻' };
  const SEPARADOR_DESENHADO = ' \u2009·\u2009 ';

  function textoDesenhado (texto) {
    if (!OPCOES.usarIcones) return SETINHA + texto.split(' · ').join(SEPARADOR_DESENHADO);
    let comIcone = false;
    const partes = texto.split(' · ').map((parte, n) => {
      const nova = ICONE_DO_ESTADO[parte];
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

  /* --- alfabeto de pixels dos avisos (o mesmo em todos os scripts) */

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
      '▶': '#...|##..|###.|####|###.|##..|#...'
    };

    /* Ícones (só no Controle de Vídeo, por enquanto), na altura das maiúsculas */
    const ICONES = {
      '⏩': '#...#...|##..##..|###.###.|########|###.###.|##..##..|#...#...', /* velocidade */
      '⏸': '##..##|##..##|##..##|##..##|##..##|##..##|##..##', /* pausado */
      '🔇': '...#........|..##.##..##.|####..####..|####...##...|####..####..|..##.##..##.|...#........', /* mudo: alto-falante e um x grosso (diferente da letra x) */
      '⏵': '#.....|###...|#####.|######|#####.|###...|#.....', /* reproduzindo (play), maior que a setinha */
      '🔊': '...#.....#.|..##..#...#|####...#..#|####...#..#|####...#..#|..##..#...#|...#.....#.', /* som ligado: alto-falante com duas ondas */
      '⛶': '###.###|#.....#|#.....#|.......|#.....#|#.....#|###.###', /* tela cheia */
      '⧉': '#########|#.......#|#.......#|#...###.#|#...###.#|#.......#|#########', /* Picture in Picture */
      '↻': '..###.#|.#...##|#...###|#......|#.....#|.#...#.|..###..', /* avanço */
      '↺': '#.###..|##...#.|###...#|......#|#.....#|.#...#.|..###..', /* retrocesso */
      '⏻': '...#...|.#.#.#.|#..#..#|#..#..#|#.....#|.#...#.|..###..', /* script ativado: botão de ligar */
      '▣': '#######|#.....#|#.###.#|#.###.#|#.###.#|#.....#|#######', /* tamanho do vídeo na tela cheia: o vídeo dentro da tela */
      '⌖': '###########|#.........#|#.####....#|#.####....#|#.####....#|#.........#|###########', /* posição: a barra de progresso, em miniatura */
      '◇': '...#...|..#.#..|.#...#.|#.....#|.#...#.|..#.#..|...#...', /* rotação: o quadro girado (losango) */
      '\u2009': '.|.|.|.|.|.|.' /* espaço fino: dá mais respiro em volta do " · " */
    };
    Object.assign(FONTE, ICONES);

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
  let glifos = null; /* alfabeto pronto, montado no primeiro uso */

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
   * fora do alfabeto ou um texto que não cabe (aí usa-se a fonte do sistema).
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

  /* A página está invertida por um filtro no <html> (de outra extensão de tema escuro, por exemplo)? */
  function paginaInvertida () {
    try {
      return /invert\(/.test(getComputedStyle(document.documentElement).filter || '');
    } catch (err) {
      return false;
    }
  }

  function fullscreenElement () {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }

  // --- aviso na tela (só o "Script Ativado")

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
    if (!aviso) criarAviso('pre-carregar-paginas-aviso');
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

  // --- faixa entre as páginas

  /*
   * Plaquinha de pixels entre uma página e outra ("Página 2"), no mesmo visual
   * do aviso, mas dentro da página (rola junto, não é fixa). Ela imita o tipo
   * da lista onde entra: linha numa tabela, item numa lista e bloco nas
   * outras, ocupando a largura toda (também em grades e em colunas flexíveis).
   * Não recebe cliques.
   */
  function criarFaixa (texto, lista) {
    const f = fatorAviso();
    const cores = CORES_AVISO;
    const tag = lista.tagName;
    const emTabela = tag === 'TBODY' || tag === 'THEAD' || tag === 'TFOOT' || tag === 'TABLE';
    const externo = document.createElement(emTabela ? 'tr' : (tag === 'UL' || tag === 'OL') ? 'li' : 'div');
    externo.setAttribute(MARCA, 'faixa');
    let dentro = externo;
    if (emTabela) {
      externo.style.cssText = 'all:initial;display:table-row;';
      dentro = document.createElement('td');
      dentro.colSpan = 1000;
      dentro.style.cssText = 'all:initial;display:table-cell;';
      externo.appendChild(dentro);
    } else {
      externo.style.cssText = 'all:initial;display:block;box-sizing:border-box;width:100%;grid-column:1 / -1;flex:0 0 100%;list-style:none;pointer-events:none;';
    }
    const linha = document.createElement('div');
    linha.style.cssText = 'all:initial;display:flex;justify-content:center;box-sizing:border-box;width:100%;padding:' + 24 * f + 'px 0;pointer-events:none;' +
      (paginaInvertida() ? 'filter:hue-rotate(180deg) invert(1);' : '');
    const placa = document.createElement('div');
    placa.setAttribute('role', 'separator');
    placa.setAttribute('aria-label', texto);
    placa.style.cssText = 'all:initial;display:flex;align-items:center;box-sizing:border-box;height:' + 40 * f + 'px;margin:' + 4 * f + 'px;' +
      'padding:' + 7 * f + 'px ' + 14 * f + 'px ' + 9 * f + 'px;border-radius:0;max-width:calc(90% - ' + 8 * f + 'px);overflow:hidden;' +
      'font:600 ' + 14 * f + 'px/' + 24 * f + 'px ui-monospace,Menlo,monospace;pointer-events:none;' +
      'background:' + cores.fundo + ';color:' + cores.texto + ';' + moldura(cores.moldura, 4 * f);
    const cv = document.createElement('canvas');
    cv.setAttribute('aria-hidden', 'true');
    const leg = document.createElement('span');
    placa.append(cv, leg);
    linha.appendChild(placa);
    dentro.appendChild(linha);
    const emPixels = !!desenharPixels(cv, texto, cores.texto, Math.max(120, Math.min(window.innerWidth * 0.8, 600)));
    if (!emPixels) cv.style.cssText = 'all:initial;display:none;';
    leg.style.cssText = emPixels ? LEGENDA_OCULTA : LEGENDA_VISIVEL;
    leg.textContent = emPixels ? texto : SETINHA + texto;
    return externo;
  }

  // ---------------------------------------------------------------------
  //  Formas de carregar de antemão (reserva, sem rolagem sem fim)
  // ---------------------------------------------------------------------
  function suportaRegrasDeEspeculacao() {
    try { return !!(HTMLScriptElement.supports && HTMLScriptElement.supports('speculationrules')); }
    catch (_) { return false; }
  }

  function suportaLinkPrefetch() {
    try { return document.createElement('link').relList.supports('prefetch'); }
    catch (_) { return false; }
  }

  // Chromium: regras de especulação. O JSON vai por textContent.
  function carregarComRegras(urls) {
    const regras = OPCOES.montarPaginaInteira
      ? { prerender: [{ source: 'list', urls, eagerness: 'immediate' }] }
      : { prefetch: [{ source: 'list', urls, eagerness: 'immediate' }] };
    const s = document.createElement('script');
    s.type = 'speculationrules';
    try {
      s.textContent = JSON.stringify(regras);
    } catch (_) { // sites com Trusted Types não aceitam o texto das regras: cai para o prefetch simples
      carregarSemRegras(urls);
      return;
    }

    // Se a CSP do site bloquear as regras, cai para o prefetch simples
    let bloqueado = false;
    const aoBloquear = (e) => {
      if (bloqueado) return;
      const d = e.effectiveDirective || e.violatedDirective || '';
      if (d.indexOf('script-src') === 0 && e.blockedURI === 'inline') {
        bloqueado = true;
        log('a CSP do site bloqueou as regras; usando o prefetch simples');
        try { s.remove(); } catch (_) {}
        carregarSemRegras(urls);
      }
    };
    document.addEventListener('securitypolicyviolation', aoBloquear);
    setTimeout(() => document.removeEventListener('securitypolicyviolation', aoBloquear), 2000);

    try {
      (document.head || document.documentElement).appendChild(s);
    } catch (_) { /* sites com Trusted Types não aceitam o texto das regras */ }
    log(OPCOES.montarPaginaInteira ? 'montando (prerender):' : 'baixando (prefetch):', urls);
  }

  // Sem regras de especulação: <link rel="prefetch"> ou, se nem isso houver
  // (Safari), um pedido em baixa prioridade que deixa o HTML no cache.
  function carregarSemRegras(urls) {
    if (suportaLinkPrefetch()) {
      urls.forEach((url) => {
        const l = document.createElement('link');
        l.rel = 'prefetch';
        l.href = url;
        (document.head || document.documentElement).appendChild(l);
      });
      log('baixando (link prefetch):', urls);
      return;
    }
    urls.forEach((url) => {
      try {
        fetch(url, { credentials: 'include', priority: 'low', cache: 'default' })
          .then((r) => { log('baixada:', url, r.status); return r.blob(); })
          .catch((e) => log('falhou:', url, e));
      } catch (e) { log('falhou:', url, e); }
    });
  }

  function carregarDeAntemao(urls) {
    if (suportaRegrasDeEspeculacao()) carregarComRegras(urls);
    else carregarSemRegras(urls);
  }

  // Endereços da reserva (só em endereços com page=N, como nas versões 0.1 a 0.3)
  function enderecoDaProximaReserva() {
    if (!padraoAtual) return null;
    const achado = acharProxima(document, location.href);
    if (achado) return achado.href;
    return OPCOES.soComLinkParaProxima ? null : enderecoDoNumero(atual, padraoAtual, padraoAtual.numero + 1);
  }

  function enderecoDaAnterior() {
    if (!padraoAtual) return null;
    const achado = acharAnterior(document, location.href);
    if (achado) return achado;
    return padraoAtual.numero - 1 >= 1 ? enderecoDoNumero(atual, padraoAtual, padraoAtual.numero - 1) : null;
  }

  let anteriorFeita = false;
  function prepararAnterior() {
    if (anteriorFeita) return;
    anteriorFeita = true;
    const anterior = OPCOES.manterAnteriorCarregada ? enderecoDaAnterior() : null;
    if (anterior) carregarDeAntemao([anterior]);
  }

  let reservaFeita = false;
  function tentarReserva() {
    prepararAnterior();
    if (reservaFeita) return true;
    const proxima = enderecoDaProximaReserva();
    if (!proxima) return false;
    reservaFeita = true;
    carregarDeAntemao([proxima]);
    return true;
  }

  // Se o link da próxima ainda não existe, observa só os elementos novos, no
  // máximo uma vez por quadro, por até ESPERA_PELO_LINK_MS.
  function esperarPeloLink(aoAchar, aoDesistir) {
    let pendente = false;
    let acabou = false;
    const obs = new MutationObserver(() => {
      if (pendente || acabou) return;
      pendente = true;
      requestAnimationFrame(() => {
        pendente = false;
        if (!acabou && aoAchar()) { acabou = true; obs.disconnect(); }
      });
    });
    obs.observe(document.documentElement, { childList: true, subtree: true });
    setTimeout(() => { obs.disconnect(); if (!acabou) { acabou = true; aoDesistir(); } }, ESPERA_PELO_LINK_MS);
  }

  function modoReserva() {
    if (!padraoAtual) return;
    if (!tentarReserva()) {
      esperarPeloLink(tentarReserva, () => { if (!reservaFeita) log('nenhum link para a próxima página: nada a fazer'); });
    }
  }

  // ---------------------------------------------------------------------
  //  Rolagem sem fim
  // ---------------------------------------------------------------------
  let estado = null;      // a lista encontrada e o andamento; null enquanto não achou
  let iniciado = false;
  let pronta = null;      // próxima página já baixada e lida, esperando a hora de entrar
  let carregando = null;  // promessa do download em andamento
  let anexando = false;
  let agendado = false;
  let ouvindo = false;
  const visitadas = new Set([semHash(atual)]);
  const impressoes = new Set();
  const paginasEscondidas = []; // [elemento, display anterior, prioridade]

  function ultimoVisivel() {
    let el = estado.ultimo;
    for (let i = 0; el && i < 20; i++, el = el.previousElementSibling) {
      if (el.getBoundingClientRect().height > 0) return el;
    }
    return estado.ultimo;
  }

  function verificar() {
    if (!ativo || !estado || estado.encerrado || estado.parado || anexando) return;
    if (document.visibilityState !== 'visible') return;
    if (semHash(new URL(location.href)) !== estado.endereco) { encerrar('o endereço da página mudou'); return; }
    if (!estado.lista.isConnected) { encerrar('a lista saiu da página'); return; }
    prepararProxima();
    const ref = ultimoVisivel();
    if (!ref) return;
    if (ref.getBoundingClientRect().bottom - window.innerHeight <= MARGEM_DO_FIM * window.innerHeight) anexar();
  }

  function aoRolar() {
    if (agendado) return;
    agendado = true;
    requestAnimationFrame(() => { agendado = false; verificar(); });
  }

  function ouvir(sim) {
    if (sim === ouvindo) return;
    ouvindo = sim;
    const f = sim ? 'addEventListener' : 'removeEventListener';
    window[f]('scroll', aoRolar, { passive: true });
    window[f]('resize', aoRolar, { passive: true });
  }

  function esconderPaginacaoDoSite() {
    if (!OPCOES.esconderPaginacao || !estado.proximaEl || estado.paginacaoEscondida) return;
    const area = estado.proximaEl.closest(PAGINACAO);
    if (!area || area === document.body || area.contains(estado.lista)) return;
    paginasEscondidas.push([area, area.style.getPropertyValue('display'), area.style.getPropertyPriority('display')]);
    area.style.setProperty('display', 'none', 'important');
    estado.paginacaoEscondida = true;
  }

  function mostrarPaginacaoDoSite() {
    while (paginasEscondidas.length) {
      const [el, valor, prioridade] = paginasEscondidas.pop();
      if (valor) el.style.setProperty('display', valor, prioridade); else el.style.removeProperty('display');
    }
    if (estado) estado.paginacaoEscondida = false;
  }

  // Para de juntar páginas. As que já entraram ficam; os botões do site voltam.
  function encerrar(motivo) {
    log('rolagem sem fim encerrada:', motivo);
    if (!estado || estado.encerrado) return;
    estado.encerrado = true;
    ouvir(false);
    mostrarPaginacaoDoSite();
    pronta = null;
  }

  function pausar() {
    if (!estado || estado.encerrado) return;
    estado.parado = true;
    ouvir(false);
    mostrarPaginacaoDoSite();
  }

  function retomar() {
    if (!estado || estado.encerrado) return;
    estado.parado = false;
    ouvir(true);
    if (estado.paginas > 0) esconderPaginacaoDoSite();
    verificar();
  }

  function prepararProxima() {
    if (!estado || carregando || pronta || estado.encerrado || estado.fim || estado.falha || !estado.proximaUrl) return;
    if (OPCOES.limiteDePaginas > 0 && estado.paginas >= OPCOES.limiteDePaginas) { encerrar('limite de páginas'); return; }
    const url = estado.proximaUrl;
    if (visitadas.has(url)) { estado.fim = true; return; }
    log('baixando a próxima página:', url);
    carregando = baixar(url)
      .then((r) => {
        imagensDosScripts(r.doc);
        const pag = extrair(r.doc, r.url);
        if (!pag) throw new Error('não achei a lista nessa página');
        const imp = impressaoDosItens(pag.itens);
        if (impressoes.has(imp)) throw new Error('a página repete o que já entrou');
        pag.impressao = imp;
        pronta = pag;
      })
      .catch((e) => { log('falhou:', url, e && e.message ? e.message : e); estado.falha = true; })
      .then(() => { carregando = null; });
  }

  // Lê, na página baixada, os itens da mesma lista
  function extrair(doc, url) {
    let alvo = null;
    for (const sel of estado.seletores) {
      let achados;
      try { achados = doc.querySelectorAll(sel); } catch (_) { continue; }
      if (achados.length === 1) { alvo = achados[0]; break; }
    }
    if (!alvo) return null;
    let itens = Array.prototype.filter.call(alvo.children, (c) =>
      !IGNORAR.has(c.tagName) && c.tagName !== 'H1' && !c.hidden && c.style.display !== 'none' && !c.matches(PAGINACAO) &&
      !(c.tagName === 'TR' && c.querySelector('th') && !c.querySelector('td')));
    if (estado.soDoGrupo) itens = itens.filter((c) => estado.assinaturas.has(assinatura(c)));
    if (!itens.length) return null;
    const proxima = acharProxima(doc, url);
    return { itens, url, doc, proximaUrl: proxima ? proxima.href : null };
  }

  // Estilos (<style>) da página baixada que esta página ainda não tem. O Google, por
  // exemplo, manda em cada página só os estilos dos resultados que aparecem nela: sem
  // eles, um vídeo da página 2 aparece desmontado. Os de <noscript> ficam de fora (são
  // para quem não roda JavaScript e esconderiam a página toda).
  let estilosConhecidos = null;
  function trazerEstilos(doc) {
    if (!OPCOES.trazerEstilos) return;
    if (!estilosConhecidos) estilosConhecidos = new Set(Array.prototype.map.call(document.querySelectorAll('style'), (s) => s.textContent));
    let n = 0;
    for (const s of doc.querySelectorAll('style')) {
      const texto = s.textContent || '';
      if (!texto.trim() || estilosConhecidos.has(texto) || s.closest('noscript, template')) continue;
      estilosConhecidos.add(texto);
      const novo = document.createElement('style');
      novo.setAttribute(MARCA, 'estilo');
      const midia = s.getAttribute('media');
      if (midia) novo.setAttribute('media', midia);
      novo.textContent = texto;
      try { (document.head || document.documentElement).appendChild(novo); n++; } catch (_) { /* a CSP do site não deixou */ }
    }
    if (n) log('estilos trazidos da página seguinte:', n);
  }

  function inserir(pag) {
    const { lista } = estado;
    const numero = (() => { const p = padraoDaPagina(new URL(pag.url)); return p ? p.numero : estado.numeroInicial + estado.paginas + 1; })();
    const frag = document.createDocumentFragment();
    if (OPCOES.faixaEntrePaginas) {
      const faixa = criarFaixa('Página ' + numero, lista);
      estado.faixas.push(faixa);
      frag.appendChild(faixa);
    }
    let ultimo = null;
    for (const item of pag.itens) {
      const no = document.importNode(item, true);
      preparar(no, pag.url);
      frag.appendChild(no);
      ultimo = no;
    }
    trazerEstilos(pag.doc);
    const ponto = estado.ponto && estado.ponto.parentNode === lista ? estado.ponto : null;
    lista.insertBefore(frag, ponto);
    estado.ultimo = ultimo || estado.ultimo;
    estado.paginas += 1;
    visitadas.add(pag.url);
    impressoes.add(pag.impressao);
    esconderPaginacaoDoSite();
    log('página juntada:', pag.url, '(' + pag.itens.length + ' itens)');
  }

  async function anexar() {
    if (anexando || !ativo || !estado || estado.encerrado || estado.parado) return false;
    anexando = true;
    let juntou = false;
    try {
      if (!pronta) {
        if (estado.falha && !estado.tentouDeNovo) { estado.falha = false; estado.tentouDeNovo = true; } // uma segunda chance, na hora de usar
        prepararProxima();
        if (carregando) await carregando;
      }
      if (!ativo || !estado || estado.encerrado || estado.parado) return false;
      if (!pronta) {
        if (estado.encerrado) return false;
        if (estado.falha) {
          const primeira = estado.paginas === 0;
          encerrar('a próxima página não pôde ser juntada');
          if (primeira) modoReserva();
        } else encerrar('sem mais páginas');
        return false;
      }
      const pag = pronta;
      pronta = null;
      inserir(pag);
      juntou = true;
      const proxima = pag.proximaUrl && !visitadas.has(pag.proximaUrl) ? pag.proximaUrl : null;
      estado.proximaUrl = proxima;
      if (!proxima) {
        estado.fim = true;
        if (OPCOES.faixaEntrePaginas) {
          const faixa = criarFaixa('Última Página', estado.lista);
          estado.lista.insertBefore(faixa, estado.ponto && estado.ponto.parentNode === estado.lista ? estado.ponto : null);
          estado.ultimo = faixa;
        }
        encerrar('última página');
      } else if (OPCOES.limiteDePaginas > 0 && estado.paginas >= OPCOES.limiteDePaginas) {
        encerrar('limite de páginas');
      } else {
        prepararProxima();
      }
    } finally {
      anexando = false;
      if (juntou) setTimeout(verificar, PAUSA_ENTRE_PAGINAS_MS);
    }
    return juntou;
  }

  // Procura a lista e prepara o estado. Devolve false se não deu.
  function prepararEstado(achado) {
    const lista = acharLista(achado.el);
    if (!lista) { log('não achei a lista principal da página'); return false; }
    const seletores = caminhos(lista.el);
    if (!seletores.length) { log('não consegui descrever o caminho da lista'); return false; }
    const grupo = lista.grupo;
    const ultimoDoGrupo = grupo[grupo.length - 1];
    estado = {
      lista: lista.el,
      seletores,
      assinaturas: new Set(grupo.map(assinatura)),
      soDoGrupo: lista.fracao >= 0.9,
      ponto: ultimoDoGrupo.nextElementSibling,
      ultimo: ultimoDoGrupo,
      proximaEl: achado.el,
      proximaUrl: achado.href,
      endereco: semHash(new URL(location.href)),
      numeroInicial: padraoAtual ? padraoAtual.numero : 1,
      paginas: 0,
      faixas: [],
      fim: false,
      falha: false,
      tentouDeNovo: false,
      parado: false,
      encerrado: false,
      paginacaoEscondida: false,
    };
    impressoes.add(impressaoDosItens(grupo));
    log('lista achada:', seletores[0], '(' + grupo.length + ' itens); próxima:', achado.href);
    return true;
  }

  function localizar() {
    const achado = acharProxima(document, location.href);
    if (!achado) return false;
    if (!prepararEstado(achado)) { modoReserva(); return true; }
    ouvir(true);
    prepararProxima();
    verificar();
    return true;
  }

  function iniciar() {
    if (!ativo) return;
    if (iniciado) { retomar(); return; }
    iniciado = true;
    if (!OPCOES.anexarPaginas) { modoReserva(); return; }
    prepararAnterior();
    if (!localizar()) {
      esperarPeloLink(localizar, () => {
        if (!estado) { log('nenhum link para a próxima página: nada a fazer'); modoReserva(); }
      });
    }
  }

  // Espera a página atual terminar de carregar, ficar ociosa e visível.
  // Numa página que está sendo montada escondida (prerender), espera ela
  // ser aberta de fato.
  function quandoPronto(fn) {
    const ocioso = () => {
      if (window.requestIdleCallback) requestIdleCallback(fn, { timeout: 2000 });
      else setTimeout(fn, 300);
    };
    const visivel = () => {
      if (!OPCOES.soComAbaVisivel || document.visibilityState === 'visible') { ocioso(); return; }
      const aoMudar = () => {
        if (document.visibilityState !== 'visible') return;
        document.removeEventListener('visibilitychange', aoMudar);
        ocioso();
      };
      document.addEventListener('visibilitychange', aoMudar);
    };
    const aberto = () => {
      if (document.prerendering) {
        document.addEventListener('prerenderingchange', visivel, { once: true });
      } else visivel();
    };
    if (document.readyState === 'complete') aberto();
    else window.addEventListener('load', aberto, { once: true });
  }

  // ---------------------------------------------------------------------
  //  Atalhos ⇧N, ⇧P e ⌥⇧P
  // ---------------------------------------------------------------------
  // Campos de digitação. Barras (range), caixas de marcar e botões não
  // contam: as letras continuam sendo atalhos depois de um clique neles.
  const NAO_DIGITACAO = /^(range|checkbox|radio|button|submit|reset|image|file|color)$/i;
  function digitando(e) {
    const caminho = e.composedPath ? e.composedPath() : [e.target];
    for (const el of caminho) {
      if (!el || el.nodeType !== 1) continue;
      if (el.isContentEditable) return true;
      const tag = el.tagName;
      if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
      if (tag === 'INPUT' && !NAO_DIGITACAO.test(el.type || '')) return true;
    }
    return false;
  }

  function irPara(el) {
    try { el.scrollIntoView({ block: 'start' }); } catch (_) { el.scrollIntoView(true); }
  }

  const juntando = () => !!estado && ativo && iniciado;

  // ⇧N: a faixa da próxima página, abaixo do que você vê; sem ela, junta a seguinte
  function proximaJuntada(e) {
    if (!juntando()) return false;
    const abaixo = estado.faixas.find((f) => f.isConnected && f.getBoundingClientRect().top > 40);
    if (abaixo) { e.preventDefault(); e.stopImmediatePropagation(); irPara(abaixo); return true; }
    if (estado.encerrado || estado.parado || estado.fim || !estado.proximaUrl) return false;
    e.preventDefault();
    e.stopImmediatePropagation();
    anexar().then((juntou) => {
      const ultima = estado.faixas[estado.faixas.length - 1];
      if (juntou && ultima && ultima.isConnected) irPara(ultima);
    });
    return true;
  }

  // ⇧P: o início da página que você está lendo (ou o da anterior, se já está nele)
  function anteriorJuntada(e) {
    if (!juntando() || !estado.faixas.length) return false;
    let acima = null;
    for (const f of estado.faixas) {
      if (f.isConnected && f.getBoundingClientRect().top < -20) acima = f;
    }
    if (!acima) return false;
    e.preventDefault();
    e.stopImmediatePropagation();
    irPara(acima);
    return true;
  }

  function alternar() {
    if (ativo) {
      ativo = false;
      gravarDesligado(true);
      pausar();
      esconderAvisoDeLigado();
    } else {
      ativo = true;
      gravarDesligado(false);
      mostrarAviso('Script Ativado');
      iniciar();
    }
  }

  const ehAtalhoDeLigar = (e) => e.altKey && e.shiftKey && !e.metaKey && !e.ctrlKey && (e.code === 'KeyP' || e.key === 'P' || e.key === 'p');

  function aoTeclar(e) {
    if (e.defaultPrevented || e.isComposing) return;
    if (ehAtalhoDeLigar(e)) {
      if (digitando(e)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) alternar();
      return;
    }
    if (!OPCOES.atalhos || !ativo || e.repeat) return;
    if (!e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) return;
    const tecla = (e.key || '').toLowerCase();
    if (tecla !== 'n' && tecla !== 'p') return;
    if (digitando(e)) return;
    if (tecla === 'n' ? proximaJuntada(e) : anteriorJuntada(e)) return;
    if (estado && estado.paginas > 0 && tecla === 'n') return; // com páginas juntadas, a "próxima" do site já está no fim da lista
    let destino = null;
    try { destino = tecla === 'n' ? enderecoDaProximaReserva() : enderecoDaAnterior(); } catch (_) {}
    if (!destino) { log('sem ' + (tecla === 'n' ? 'próxima' : 'anterior') + ': a tecla segue para o site'); return; }
    e.preventDefault();
    e.stopImmediatePropagation();
    log('indo para:', destino);
    location.assign(destino);
  }

  window.addEventListener('keydown', aoTeclar, true);

  if (ativo) quandoPronto(iniciar);
  else log('desligado neste site (⌥⇧P liga de novo)');
})();
