// ==UserScript==
// @name         Reddit
// @namespace    reddit
// @version      0.9
// @description  Deixa o Reddit novo mais limpo e calmo: sem posts promovidos, coluna da direita, recomendações de comunidades, avisos de app e de login e prêmios; leitura mais confortável, pensada para TDAH; ⇧O abre o post selecionado numa aba nova e ⇧N/⇧P levam ao próximo/anterior vídeo. Os outros atalhos de vídeo ficam no Controle de Vídeo. Leve: quase tudo é CSS.
// @author       vinivondegurechaff e Claude (Anthropic)
// @match        https://www.reddit.com/*
// @match        https://reddit.com/*
// @run-at       document-start
// @grant        none
// @inject-into  auto
// @noframes
// @updateURL    https://raw.githubusercontent.com/vinivondegurechaff/userscripts/main/reddit.user.js
// @downloadURL  https://raw.githubusercontent.com/vinivondegurechaff/userscripts/main/reddit.user.js
// ==/UserScript==

(function () {
  'use strict';

  // =====================================================================
  //  OPÇÕES
  //  true liga, false desliga. Depois de mudar, salve o script no AdGuard
  //  e recarregue o Reddit.
  // =====================================================================
  const OPCOES = {
    // ----- Limpeza -----
    esconderPromovidos: true,             // posts promovidos e anúncios no feed e nos comentários
    esconderLateral: true,                // coluna da direita (comunidades populares, posts recentes etc.)
    centralizarConteudo: true,            // centraliza o feed quando a coluna da direita está escondida
    esconderRecomendacoes: true,          // blocos de comunidades recomendadas no meio do feed
    esconderAvisosApp: true,              // botões, barras e janelas para baixar o app
    esconderAvisosLogin: true,            // janela "Continuar com o Google" que aparece sozinha
    esconderPremios: true,                // botão de prêmios e o fundo dourado dos comentários premiados
    esconderLogo: false,                  // logo do Reddit no canto da barra de cima (true esconde)

    // ----- Leitura (pensado para TDAH) -----
    paginaMaior: false,                   // página 15% maior por zoom de CSS. Desligada: no Safari entortava o cabeçalho; use o zoom do Safari (⌘+ = 115%), que ele lembra por site
    reduzirMovimento: true,               // corta animações e transições
    textoConfortavel: true,               // mais espaço entre linhas e linhas mais curtas nos textos
    textoBranco: true,                    // no tema escuro, texto dos posts e comentários na cor COR_DO_TEXTO (creme #EDE7D6, a mesma do Modo Escuro e do X)
    esconderBarraFixaDeComentario: true,  // barra de comentar que fica presa no rodapé ao rolar um post
    esconderJogos: true,                  // seção de jogos no menu da esquerda

    // ----- Vídeos -----
    navegarEntreVideos: true,             // ⇧N / ⇧P: próximo / anterior vídeo (⇧← e ⇧→ giram o vídeo em tela cheia, no Controle de Vídeo) (os outros atalhos estão no Controle de Vídeo)
    abrirEmSegundoPlano: true,            // ⇧O abre o post selecionado (com J/K) numa aba nova

    // ----- Avisos -----
    usarIcones: true,          // avisos de estado e de valor com ícones de pixels, como no Controle de Vídeo (false = todos em texto)
    avisoMaiorEmTelaGrande: true, // em janelas com 2.500 px de largura ou mais, o aviso fica 1,5 vez maior (pixels de 3 px)

    // ----- Avançado -----
    diagnostico: false,                   // mensagens no console
  };

  const VERSAO = '0.9';
  const LARGURA_MAXIMA = 675;   // largura máxima do feed centralizado, em pixels
  const ESCALA_DA_PAGINA = 1.15;  // tamanho da página com paginaMaior (1.15 = 115%; 1.25 = 125%)
  const COR_DO_TEXTO = '#EDE7D6'; // cor do texto com textoBranco: creme, a mesma do Modo Escuro e do X (até a v0.7, #EAE4D3; antes, '#ffffff', branco puro)

  const log = (...a) => OPCOES.diagnostico && console.log('[Reddit]', ...a);

  // Em document-start o <html> às vezes ainda não existe
  function quandoHouverRaiz(fn) {
    if (document.documentElement) { fn(); return; }
    new MutationObserver((_, o) => {
      if (!document.documentElement) return;
      o.disconnect();
      fn();
    }).observe(document, { childList: true });
  }

  // =====================================================================
  //  CSS
  //  Só entra o CSS das opções ligadas. Esconder por CSS custa quase nada:
  //  o navegador aplica as regras sozinho quando cada elemento aparece,
  //  sem o script precisar varrer a página.
  // =====================================================================
  const ESCONDER = '{ display: none !important; }';
  // Texto dentro dos posts e comentários que herda a cor da caixa (textoBranco).
  // Os links (a) ficam de fora; os spoilers (.md-spoiler-text) também, para
  // não aparecerem antes do clique.
  const HERDAR_COR = ':is(p, li, ul, ol, div, blockquote, pre, td, th, h1, h2, h3, h4, h5, h6, strong, em, span, code):not(.md-spoiler-text)';

  const BLOCOS = {
    esconderPromovidos: `
      shreddit-ad-post,
      shreddit-comments-page-ad,
      shreddit-comment-tree-ad,
      div[data-before-content="advertisement"],
      faceplate-tracker[noun="static_left_rail_banner"],
      [data-faceplate-tracking-context*='"promoted":true'],
      .premium-banner, .premium-banner-outer,
      article:has(> shreddit-ad-post),
      article:has(> shreddit-ad-post) + hr ${ESCONDER}`,

    esconderLateral: `
      #right-sidebar-container ${ESCONDER}`,

    // zoom aumenta tudo junto (texto, ícones, espaços e a coluna dos posts),
    // como o zoom do navegador. overflow-x: clip evita a barra de rolagem
    // lateral se alguma parte do Reddit medir a largura pela janela (vw).
    paginaMaior: `
      html {
        zoom: ${ESCALA_DA_PAGINA} !important;
        overflow-x: clip !important;
      }`,

    esconderLogo: `
      #reddit-logo ${ESCONDER}`,

    esconderRecomendacoes: `
      in-feed-community-recommendations ${ESCONDER}`,

    esconderAvisosApp: `
      [id^="xpromo-"],
      .configured-xpromo,
      shreddit-async-loader[bundlename="bottom_bar_xpromo"],
      shreddit-async-loader[bundlename="app_selector"],
      shreddit-experience-tree,
      faceplate-tracker[source="xpromo"],
      span[data-part="get-app-btn"],
      #sticky-community-header-open-app-cta,
      #nsfw-qr-dialog,
      div.prompt:has(slot[name="view-in-app-button"]) ${ESCONDER}`,

    esconderAvisosLogin: `
      #credential_picker_container,
      #credential_picker_iframe ${ESCONDER}`,

    esconderPremios: `
      award-button ${ESCONDER}`,

    // As transições ficam com 0 s, e não com um tempo mínimo: um tempo mínimo
    // vale para todas as propriedades de todos os elementos e, a cada mudança
    // grande de estilo (troca de tema, janela redimensionada), o navegador
    // criava milhares de transições minúsculas e travava por um instante.
    reduzirMovimento: `
      *, *::before, *::after {
        animation-duration: 0.01ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: 0s !important;
        transition-delay: 0s !important;
        scroll-behavior: auto !important;
      }`,

    textoConfortavel: `
      [slot="text-body"],
      shreddit-post-text-body,
      div[slot="comment"] {
        line-height: 1.6 !important;
        max-width: 70ch;
      }
      [slot="text-body"] p,
      div[slot="comment"] p { margin-bottom: 0.8em !important; }`,

    // Só no tema escuro (o script marca o <html> com "rl-temaEscuro"). A caixa
    // do texto fica branca e o que está dentro dela herda a cor: o que está
    // dentro de um link herda a cor do link, e os spoilers continuam escondidos.
    // Uma linha por caixa, sem :is() na frente, para o navegador descartar
    // depressa os elementos que estão fora dos posts e comentários.
    textoBranco: `
      html.rl-temaEscuro [slot="text-body"],
      html.rl-temaEscuro shreddit-post-text-body,
      html.rl-temaEscuro div[slot="comment"] {
        color: ${COR_DO_TEXTO} !important;
      }
      html.rl-temaEscuro [slot="text-body"] ${HERDAR_COR},
      html.rl-temaEscuro shreddit-post-text-body ${HERDAR_COR},
      html.rl-temaEscuro div[slot="comment"] ${HERDAR_COR} {
        color: inherit !important;
      }`,

    esconderBarraFixaDeComentario: `
      #sticky-comment-composer-wrapper.bottom-0 ${ESCONDER}`,

    esconderJogos: `
      faceplate-tracker[noun="games_drawer"],
      faceplate-tracker[noun="games_drawer"] + hr ${ESCONDER}`,
  };

  const estilo = document.createElement('style');
  estilo.id = 'reddit-limpo';
  estilo.textContent = Object.keys(BLOCOS).filter(k => OPCOES[k]).map(k => BLOCOS[k]).join('\n');
  quandoHouverRaiz(() => (document.head || document.documentElement).appendChild(estilo));

  // =====================================================================
  //  TEMA ESCURO OU CLARO?
  //  O texto branco só vale no tema escuro (no claro ele sumiria). O script
  //  olha a cor de fundo da página (do <body>, do <html> ou do aplicativo do
  //  Reddit, a primeira que não for transparente): fundo escuro, tema escuro.
  //  Se nenhuma tiver cor, usa a cor do texto (texto claro, tema escuro) e,
  //  por último, o modo escuro do macOS. Olha de novo só quando o <html>, o
  //  <body> ou o aplicativo do Reddit mudam de classe ou de estilo, como
  //  quando você troca o tema.
  // =====================================================================
  if (OPCOES.textoBranco) {
    const numeros = cor => (String(cor).match(/[\d.]+/g) || []).map(Number);
    const luminancia = n => (0.2126 * n[0] + 0.7152 * n[1] + 0.0722 * n[2]) / 255;
    const fundoDe = el => {
      if (!el) return null;
      const n = numeros(getComputedStyle(el).backgroundColor);
      if (n.length < 3 || (n.length >= 4 && n[3] === 0)) return null;   // transparente
      return luminancia(n);
    };
    const aplicativo = () => document.querySelector('shreddit-app');

    let temaAgendado = false;
    const verificarTema = () => {
      temaAgendado = false;
      if (!document.body) return;
      let fundo = fundoDe(document.body);
      if (fundo === null) fundo = fundoDe(document.documentElement);
      if (fundo === null) fundo = fundoDe(aplicativo());
      let escuro;
      if (fundo !== null) {
        escuro = fundo < 0.5;
      } else {
        const texto = numeros(getComputedStyle(document.body).color);
        escuro = texto.length >= 3 && luminancia(texto) > 0.5;
        if (!escuro && window.matchMedia) escuro = window.matchMedia('(prefers-color-scheme: dark)').matches;
      }
      if (document.documentElement.classList.contains('rl-temaEscuro') !== escuro) {
        document.documentElement.classList.toggle('rl-temaEscuro', escuro);
        log('tema', escuro ? 'escuro: texto branco ligado' : 'claro: texto original');
      }
    };
    const agendarTema = () => { if (!temaAgendado) { temaAgendado = true; requestAnimationFrame(verificarTema); } };
    const comecar = () => {
      const filtro = { attributes: true, attributeFilter: ['class', 'style'] };
      const vigia = new MutationObserver(agendarTema);
      vigia.observe(document.documentElement, filtro);
      vigia.observe(document.body, filtro);
      const app = aplicativo();
      if (app) vigia.observe(app, filtro);
      if (window.matchMedia) {
        const modo = window.matchMedia('(prefers-color-scheme: dark)');
        if (modo.addEventListener) modo.addEventListener('change', agendarTema);
      }
      agendarTema();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', comecar, { once: true });
    else comecar();
  }

  // =====================================================================
  //  DENTRO DOS POSTS (shadow DOM)
  //  O botão de prêmios dos posts fica dentro do "shadow DOM" de cada
  //  <shreddit-post>, onde o CSS da página não chega. Cada post recebe uma
  //  regra curta, uma vez só, quando aparece. Nos comentários o botão fica
  //  fora do shadow DOM e o CSS de cima já resolve.
  // =====================================================================
  const CSS_SOMBRA = OPCOES.esconderPremios ? `award-button ${ESCONDER}` : '';

  const HOSPEDEIROS = 'shreddit-post, shreddit-feed';
  const sombrasFeitas = new WeakSet();

  function estilizarSombra(host) {
    const sombra = host.shadowRoot;
    if (!sombra || sombrasFeitas.has(sombra)) return;
    sombrasFeitas.add(sombra);
    // Um <style> comum, e não adoptedStyleSheets: o Reddit redefine a lista
    // adotada quando monta o componente e apagaria a nossa.
    const s = document.createElement('style');
    s.textContent = CSS_SOMBRA;
    sombra.appendChild(s);
  }

  function tirarDourado(comentario) {
    if (comentario.hasAttribute('award-count')) comentario.removeAttribute('award-count');
  }

  const alvos = (no, seletor) => (no.matches(seletor) ? [no] : []).concat(Array.from(no.querySelectorAll(seletor)));

  function processarNo(no) {
    if (CSS_SOMBRA) for (const host of alvos(no, HOSPEDEIROS)) estilizarSombra(host);
    if (OPCOES.esconderPremios) for (const c of alvos(no, 'shreddit-comment[award-count]')) tirarDourado(c);
  }

  // =====================================================================
  //  PÁGINA MAIOR SEM CORTES
  //  O zoom também aumenta as medidas em "vw" (largura da janela): o
  //  cabeçalho do Reddit, que mede 100vw, passa a ser 15% mais largo que a
  //  janela. O logo e os botões da direita saem da tela, e a página ainda
  //  pode deslizar para o lado (com o foco ou a rolagem). Dois reparos:
  //  1) elementos mais largos que a janela (cabeçalho etc.) são encolhidos
  //     de volta para a largura da janela, e
  //  2) se a página deslizar para o lado, ela volta para a esquerda.
  //  A checagem é barata: olha só os elementos perto da raiz da página, ao
  //  carregar (4 vezes, para pegar o cabeçalho que chega depois) e ao
  //  redimensionar a janela.
  // =====================================================================
  const larguraAjustada = new WeakSet();

  // Candidatos: os elementos da parte de cima da página, descendo pelos
  // shadow DOMs abertos (até 8 níveis e 3000 elementos). Barras fixas e o
  // cabeçalho ficam aí; assim a checagem não olha a página inteira.
  function candidatosDeLargura(raiz, nivel, lista) {
    for (const el of raiz.children) {
      if (lista.length >= 3000) return lista;
      lista.push(el);
      if (nivel < 8) {
        candidatosDeLargura(el, nivel + 1, lista);
        if (el.shadowRoot) candidatosDeLargura(el.shadowRoot, nivel + 1, lista);
      }
    }
    return lista;
  }

  // Sobe pela árvore atravessando shadow DOM
  const paiComposto = el => el.parentElement || (el.parentNode && el.parentNode.host) || null;

  function ajustarLarguras() {
    if (!document.body) return;
    const z = zoomDaPagina();
    if (z <= 1.001) return;
    const janela = window.innerWidth;   // largura da janela, em pixels da tela
    const cem = janela * z;             // quanto mede "100vw" depois do zoom
    const limite = 'calc(100vw / ' + z.toFixed(4) + ')';
    const lista = candidatosDeLargura(document.body, 1, []);

    // 1) Elementos de "100vw" (agora 15% mais largos que a janela), em qualquer
    //    posição, e barras fixas mais largas que a janela, voltam a medir a janela.
    for (const el of lista) {
      if (larguraAjustada.has(el)) continue;
      const c = el.getBoundingClientRect();
      if (c.width <= janela + 2) continue;
      const exato = Math.abs(c.width - cem) <= 6;
      if (!exato) {
        const pos = getComputedStyle(el).position;
        if (pos !== 'fixed' && pos !== 'sticky') continue;
      }
      larguraAjustada.add(el);
      el.style.setProperty('width', limite, 'important');
      el.style.setProperty('max-width', limite, 'important');
      el.style.setProperty('min-width', '0', 'important');
      log('largura ajustada', el.localName, Math.round(c.width), '→', Math.round(janela));
    }

    // 2) Rede de segurança: se algo no topo AINDA sai da janela (logo à esquerda,
    //    botões à direita), o bloco do cabeçalho volta ao tamanho normal (sem o
    //    zoom), onde as medidas em vw são as originais. Fica sem o aumento de
    //    15%, mas nada é cortado.
    for (const el of lista) {
      if (larguraAjustada.has(el)) continue;
      const c = el.getBoundingClientRect();
      if (c.height === 0 || c.top > 120 || c.top < -50) continue;
      if (c.left >= -3 && c.right <= janela + 3) continue;
      let bloco = el;
      for (let pai = paiComposto(el); pai && pai !== document.body && pai !== document.documentElement; pai = paiComposto(pai)) {
        const m = pai.getBoundingClientRect();
        if (m.height > 160 || m.top > 20 || larguraAjustada.has(pai)) break;
        bloco = pai;
      }
      if (larguraAjustada.has(bloco)) continue;
      larguraAjustada.add(bloco);
      bloco.style.setProperty('zoom', (1 / z).toFixed(4), 'important');
      log('bloco sem zoom (ainda saía da janela)', bloco.localName, Math.round(c.left), Math.round(c.right));
    }
  }

  if (OPCOES.paginaMaior) {
    let agendadoLargura = false;
    const agendarLargura = () => {
      if (agendadoLargura) return;
      agendadoLargura = true;
      requestAnimationFrame(() => { agendadoLargura = false; ajustarLarguras(); });
    };
    window.addEventListener('resize', agendarLargura, { passive: true });
    window.addEventListener('scroll', () => {
      if (window.scrollX !== 0) window.scrollTo(0, window.scrollY);
    }, { passive: true });
    const aoCarregarLargura = () => { agendarLargura(); setTimeout(ajustarLarguras, 800); setTimeout(ajustarLarguras, 2500); setTimeout(ajustarLarguras, 6000); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', aoCarregarLargura, { once: true });
    else aoCarregarLargura();
  }

  // =====================================================================
  //  FEED CENTRALIZADO
  //  Com a coluna da direita escondida, o feed fica encostado à esquerda.
  //  O script mede onde ele está e o desloca para o meio do espaço livre
  //  (a tela inteira, ou o que sobra à direita do menu da esquerda, se ele
  //  estiver aberto). Mede só quando algo muda de verdade: janela
  //  redimensionada, menu aberto ou fechado, troca de página.
  // =====================================================================
  const centralizar = OPCOES.centralizarConteudo && OPCOES.esconderLateral;
  let feedMedido = null, menuMedido = null, desvioAtual = 0;
  let observadorDoMenu = null;

  // Zoom efetivo do <html> (1 sem paginaMaior). Medido, e não lido da
  // opção: o clientWidth do <html> já vem dividido pelo zoom em alguns navegadores e não em outros.
  function zoomDaPagina() {
    if (!OPCOES.paginaMaior) return 1;
    const raiz = document.documentElement;
    const largura = raiz.getBoundingClientRect().width;
    return raiz.offsetWidth > 0 && largura > 0 ? largura / raiz.offsetWidth : 1;
  }

  const acharFeed = () => document.querySelector('.main-container > main') || document.querySelector('main');
  const acharMenu = () => document.getElementById('left-sidebar-container');

  function vigiarMenu(menu) {
    if (!menu || menu === menuMedido) return;
    menuMedido = menu;
    if (observadorDoMenu) observadorDoMenu.disconnect();
    if (window.ResizeObserver) {
      observadorDoMenu = new ResizeObserver(() => requestAnimationFrame(medirCentro));
      observadorDoMenu.observe(menu);
    }
  }

  function medirCentro() {
    // O menu é registrado antes de procurar o feed: numa página sem feed, a
    // checagem de cada quadro não volta a chamar esta função à toa.
    const menu = acharMenu();
    vigiarMenu(menu);
    const feed = acharFeed();
    if (!feed) return;
    if (feed !== feedMedido) {
      feedMedido = feed;
      desvioAtual = 0;
      feed.style.setProperty('max-width', LARGURA_MAXIMA + 'px', 'important');
      feed.style.setProperty('width', '100%', 'important');
      feed.style.setProperty('position', 'relative', 'important');
      // Ocupa também a faixa que era da coluna da direita, se o layout for em grade
      feed.style.setProperty('grid-column', '1 / -1', 'important');
    }

    // Espaço livre: da borda direita do menu (se estiver fixo na página) até a borda da janela
    let inicio = 0;
    if (menu && getComputedStyle(menu).position !== 'fixed') {
      const c = menu.getBoundingClientRect();
      if (c.width > 0 && c.right < window.innerWidth / 2) inicio = c.right;
    }
    const fim = Math.min(window.innerWidth, document.documentElement.clientWidth * zoomDaPagina());

    // Com paginaMaior, as medidas da tela e o "left" do feed podem estar em
    // escalas diferentes (depende do navegador): a razão entre a largura
    // medida e a largura do próprio feed diz quanto converter.
    const caixa = feed.getBoundingClientRect();
    const fator = feed.offsetWidth > 0 ? caixa.width / feed.offsetWidth : 1;
    const esquerdaNatural = caixa.left - desvioAtual * fator;
    const alvo = Math.max(inicio, Math.round((inicio + fim) / 2 - caixa.width / 2));
    const desvio = Math.round((alvo - esquerdaNatural) / fator);
    if (Math.abs(desvio - desvioAtual) < 2) return;
    desvioAtual = desvio;
    feed.style.setProperty('left', desvio + 'px', 'important');
    log('feed centralizado, deslocamento', desvio);
  }

  if (centralizar) {
    let redimensionando = false;
    window.addEventListener('resize', () => {
      if (redimensionando) return;
      redimensionando = true;
      requestAnimationFrame(() => { redimensionando = false; medirCentro(); });
    }, { passive: true });
    const aoCarregar = () => { medirCentro(); setTimeout(medirCentro, 800); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', aoCarregar, { once: true });
    else aoCarregar();
  }

  if (CSS_SOMBRA || OPCOES.esconderPremios || centralizar) {
    // Se o post criar o shadow DOM depois de entrar na página, o CSS entra
    // logo em seguida. (Só tem efeito quando o script roda dentro da página.)
    if (CSS_SOMBRA && Element.prototype.attachShadow) {
      const anexarSombra = Element.prototype.attachShadow;
      Element.prototype.attachShadow = function () {
        const sombra = anexarSombra.apply(this, arguments);
        if (this.localName === 'shreddit-post' || this.localName === 'shreddit-feed') {
          const host = this;
          Promise.resolve().then(() => estilizarSombra(host));
        }
        return sombra;
      };
    }

    // MOTOR: guarda só o que acabou de aparecer e processa uma vez por quadro.
    // Com a aba em segundo plano o navegador pausa os quadros, e o script
    // fica parado também.
    const pendentes = new Set();
    let agendado = false;

    const processar = () => {
      agendado = false;
      const nos = Array.from(pendentes);
      pendentes.clear();
      for (const no of nos) if (no.isConnected) processarNo(no);
      // Trocou de página (o Reddit troca o <main> sem recarregar)? Checagem
      // barata: só procura de novo se o que foi medido saiu da página.
      if (centralizar && (!feedMedido || !feedMedido.isConnected ||
          (menuMedido ? !menuMedido.isConnected : acharMenu()))) medirCentro();
    };

    const observador = new MutationObserver(registros => {
      for (const r of registros) {
        for (const n of r.addedNodes) if (n.nodeType === 1) pendentes.add(n);
      }
      if (pendentes.size && !agendado) { agendado = true; requestAnimationFrame(processar); }
    });
    quandoHouverRaiz(() => observador.observe(document.documentElement, { childList: true, subtree: true }));

    // O que já veio no HTML da página
    const inicial = () => { if (document.body) processarNo(document.body); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inicial, { once: true });
    else inicial();
  }

  // =====================================================================
  //  AJUDANTES DOS ATALHOS DE TECLADO
  // =====================================================================
  const telaCheia = () => document.fullscreenElement || document.webkitFullscreenElement || null;


  function estaDigitando(e) {
    const alvo = (e.composedPath && e.composedPath()[0]) || e.target;
    if (!alvo || alvo.nodeType !== 1) return false;
    if (alvo.isContentEditable) return true;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(alvo.tagName)) return true;
    return alvo.getAttribute('role') === 'textbox';
  }

  // Aviso com estilo próprio (inline), para aparecer também dentro do que
  // estiver em tela cheia. Fica a 40 px do topo e a 40 px da esquerda da janela,
  // contando do canto superior esquerdo da moldura. Um só elemento, criado uma
  // vez e reaproveitado; as cores são as mesmas nos temas claro e escuro (tema único).
  // Visual de videogame antigo (16 bits): moldura em degraus, setinha ▶ e
  // letras de pixels desenhadas pelo próprio script num canvas (um "quadro de
  // desenho"), sem baixar fonte nenhuma. Se o texto tiver um caractere fora do
  // alfabeto, ou não couber, o aviso usa a fonte monoespaçada do sistema.
  // Tela cheia: se o próprio vídeo (ou um iframe) estiver em tela cheia, o
  // aviso entra na camada de cima da página (popover); nos outros casos, vai
  // para dentro do elemento em tela cheia (ou do shadow DOM dele,
  // quando houver). Altura fixa de 40px (48px com a moldura). Com a página
  // invertida (como pelo Modo Escuro), o aviso recebe o filtro inverso,
  // para manter as cores certas.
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
  /* Quadro de desenho: não recebe cliques nem filtros da página (como o do Modo Escuro) */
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

  /* Página invertida por um filtro no <html> (como o do Modo Escuro): o aviso recebe o filtro inverso, para manter as cores certas */
  function paginaInvertida () {
    try {
      return /invert\(/.test(getComputedStyle(document.documentElement).filter || '');
    } catch (err) {
      return false;
    }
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
    if (!aviso) criarAviso('reddit-aviso');
    const cheia = telaCheia();
    const camadaDeCima = !!cheia && (cheia.tagName === 'VIDEO' || cheia.tagName === 'IFRAME');
    const pai = cheia && !camadaDeCima ? (cheia.shadowRoot || cheia) : document.body;
    fecharCamada();
    if (aviso.parentNode !== pai) pai.appendChild(aviso);
    const cores = CORES_AVISO;
    const f = fatorAviso();
    aviso.style.cssText = estiloAviso(f) + (OPCOES.paginaMaior ? 'zoom:' + (1 / ESCALA_DA_PAGINA) + ';' : '') + 'background:' + cores.fundo + ';color:' + cores.texto + ';' + moldura(cores.moldura, 4 * f) + (!cheia && paginaInvertida() ? 'filter:hue-rotate(180deg) invert(1);' : '');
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


  // Abre o endereço numa aba nova.
  // Brave: faz o mesmo que um ⌘-clique, e a aba abre em segundo plano.
  // Safari: não deixa uma página abrir abas em segundo plano (o truque do
  // ⌘-clique abria o post na mesma aba), então a aba nova abre na frente.
  const EH_SAFARI = /^((?!chrome|chromium|crios|edg|android).)*safari/i.test(navigator.userAgent);

  function abrirEmNovaAba(endereco) {
    if (EH_SAFARI) {
      window.open(endereco, '_blank', 'noopener');
      return 'Aberto em Nova Aba';
    }
    const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
    const a = document.createElement('a');
    a.href = endereco;
    a.target = '_blank';
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    // bubbles: false: o clique não sobe pela página, e os ouvintes do site na
    // fase de subida não o veem
    a.dispatchEvent(new MouseEvent('click', { bubbles: false, cancelable: true, view: window, metaKey: mac, ctrlKey: !mac }));
    a.remove();
    return 'Aberto em Segundo Plano';
  }

  // =====================================================================
  //  ⇧O: ABRIR O POST SELECIONADO NUMA ABA NOVA
  //  O post selecionado é o que o Reddit marcou ao navegar com J e K.
  // =====================================================================
  if (OPCOES.abrirEmSegundoPlano) {
    // O foco pode estar dentro do shadow DOM do post: desce até o elemento real
    const focoProfundo = () => {
      let el = document.activeElement;
      while (el && el.shadowRoot && el.shadowRoot.activeElement) el = el.shadowRoot.activeElement;
      return el;
    };
    // Sobe pela árvore, atravessando as bordas de shadow DOM
    const subir = el => el.parentElement || (el.getRootNode && el.getRootNode().host) || null;

    function postSelecionado() {
      for (let el = focoProfundo(); el && el !== document.body && el !== document.documentElement; el = subir(el)) {
        if (el.localName === 'shreddit-post') return el;
        if (el.localName === 'article') {
          const post = el.querySelector('shreddit-post');
          if (post) return post;
        }
      }
      return null;
    }

    function enderecoDoPost(post) {
      const link = post.querySelector('a[slot="full-post-link"]');
      const caminho = post.getAttribute('permalink') || (link && link.getAttribute('href'));
      return caminho ? new URL(caminho, location.origin).href : null;
    }

    window.addEventListener('keydown', e => {
      if (e.code !== 'KeyO' || !e.shiftKey || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
      if (estaDigitando(e)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const post = postSelecionado();
      const endereco = post && enderecoDoPost(post);
      if (!endereco) { mostrarAviso('Nenhum Post Selecionado · Use J e K'); return; }
      mostrarAviso(abrirEmNovaAba(endereco));
      log('aberto em nova aba', endereco);
    }, true);
  }

  if (OPCOES.navegarEntreVideos) {
    // =====================================================================
    //  VÍDEOS
    //    ⇧N / ⇧P  próximo / anterior vídeo da página (até a v2.28, ⇧→ / ⇧←,
    //             que agora giram o vídeo em tela cheia no Controle de Vídeo)
    //  Os outros atalhos de vídeo (< e >, ← e →, espaço, ⇧G, F, M, 0 a 9)
    //  e o mudo salvo dos próximos vídeos ficam no Controle de Vídeo (modo alternativo).
    // =====================================================================
    let ultimoVideo = null;          // último vídeo que começou a tocar

    // Guarda o vídeo que começou a tocar
    (function lembrarVideoTocando() {
      const tocar = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        if (this instanceof HTMLVideoElement) ultimoVideo = this;
        return tocar.apply(this, arguments);
      };
    })();

    // Os vídeos do Reddit ficam dentro do shadow DOM do player
    function videosEm(sombra, lista, nivel) {
      for (const v of sombra.querySelectorAll('video')) lista.add(v);
      if (nivel >= 3) return;
      for (const el of sombra.querySelectorAll('*')) if (el.shadowRoot) videosEm(el.shadowRoot, lista, nivel + 1);
    }

    function videosDaPagina() {
      const lista = new Set(document.querySelectorAll('video'));
      for (const player of document.querySelectorAll('shreddit-player, shreddit-player-2')) {
        if (player.shadowRoot) videosEm(player.shadowRoot, lista, 1);
      }
      if (ultimoVideo && ultimoVideo.isConnected) lista.add(ultimoVideo);
      return Array.from(lista);
    }

    function areaVisivel(el) {
      const c = el.getBoundingClientRect();
      const largura = Math.min(c.right, window.innerWidth) - Math.max(c.left, 0);
      const altura = Math.min(c.bottom, window.innerHeight) - Math.max(c.top, 0);
      return largura > 0 && altura > 0 ? largura * altura : 0;
    }

    const emPiP = v => v === document.pictureInPictureElement || v.webkitPresentationMode === 'picture-in-picture';

    function escolherVideo() {
      let melhor = null, nota = 0;
      for (const v of videosDaPagina()) {
        const pip = emPiP(v);
        const area = areaVisivel(v);
        if (!area && !pip) continue;
        let n = area + 1;
        if (pip) n += 4e9;
        if (!v.paused) n += 2e9;
        if (v === ultimoVideo) n += 1e9;
        if (n > nota) { nota = n; melhor = v; }
      }
      return melhor;
    }

    // O player inteiro (com os controles), não só o vídeo
    function containerDoVideo(video) {
      let alvo = video, raizAtual = video.getRootNode();
      while (raizAtual && raizAtual.host) {
        alvo = raizAtual.host;
        if (/^shreddit-player/.test(alvo.localName)) break;
        raizAtual = alvo.getRootNode();
      }
      return alvo === video ? (video.parentElement || video) : alvo;
    }

    // ⇧N / ⇧P: rola até o próximo / anterior vídeo da página e dá play nele.
    // O Reddit só monta os posts perto da tela, então vídeos muito longe ainda
    // não existem: role um pouco e tente de novo.
    function irParaVideo(sentido) {
      const lista = videosDaPagina()
        .filter(v => v.isConnected && v.getBoundingClientRect().height > 0)
        .map(v => ({ v, topo: v.getBoundingClientRect().top + window.scrollY }))
        .sort((a, b) => a.topo - b.topo);
      if (!lista.length) return false;
      const atual = escolherVideo();
      const ref = atual ? atual.getBoundingClientRect().top + window.scrollY : window.scrollY + window.innerHeight / 2;
      let alvo = null;
      if (sentido > 0) alvo = lista.find(x => x.topo > ref + 2) || null;
      else for (const x of lista) if (x.topo < ref - 2) alvo = x;
      if (!alvo) { mostrarAviso(sentido > 0 ? 'Nenhum Vídeo Abaixo' : 'Nenhum Vídeo Acima'); return true; }
      if (atual && atual !== alvo.v && !atual.paused) atual.pause();
      containerDoVideo(alvo.v).scrollIntoView({ block: 'center' });
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (!alvo.v.isConnected || !alvo.v.paused) return;
        const p = alvo.v.play();
        if (p && p.catch) p.catch(() => {});
      }));
      mostrarAviso(sentido > 0 ? 'Próximo Vídeo' : 'Vídeo Anterior');
      return true;
    }

    {
      window.addEventListener('keydown', e => {
        if (!e.shiftKey || e.altKey || e.metaKey || e.ctrlKey) return;
        const codigo = e.code;
        if (codigo !== 'KeyN' && codigo !== 'KeyP') return;
        if (e.repeat || estaDigitando(e)) return;
        if (!irParaVideo(codigo === 'KeyN' ? 1 : -1)) return;   // sem vídeo, a tecla segue para o site

        // O atalho é nosso: o site e o player não chegam a vê-lo
        e.preventDefault();
        e.stopImmediatePropagation();
        log('atalho', codigo);
      }, true);
    }
  }

  log('script carregado, versão ' + VERSAO);
})();
