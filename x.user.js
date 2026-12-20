// ==UserScript==
// @name         X
// @namespace    x
// @version      0.18
// @description  Deixa o X mais limpo e com o texto principal em tom creme (#EDE7D6) no tema escuro: some a coluna da direita inteira (busca, Premium, notícias, assuntos do momento e rodapé) e somem os botões flutuantes do Grok e do Chat e o aviso de posts novos; os posts ficam centralizados na janela e um pouco mais largos; clique duplo num vídeo abre e fecha a tela cheia; só o vídeo do post ativo toca sozinho, sempre na melhor qualidade; foto aberta (o) na resolução original; ⇧N e ⇧P passam para a próxima e a anterior foto de um post com várias fotos (também no visualizador de fotos), sem trocar de post; clicar no texto de um post o torna ativo (sem abrir) e o j/k deixa o post no meio da tela. O menu da esquerda, o botão Post e as abas "For you / Following" ficam escondidos e aparecem com ⇧H (aperte de novo para esconder).
// @author       vinivondegurechaff e Claude (Anthropic)
// @match        https://x.com/*
// @match        https://twitter.com/*
// @run-at       document-start
// @grant        none
// @inject-into  auto
// @noframes
// @updateURL    https://raw.githubusercontent.com/vinivondegurechaff/userscripts/main/x.user.js
// @downloadURL  https://raw.githubusercontent.com/vinivondegurechaff/userscripts/main/x.user.js
// ==/UserScript==

/*
  Atalhos:
    ⇧H  mostra e esconde o menu da esquerda, o botão Post e as abas da
        página inicial (cada página aberta começa com eles escondidos).
    ⇧N  próxima foto do post com várias fotos (da esquerda para a direita);
    ⇧P  foto anterior. Não trocam de post (use j e k) e, com o visualizador
        de fotos aberto, usam as setas dele.
    j / k (do próprio X): próximo / anterior post, agora no meio da tela
        (e mantido no meio enquanto fotos e vídeos carregam). Depois de
        abrir um post e voltar (⌘←), o primeiro j/k só mostra, no meio da
        tela, o post em que você estava; o seguinte já passa de post.
  Clique no texto de um post: torna o post ativo, sem abrir (abra pela data ou com Enter).
  Clique duplo num vídeo abre a tela cheia; outro clique duplo fecha.
  Vídeos: só o do post ativo toca sozinho, na melhor qualidade. O play que
  você dá com o Controle de Vídeo (espaço) vale em qualquer post na tela.
  o (do próprio X): abre a foto; o script a troca pela original.
*/

(function () {
  'use strict';

  // =====================================================================
  //  OPÇÕES
  //  true liga, false desliga. Depois de mudar, salve o script no AdGuard
  //  e recarregue o X.
  // =====================================================================
  const OPCOES = {
    // ----- Sempre escondidos -----
    esconderColunaDaDireita: true,    // tudo na coluna da direita, menos a busca (Premium, notícias, assuntos do momento, sugestões, rodapé)
    esconderBusca: true,              // a caixa de busca do topo da coluna da direita (com isso, a coluna some inteira)
    esconderBotoesFlutuantes: true,   // botões redondos do Grok e do Chat no canto de baixo, à direita
    esconderAvisoDePostsNovos: true,  // botão "↑ (fotos) posted" que aparece no topo dos posts quando chegam posts novos

    // ----- Posts -----
    corDoTexto: true,                 // texto principal (posts, nomes, menus) na cor COR_DO_TEXTO; só no tema escuro
    centralizarPosts: true,           // posts no meio da janela e mais largos (veja LARGURA_DOS_POSTS); só age com esconderBusca ligado

    // ----- Vídeos -----
    telaCheiaComCliqueDuplo: true,    // clique duplo num vídeo abre a tela cheia (outro clique duplo fecha)
    navegarEntreMidias: true,
    autoplaySoDoPostAtivo: true,      // só o vídeo do post ativo (j/k, clique) toca sozinho; os outros ficam parados (o play do Controle de Vídeo sempre vale)
    videoEmQualidadeMaxima: true,     // vídeos sempre na melhor resolução que o X tiver (o player não desce de qualidade)
    fotoOriginalAoAbrir: true,        // ao abrir uma foto (tecla o ou clique), troca pela original, em tamanho máximo         // ⇧N / ⇧P: rola até a próxima / anterior foto ou vídeo da página

    // ----- Posts ativos (j/k do X) -----
    cliqueAtivaPost: true,            // clicar no texto ou num espaço vazio do post o torna ativo, em vez de abri-lo
    centralizarPostNoJK: true,        // depois de j ou k, o post fica no meio da tela
    restaurarRolagem: true,
    mostrarAtualAoVoltar: true,       // ao voltar de um post, o primeiro j/k mostra o post em que você estava, em vez de já passar para outro           // ao voltar de um post (⌘←), a linha do tempo volta ao ponto em que estava, em vez do topo

    // ----- Escondidos até apertar ⇧H -----
    esconderMenu: true,               // menu da esquerda (Home, Explore, Notifications…) e o botão Post
    esconderAbas: true,               // faixa "For you / Following / +" no topo da página inicial
    atalhoMostrar: true,              // ⇧H mostra e esconde os itens acima

    // ----- Avançado -----
    diagnostico: false,               // mensagens no console
  };

  // Largura da coluna dos posts, em pixels, quando centralizarPosts está
  // ligado. O X usa 600.
  const LARGURA_DOS_POSTS = 700;

  // Cor do texto principal quando corDoTexto está ligado. O X usa branco
  // (#fff) no tema escuro. O texto cinza (arroba, hora, contadores), os
  // links azuis e o texto sobre fotos e vídeos não mudam.
  const COR_DO_TEXTO = '#EDE7D6';

  const VERSAO = '0.18';
  const log = (...a) => OPCOES.diagnostico && console.log('[X]', ...a);

  // =====================================================================
  //  VÍDEO NA QUALIDADE MÁXIMA
  //  O player do X baixa uma "lista de qualidades" (.m3u8 com várias
  //  resoluções) e vai trocando conforme a internet. O script entrega ao
  //  player a lista só com a melhor (maior BANDWIDTH): ele não tem como
  //  descer. Isso precisa valer antes de o vídeo carregar, por isso age
  //  em todos os vídeos, não só ao abrir. Com o autoplay só do post ativo,
  //  só um vídeo carrega por vez.
  // =====================================================================
  function soAMelhorQualidade(texto) {
    if (typeof texto !== 'string' || texto.indexOf('#EXT-X-STREAM-INF') < 0) return texto;
    const linhas = texto.split('\n');
    let melhor = -1, maior = -1;
    linhas.forEach((l, i) => {
      if (!l.startsWith('#EXT-X-STREAM-INF')) return;
      const bw = Number((/[:,]BANDWIDTH=(\d+)/.exec(l) || [])[1] || 0);
      if (bw > maior) { maior = bw; melhor = i; }
    });
    if (melhor < 0) return texto;
    const fora = new Set();
    linhas.forEach((l, i) => {
      if (!l.startsWith('#EXT-X-STREAM-INF') || i === melhor) return;
      fora.add(i);
      for (let j = i + 1; j < linhas.length; j++) { // a linha do endereço vem logo depois
        if (linhas[j].trim() && !linhas[j].startsWith('#')) { fora.add(j); break; }
      }
    });
    return linhas.filter((_, i) => !fora.has(i)).join('\n');
  }

  const ehLista = (url) => /^https:\/\/video\.twimg\.com\/.*\.m3u8(\?|$)/.test(String(url || ''));

  function ligarQualidadeMaxima() {
    try {
      const proto = XMLHttpRequest.prototype;
      const abrir = proto.open;
      const ENDERECO = Symbol('x-endereco');
      proto.open = function (metodo, url) {
        this[ENDERECO] = ehLista(url);
        return abrir.apply(this, arguments);
      };
      const texto = Object.getOwnPropertyDescriptor(proto, 'responseText');
      const resposta = Object.getOwnPropertyDescriptor(proto, 'response');
      Object.defineProperty(proto, 'responseText', {
        configurable: true,
        get() { const t = texto.get.call(this); return this[ENDERECO] ? soAMelhorQualidade(t) : t; },
      });
      Object.defineProperty(proto, 'response', {
        configurable: true,
        get() {
          const r = resposta.get.call(this);
          if (!this[ENDERECO]) return r;
          if (typeof r === 'string') return soAMelhorQualidade(r);
          if (r instanceof ArrayBuffer) {
            const t = new TextDecoder().decode(r);
            const novo = soAMelhorQualidade(t);
            return novo === t ? r : new TextEncoder().encode(novo).buffer;
          }
          return r;
        },
      });
      const buscar = window.fetch;
      window.fetch = function (entrada) {
        const url = typeof entrada === 'string' ? entrada : entrada && entrada.url;
        const p = buscar.apply(this, arguments);
        if (!ehLista(url)) return p;
        return p.then((r) => {
          if (!r.ok) return r;
          return r.clone().text().then((t) => {
            const novo = soAMelhorQualidade(t);
            return novo === t ? r : new Response(novo, { status: r.status, statusText: r.statusText, headers: r.headers });
          }).catch(() => r);
        });
      };
    } catch (erro) {
      log('qualidade máxima indisponível', erro);
    }
  }

  if (OPCOES.videoEmQualidadeMaxima) ligarQualidadeMaxima();

  // =====================================================================
  //  CSS
  //  O navegador aplica as regras sozinho quando cada elemento aparece,
  //  sem o script varrer a página. Os seletores usam marcas que o X põe
  //  de propósito (data-app-frame-nav, data-page-header, data-pinned-
  //  timeline, data-slot) e a estrutura da página (<main>, <aside>,
  //  <nav>, <section>), e não as classes, que mudam com frequência.
  // =====================================================================
  const ESCONDER = '{ display: none !important; }';

  // Sempre escondidos
  const SEMPRE = {
    // A coluna da direita é o <aside> ao lado do <main>. A busca é um
    // bloco simples; os quadros (Premium, notícias, assuntos) são
    // <section>, e o rodapé é um <nav>.
    esconderColunaDaDireita: `
      main ~ aside section,
      main ~ aside nav ${ESCONDER}`,

    // Com a busca escondida, não sobra nada na coluna: ela some inteira.
    esconderBusca: `
      main ~ aside ${ESCONDER}`,

    // A página é uma grade de duas colunas: o menu (data-app-frame-nav) e
    // o conteúdo. Aqui ela vira três colunas: o menu, o conteúdo e uma
    // coluna vazia do mesmo tamanho da primeira, para o conteúdo ficar no
    // meio da janela. Se a janela for estreita, a primeira coluna nunca
    // fica menor que o menu, e o conteúdo só se afasta para a direita.
    // A largura vem das variáveis que o próprio X usa para a coluna
    // (--x-main-column-width) e para a lista de posts (--x-timeline-max-width).
    // Só vale nas páginas que têm a coluna da direita (<aside>, mesmo
    // escondida): início, perfil, post aberto, busca. Páginas que usam a
    // largura toda, como o Chat, ficam como o X fez.
    // O X pinta o texto principal com a variável --x-fg-primary (branca no
    // tema escuro). Trocar a variável muda tudo o que a usa de uma vez,
    // sem procurar elemento por elemento. No tema claro o fundo é branco,
    // e um texto creme ficaria ilegível: ali nada muda.
    corDoTexto: `
      :root[data-theme="dark"], [data-theme="dark"] { --x-fg-primary: ${COR_DO_TEXTO} !important; }`,

    centralizarPosts: OPCOES.esconderBusca ? `
      [data-app-frame]:has(main ~ aside) { max-width: none !important; }
      [data-app-frame] > div:has(> [data-app-frame-nav] ~ div > main ~ aside) {
        grid-template-columns: minmax(auto, 1fr) minmax(0, ${LARGURA_DOS_POSTS}px) 1fr !important;
        justify-content: stretch !important;
      }
      [data-app-frame-nav] ~ div:has(> main ~ aside) {
        grid-template-columns: minmax(0, 1fr) !important;
        --x-main-column-width: ${LARGURA_DOS_POSTS}px;
        --x-timeline-max-width: ${LARGURA_DOS_POSTS}px;
      }
      [data-app-frame-nav] ~ div > main:has(~ aside) { max-width: ${LARGURA_DOS_POSTS}px !important; }` : '',

    // O aviso de posts novos é um botão dentro da faixa fixa de avisos
    // (role="status", data-top-chrome-follow) no topo dos posts. Só o
    // botão some; a faixa continua lá. A tecla . do X, que carrega os
    // posts novos, deve continuar funcionando.
    esconderAvisoDePostsNovos: `
      [data-top-chrome-follow] button ${ESCONDER}`,

    // Cada botão fica numa "janelinha" fechada (data-closed). Só as
    // fechadas somem: se o Grok ou o Chat forem abertos por outro caminho,
    // a janela aberta continua aparecendo.
    esconderBotoesFlutuantes: `
      [data-slot="xds-dock-window"][data-closed] ${ESCONDER}`,
  };

  // Escondidos até o ⇧H
  const ALTERNAVEIS = {
    // visibility (e não display) para o lugar continuar reservado: o logo
    // e o botão da sua conta, embaixo, não mudam de posição.
    esconderMenu: `
      [data-app-frame-nav] nav,
      [data-app-frame-nav] a[href="/compose/post"] { visibility: hidden !important; }`,

    // Só a faixa que tem as abas da linha do tempo (For you / Following).
    // Os cabeçalhos das outras páginas (perfil, post aberto) continuam.
    esconderAbas: `
      main header[data-page-header]:has([data-pinned-timeline]) ${ESCONDER}`,
  };

  function montarCss(blocos) {
    return Object.keys(blocos).filter((k) => OPCOES[k]).map((k) => blocos[k]).join('\n');
  }

  const estiloSempre = document.createElement('style');
  estiloSempre.id = 'x-sempre';
  estiloSempre.textContent = montarCss(SEMPRE);

  const estiloAlternavel = document.createElement('style');
  estiloAlternavel.id = 'x-alternavel';
  estiloAlternavel.textContent = montarCss(ALTERNAVEIS);

  // Em document-start o <head> pode ainda não existir: os estilos entram
  // no <html> e são conferidos de novo quando a página termina de montar.
  function inserirEstilos() {
    const destino = document.head || document.documentElement;
    if (!destino) return false;
    for (const s of [estiloSempre, estiloAlternavel]) {
      if (s.textContent && !s.isConnected) destino.appendChild(s);
    }
    return true;
  }

  if (!inserirEstilos()) {
    new MutationObserver((_, o) => {
      if (inserirEstilos()) o.disconnect();
    }).observe(document, { childList: true });
  }
  document.addEventListener('DOMContentLoaded', inserirEstilos, { once: true });

  // =====================================================================
  //  ATALHO ⇧H
  //  Liga e desliga só a folha de estilo dos itens escondidos. Nada na
  //  página do X é alterado, e o estado vale até recarregar a página
  //  (o X troca de página sem recarregar, então ele continua valendo).
  // =====================================================================
  let mostrando = false;

  function estaDigitando(e) {
    const alvo = (e.composedPath && e.composedPath()[0]) || e.target;
    if (!(alvo instanceof Element)) return false;
    return !!alvo.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]');
  }

  function aoApertar(e) {
    if (!OPCOES.atalhoMostrar || !estiloAlternavel.textContent) return;
    if (e.code !== 'KeyH' || !e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
    if (estaDigitando(e)) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat) return;
    mostrando = !mostrando;
    inserirEstilos();
    estiloAlternavel.disabled = mostrando;
    log(mostrando ? 'menu e abas visíveis' : 'menu e abas escondidos');
  }

  window.addEventListener('keydown', aoApertar, true);

  // =====================================================================
  //  CLIQUE DUPLO = TELA CHEIA
  //  O script não procura o player do X: no clique duplo, ele vê qual
  //  vídeo está embaixo do ponteiro e põe em tela cheia o maior bloco do
  //  mesmo tamanho do vídeo (assim os controles do X vêm junto). Como o
  //  X pausa e retoma o vídeo a cada clique, o script anota no primeiro
  //  clique se o vídeo estava tocando e devolve esse estado no fim.
  //  Nada roda fora dos cliques.
  // =====================================================================
  const CONTROLES = 'button, a, input, select, textarea, [role="slider"], [role="button"], [role="menuitem"]';
  const MARCA = 'data-x-tela-cheia';

  const estiloTelaCheia = document.createElement('style');
  estiloTelaCheia.id = 'x-tela-cheia';
  // Os blocos marcados ocupam a tela inteira, e o vídeo cabe nela sem
  // cortar (faixas pretas quando a proporção não for a da tela).
  estiloTelaCheia.textContent = `
    [${MARCA}] {
      width: 100% !important; height: 100% !important;
      max-width: none !important; max-height: none !important;
      aspect-ratio: auto !important; border-radius: 0 !important;
      background: #000 !important;
    }
    video[${MARCA}] { object-fit: contain !important; }`;

  // Uma janela do X (foto aberta, escrever post) está aberta e visível?
  function janelaAberta() {
    for (const el of document.querySelectorAll('[aria-modal="true"]')) {
      if (el.getClientRects().length) return true;
    }
    return false;
  }

  // Um menu ou caixa suspensa do X está aberto e visível?
  function menuAberto() {
    for (const el of document.querySelectorAll('[role="menu"], [role="listbox"], [role="dialog"]')) {
      if (el.getClientRects().length) return true;
    }
    return false;
  }

  // O vídeo que aparece de fato no ponto: o primeiro da pilha de
  // elementos ali. Se algo de fora do post do vídeo estiver por cima (a
  // foto aberta, uma janela do X), o vídeo de trás não conta.
  function videoNoPonto(x, y) {
    const pilha = document.elementsFromPoint ? document.elementsFromPoint(x, y) : [];
    const i = pilha.findIndex((el) => el instanceof HTMLVideoElement);
    if (i < 0) return null;
    const video = pilha[i];
    const dono = video.closest('[role="article"]') || blocoDoVideo(video).pop();
    for (let k = 0; k < i; k++) if (!dono.contains(pilha[k])) return null;
    return video;
  }

  // Um clique duplo num botão pequeno (pausar, som, legenda) não conta:
  // só conta no próprio vídeo ou numa camada que cubra quase todo ele.
  function cliqueNoVideo(e, video) {
    const alvo = (e.composedPath && e.composedPath()[0]) || e.target;
    if (!(alvo instanceof Element)) return false;
    const controle = alvo.closest(CONTROLES);
    if (!controle) return true;
    const c = controle.getBoundingClientRect();
    const v = video.getBoundingClientRect();
    return c.width * c.height >= v.width * v.height * 0.5;
  }

  function elementoEmTelaCheia() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }

  function blocoDoVideo(video) {
    const r = video.getBoundingClientRect();
    const cadeia = [video];
    for (let p = video.parentElement; p && p !== document.body; p = p.parentElement) {
      const q = p.getBoundingClientRect();
      if (Math.abs(q.width - r.width) > 2 || Math.abs(q.height - r.height) > 2) break;
      cadeia.push(p);
    }
    return cadeia;
  }

  function desmarcar() {
    for (const el of document.querySelectorAll('[' + MARCA + ']')) el.removeAttribute(MARCA);
  }

  function aoMudarTelaCheia() {
    if (!elementoEmTelaCheia()) desmarcar();
  }

  function entrarEmTelaCheia(video) {
    const cadeia = blocoDoVideo(video);
    const bloco = cadeia[cadeia.length - 1];
    if (!estiloTelaCheia.isConnected) (document.head || document.documentElement).appendChild(estiloTelaCheia);
    for (const el of cadeia) el.setAttribute(MARCA, '');
    const falhou = (erro) => {
      desmarcar();
      // Reserva (Safari): a tela cheia própria do vídeo, com os
      // controles do navegador.
      if (video.webkitEnterFullscreen) {
        try { video.webkitEnterFullscreen(); return; } catch (_) {}
      }
      log('tela cheia recusada', erro);
    };
    try {
      if (bloco.requestFullscreen) bloco.requestFullscreen().catch(falhou);
      else if (bloco.webkitRequestFullscreen) bloco.webkitRequestFullscreen();
      else falhou('sem suporte');
    } catch (erro) {
      falhou(erro);
    }
  }

  function sairDaTelaCheia() {
    try {
      if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    } catch (_) {}
  }

  let primeiroClique = null; // { video, pausado, quando }

  function aoPressionar(e) {
    if (e.button !== 0 || e.detail !== 1) return;
    const video = videoNoPonto(e.clientX, e.clientY);
    primeiroClique = video ? { video, pausado: video.paused, quando: Date.now() } : null;
  }

  function aoClicarDuasVezes(e) {
    if (e.button !== 0) return;
    const video = videoNoPonto(e.clientX, e.clientY);
    const emTelaCheia = elementoEmTelaCheia();
    if (!video && !emTelaCheia) return;
    if (video && !cliqueNoVideo(e, video)) return;

    if (emTelaCheia) sairDaTelaCheia();
    else if (video) entrarEmTelaCheia(video);
    else return;
    log(emTelaCheia ? 'saindo da tela cheia' : 'tela cheia');

    // Devolve o vídeo ao estado de antes do primeiro clique.
    const antes = primeiroClique;
    primeiroClique = null;
    if (!antes || antes.video !== video || Date.now() - antes.quando > 1000) return;
    if (antes.pausado && !video.paused) video.pause();
    else if (!antes.pausado && video.paused) video.play().catch(() => {});
  }

  if (OPCOES.telaCheiaComCliqueDuplo) {
    window.addEventListener('mousedown', aoPressionar, true);
    window.addEventListener('dblclick', aoClicarDuasVezes, true);
    document.addEventListener('fullscreenchange', aoMudarTelaCheia);
    document.addEventListener('webkitfullscreenchange', aoMudarTelaCheia);
  }

  // =====================================================================
  //  ⇧N / ⇧P = PRÓXIMA / ANTERIOR FOTO DO POST
  //  Num post com várias fotos (uma faixa que rola de lado), ⇧N mostra a
  //  foto da direita e ⇧P a da esquerda. O post é o ativo (o do j/k) ou,
  //  sem ativo, o que está no meio da tela. No fim da faixa, nada
  //  acontece: o script não troca de post. Com o visualizador de fotos do
  //  X aberto, as teclas apertam as setas dele. Em post sem várias fotos,
  //  a tecla segue para o X. O script só procura as fotos quando a tecla é
  //  apertada.
  // =====================================================================
  const MIDIA_MINIMA = 120;  // px: largura e altura mínimas para contar como mídia
  const FOLGA_DO_TOPO = 16;  // px acima de uma mídia mais alta que a tela

  // Altura da faixa fixa do topo (o cabeçalho "Post" com a seta, as abas
  // do perfil…), que tampa parte da tela. Procura, no alto da coluna dos
  // posts, um bloco preso (sticky ou fixed) e usa onde ele termina.
  let topoFixoGuardado = null; // { valor, quando, caminho }
  function alturaDoTopoFixo() {
    // Com j/k apertado em sequência, esta conta rodaria várias vezes por
    // toque (cada uma força o navegador a calcular o layout): vale por 1 s
    // na mesma página.
    const agora = Date.now();
    const g = topoFixoGuardado;
    if (g && agora - g.quando < 1000 && g.caminho === location.pathname && g.largura === window.innerWidth) return g.valor;
    const valor = medirTopoFixo();
    topoFixoGuardado = { valor, quando: agora, caminho: location.pathname, largura: window.innerWidth };
    return valor;
  }

  function medirTopoFixo() {
    const main = document.querySelector('main');
    if (!main) return 0;
    const m = main.getBoundingClientRect();
    let el = document.elementFromPoint(m.left + m.width / 2, 2);
    let base = 0;
    for (; el && el !== main && el !== document.body; el = el.parentElement) {
      const pos = getComputedStyle(el).position;
      if (pos === 'sticky' || pos === 'fixed') base = Math.max(base, el.getBoundingClientRect().bottom);
    }
    return el === main ? Math.max(0, Math.min(base, window.innerHeight / 3)) : 0;
  }

  // Quanto rolar para um bloco (de topo a base, em px da janela) ficar no
  // meio da área visível; se for mais alto que ela, com o topo à mostra.
  function rolagemParaCentralizar(topo, base) {
    const topoVisivel = alturaDoTopoFixo();
    const alturaVisivel = window.innerHeight - topoVisivel;
    const altura = base - topo;
    const desejado = altura >= alturaVisivel ? topoVisivel + FOLGA_DO_TOPO : topoVisivel + (alturaVisivel - altura) / 2;
    return Math.round(topo - desejado);
  }

  // Faixa que rola de lado (o carrossel de um post com várias fotos), se
  // a mídia estiver dentro de uma.
  function carrosselDe(el, raiz) {
    for (let p = el.parentElement; p && p !== raiz; p = p.parentElement) {
      const ox = getComputedStyle(p).overflowX;
      if (ox === 'auto' || ox === 'scroll') return p;
    }
    return null;
  }

  // O post de que o usuário está falando: o post ativo (o que tem o foco),
  // se estiver à mostra; senão, o que cruza o meio da tela ou o mais perto
  // dele.
  function postDaTela() {
    const main = document.querySelector('main');
    if (!main) return null;
    const ativo = document.activeElement;
    const aMostra = (el) => {
      const r = el.getBoundingClientRect();
      return r.bottom > alturaDoTopoFixo() && r.top < window.innerHeight;
    };
    if (ativo && ativo.matches && ativo.matches(POST) && main.contains(ativo) && aMostra(ativo)) return ativo;
    const meio = window.innerHeight / 2;
    let melhor = null, distancia = Infinity;
    for (const p of main.querySelectorAll(POST)) {
      const r = p.getBoundingClientRect();
      const d = r.top <= meio && r.bottom >= meio ? 0 : Math.min(Math.abs(r.top - meio), Math.abs(r.bottom - meio));
      if (d < distancia) { distancia = d; melhor = p; }
    }
    return melhor;
  }

  // As fotos e vídeos do carrossel do post, da esquerda para a direita.
  function midiasDoCarrossel(post) {
    let carrossel = null;
    const itens = [];
    for (const el of post.querySelectorAll('video, img')) {
      const r = el.getBoundingClientRect();
      if (r.width < MIDIA_MINIMA || r.height < MIDIA_MINIMA) continue;
      const c = carrosselDe(el, post);
      if (!c) continue;
      if (!carrossel) carrossel = c;
      if (c === carrossel) itens.push({ el, esq: r.left });
    }
    itens.sort((a, b) => a.esq - b.esq);
    return itens.length > 1 ? { carrossel, itens: itens.map((i) => i.el) } : null;
  }

  // Foto do carrossel que está no meio dele agora.
  function indiceNoMeio(carrossel, itens) {
    const c = carrossel.getBoundingClientRect();
    const centro = c.left + c.width / 2;
    let melhor = 0, distancia = Infinity;
    itens.forEach((el, i) => {
      const r = el.getBoundingClientRect();
      const d = Math.abs(r.left + r.width / 2 - centro);
      if (d < distancia) { distancia = d; melhor = i; }
    });
    return melhor;
  }

  // Traz a foto para o meio do carrossel, só mexendo no carrossel (a
  // rolagem de lado é dele, não da página).
  function mostrarNoCarrossel(carrossel, el) {
    const r = el.getBoundingClientRect();
    const c = carrossel.getBoundingClientRect();
    const falta = (r.left + r.width / 2) - (c.left + c.width / 2);
    if (Math.abs(falta) > 2) carrossel.scrollBy({ left: Math.round(falta), top: 0, behavior: 'instant' });
  }

  // Com o visualizador de fotos do X aberto, usa as setas dele.
  function passarNoVisualizador(sentido) {
    for (const v of document.querySelectorAll('[role="dialog"][aria-label="Media Viewer"]')) {
      if (!v.getClientRects().length) continue;
      const seta = v.querySelector('button[aria-label="' + (sentido > 0 ? 'Next slide' : 'Previous slide') + '"]');
      if (seta && !seta.disabled) { seta.click(); log(sentido > 0 ? 'visualizador: próxima' : 'visualizador: anterior'); return true; }
      return false;
    }
    return null; // sem visualizador aberto
  }

  // ⇧N / ⇧P andam entre as fotos do mesmo post, da esquerda para a
  // direita, sem trocar de post (para isso existem o j e o k). Devolve
  // false quando não há o que fazer: aí a tecla segue para o X.
  function irParaMidia(sentido) {
    const noVisualizador = passarNoVisualizador(sentido);
    if (noVisualizador !== null) return noVisualizador;
    if (janelaAberta()) return false; // janela de escrever post, por exemplo
    const post = postDaTela();
    const lista = post && midiasDoCarrossel(post);
    if (!lista) return false; // post sem várias fotos: nada a passar
    const { carrossel, itens } = lista;
    // A foto de partida é a que está no meio do carrossel agora (vale
    // também se o usuário rolou a faixa à mão).
    const atual = indiceNoMeio(carrossel, itens);
    const alvo = itens[atual + sentido];
    if (!alvo) { log('fim das fotos do post'); return true; } // fica onde está, sem pular de post
    mostrarNoCarrossel(carrossel, alvo);
    // Se o carrossel não está todo à vista, rola a página até ele.
    const c = carrossel.getBoundingClientRect();
    if (c.top < alturaDoTopoFixo() || c.bottom > window.innerHeight) {
      const delta = rolagemParaCentralizar(c.top, c.bottom);
      if (Math.abs(delta) > 2) window.scrollBy(0, delta);
    }
    if (document.activeElement !== post) post.focus({ preventScroll: true });
    log(sentido > 0 ? 'próxima foto' : 'foto anterior');
    return true;
  }

  function aoApertarMidia(e) {
    if (!e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code !== 'KeyN' && e.code !== 'KeyP') return;
    if (estaDigitando(e)) return;
    if (!irParaMidia(e.code === 'KeyN' ? 1 : -1)) return;
    // O atalho é nosso: o X não chega a vê-lo (o N dele abre um post novo).
    e.preventDefault();
    e.stopImmediatePropagation();
  }

  if (OPCOES.navegarEntreMidias) window.addEventListener('keydown', aoApertarMidia, true);

  // =====================================================================
  //  POST ATIVO (CLIQUE) E j/k CENTRALIZADO
  //  O X anda de post em post com j e k a partir do post que está com o
  //  foco (o "post ativo"). Clicar no texto ou num espaço vazio do post
  //  abriria o post; aqui, o clique só torna o post ativo. Cliques em
  //  links, botões, fotos e vídeos continuam fazendo o que o X faz, e o
  //  post também fica ativo. Para abrir o post, use a data/hora dele
  //  (é um link) ou o Enter. Depois de um j ou k, o post ativo é rolado
  //  para o meio da tela (se for mais alto que a tela, fica onde o X pôs,
  //  com o topo à mostra).
  // =====================================================================
  const POST = '[role="article"][tabindex]';
  const INTERATIVOS = 'a, button, input, textarea, select, label, video, [role="button"], [role="link"], [role="menuitem"], [contenteditable]:not([contenteditable="false"])';

  function postDoClique(e) {
    const alvo = (e.composedPath && e.composedPath()[0]) || e.target;
    if (!(alvo instanceof Element)) return null;
    const post = alvo.closest(POST);
    if (!post || !post.closest('main')) return null;
    return { alvo, post };
  }

  function aoClicarNoPost(e) {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const achado = postDoClique(e);
    if (!achado) return;
    const { alvo, post } = achado;
    const interativo = alvo.closest(INTERATIVOS);
    // Botões que abrem um menu (⋯, compartilhar, repostar) ficam com o
    // menu: o post não recebe o foco, senão o menu perderia o teclado.
    const abreMenu = interativo && interativo.closest('[aria-haspopup]:not([aria-haspopup="false"]), [aria-expanded]');
    if (!interativo || !post.contains(interativo)) {
      // Texto ou espaço vazio: não abre o post, só o torna ativo.
      e.preventDefault();
      e.stopImmediatePropagation();
      // Quem selecionou um trecho do texto não perde a seleção.
      const selecao = window.getSelection && window.getSelection();
      if (selecao && !selecao.isCollapsed) return;
    }
    // Depois do que o X fizer com o clique (tocar o vídeo, abrir a foto).
    // Se o foco foi para outro lugar (um menu, uma janela), ele fica lá.
    if (abreMenu) return;
    setTimeout(() => {
      const ativo = document.activeElement;
      if (!post.isConnected || ativo === post) return;
      if (ativo && ativo !== document.body && !post.contains(ativo)) return;
      if (janelaAberta() || menuAberto()) return;
      post.focus({ preventScroll: true });
      log('post ativo pelo clique');
    }, 0);
  }

  // O X anda de post em post com j e k a partir do post que está com o
  // foco. Três cuidados:
  //  1. Lembrar o último post ativo. Depois de abrir um post (Enter) e
  //     voltar, o foco fica no <body>; o script devolve o foco a esse post
  //     (ou, se ele sumiu da tela, ao post do meio da tela) antes de o X
  //     tratar a tecla, e o j segue dali em vez de recomeçar pelo topo.
  //  2. Centralizar o post onde o foco chegou. O ouvinte de captura anota
  //     o estado de antes; o de borbulha, na janela, roda logo depois do
  //     X, no mesmo toque, e centraliza antes de a tela ser desenhada. Se
  //     o X impedir a borbulha, um temporizador faz o mesmo em seguida.
  //  3. Desfazer um salto ao topo: se, depois do j/k, a linha do tempo
  //     voltou para perto do início de uma página que estava bem mais
  //     abaixo, o script volta à rolagem de antes e vai para o post
  //     seguinte ao de referência.
  let jkPendente = null;
  // Último post ativo de cada página (endereço → { el, href }): ao voltar
  // de um post, vale o da linha do tempo, não o de uma resposta que ficou
  // ativa dentro do post aberto.
  const postsPorPagina = new Map();
  const ultimoPostDaPagina = () => postsPorPagina.get(location.pathname) || null;

  function ehPost(el) {
    return !!(el && el.matches && el.matches(POST) && el.closest('main'));
  }

  function aoFocarPost(e) {
    const alvo = e.target;
    if (!ehPost(alvo)) return;
    postsPorPagina.delete(location.pathname);
    postsPorPagina.set(location.pathname, { el: alvo, href: alvo.getAttribute('data-href') });
    if (postsPorPagina.size > 30) postsPorPagina.delete(postsPorPagina.keys().next().value);
  }

  function aMostra(el) {
    const r = el.getBoundingClientRect();
    return r.bottom > alturaDoTopoFixo() && r.top < window.innerHeight;
  }

  // O último post ativo desta página agora: o mesmo elemento ou, se o X refez a lista
  // (voltar de um post), o que tem o mesmo endereço.
  function postLembrado() {
    const ultimoPost = ultimoPostDaPagina();
    if (!ultimoPost) return null;
    let el = ultimoPost.el;
    if (!el.isConnected || !el.closest('main')) {
      el = null;
      if (ultimoPost.href) {
        for (const p of document.querySelectorAll('main ' + POST)) {
          if (p.getAttribute('data-href') === ultimoPost.href) { el = p; break; }
        }
      }
    }
    return el;
  }

  // Post do meio da tela (ou o mais perto dele).
  function postDoMeio() {
    const meio = window.innerHeight / 2;
    let melhor = null, distancia = Infinity;
    for (const p of document.querySelectorAll('main ' + POST)) {
      const r = p.getBoundingClientRect();
      const d = r.top <= meio && r.bottom >= meio ? 0 : Math.min(Math.abs(r.top - meio), Math.abs(r.bottom - meio));
      if (d < distancia) { distancia = d; melhor = p; }
    }
    return melhor;
  }

  function aoApertarJK(e) {
    if (e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code !== 'KeyJ' && e.code !== 'KeyK') return;
    if (estaDigitando(e)) return;
    tentarRestaurar();
    if (mostrarAtualPrimeiro(e)) return;
    let referencia = document.activeElement;
    // Só age com o foco perdido (no <body>, como fica depois de voltar de um
    // post). Foco em qualquer outro elemento é do X ou do usuário (um botão,
    // um link, um item que o X visita e não é post): mexer ali prenderia o j
    // no mesmo lugar. Com um menu ou janela aberto, o foco é dele.
    const perdido = !referencia || referencia === document.body || referencia === document.documentElement;
    if (perdido && !janelaAberta() && !menuAberto()) {
      // Sem post ativo (voltou de um post, ou clicou fora): só age se já
      // havia um post ativo nesta página; no primeiro j, o X escolhe.
      const lembrado = postLembrado();
      if (lembrado) {
        referencia = aMostra(lembrado) ? lembrado : postDoMeio();
        if (referencia) {
          referencia.focus({ preventScroll: true });
          log('post ativo devolvido antes do', e.code === 'KeyJ' ? 'j' : 'k');
        }
      } else {
        referencia = null;
      }
    }
    jkPendente = {
      antes: document.activeElement,
      sentido: e.code === 'KeyJ' ? 1 : -1,
      referencia: ehPost(referencia) ? referencia : null,
      rolagem: window.scrollY,
    };
    setTimeout(concluirJK, 0);
  }

  // Voltar de um post: o primeiro j/k não passa de post; só traz o post em
  // que você estava para o meio da tela e o deixa ativo. A tecla não chega
  // ao X. Se o post não estiver mais na página (o X o descartou), o j/k
  // segue normal.
  let voltouDeUmPost = false;
  // Página de antes do popstate. O X troca de página com history.pushState
  // (sem recarregar): o script anota o endereço a cada troca. Assim a volta
  // é reconhecida qualquer que seja o jeito de voltar (⌘←, botão do mouse,
  // gesto do trackpad, seta do X).
  let caminhoAntes = location.pathname;

  function anotarTrocasDePagina() {
    try {
      for (const metodo of ['pushState', 'replaceState']) {
        const original = history[metodo];
        history[metodo] = function () {
          const r = original.apply(this, arguments);
          caminhoAntes = location.pathname;
          return r;
        };
      }
    } catch (_) {}
  }

  function aoVoltarDePost() {
    // Só quando a página anterior era um post aberto (/usuario/status/123),
    // não uma foto aberta (/photo/1), que também volta pelo histórico.
    voltouDeUmPost = /\/status\/\d+\/?$/.test(caminhoAntes) && caminhoAntes !== location.pathname && !!ultimoPostDaPagina();
    caminhoAntes = location.pathname;
    if (voltouDeUmPost) log('voltou de um post');
  }

  function esquecerVolta() { voltouDeUmPost = false; }

  function mostrarAtualPrimeiro(e) {
    if (!voltouDeUmPost) return false;
    voltouDeUmPost = false;
    if (janelaAberta() || menuAberto()) return false;
    const atual = postLembrado();
    if (!atual) return false;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (document.activeElement !== atual) atual.focus({ preventScroll: true });
    const r = atual.getBoundingClientRect();
    const diferenca = rolagemParaCentralizar(r.top, r.bottom);
    if (Math.abs(diferenca) > 2) window.scrollBy(0, diferenca);
    assentarPost(atual);
    if (restauracao) {
      if (window.scrollY > window.innerHeight) restauracao.alvo = window.scrollY;
      else terminarRestauracao();
    }
    log('post atual mostrado depois de voltar');
    return true;
  }

  function concluirJK() {
    const pendente = jkPendente;
    jkPendente = null;
    if (!pendente) return;
    let post = document.activeElement;
    if (!post || post === pendente.antes || !ehPost(post)) return;
    // Salto ao topo: o foco foi para uma página inteira acima, longe do que
    // um j ou k faz.
    const salto = pendente.rolagem - window.scrollY;
    if (pendente.referencia && pendente.rolagem > window.innerHeight * 3 && salto > window.innerHeight * 2.5) {
      const posts = Array.from(document.querySelectorAll('main ' + POST));
      const i = posts.indexOf(pendente.referencia);
      const destino = i >= 0 ? posts[i + pendente.sentido] : null;
      window.scrollTo(0, pendente.rolagem);
      if (destino) { post = destino; destino.focus({ preventScroll: true }); }
      else pendente.referencia.focus({ preventScroll: true });
      log('salto ao topo desfeito');
      if (!destino) return;
    }
    centralizarPost(post);
    assentarPost(post);
    if (restauracao) {
      // Um j/k que chega ao início da lista é o usuário indo para o topo: não
      // o puxe de volta. Mais abaixo, essa posição vira o novo alvo.
      if (window.scrollY > window.innerHeight) restauracao.alvo = window.scrollY;
      else if (pendente.sentido < 0) terminarRestauracao();
    }
    log('post centralizado');
  }

  // Fotos e vídeos acima do post carregam depois do j/k e empurram a página
  // (principalmente no Safari, que não segura a posição sozinho): por 1,2 s,
  // a cada 150 ms, se o post ativo saiu do meio por mais de 24 px, o script
  // o traz de volta. Para ao tocar na roda do mouse, na tela, no mouse ou em
  // outra tecla que não seja j/k, ao trocar de post ativo e a cada novo j/k.
  let assentando = null; // { post, fim, timer }

  function pararAssentar() {
    if (!assentando) return;
    clearTimeout(assentando.timer);
    assentando = null;
  }

  function assentarPost(post) {
    pararAssentar();
    const estado = { post, fim: Date.now() + 1200, timer: 0 };
    assentando = estado;
    const passo = () => {
      if (assentando !== estado) return;
      if (!post.isConnected || document.activeElement !== post) return pararAssentar();
      const r = post.getBoundingClientRect();
      if (r.height < window.innerHeight - alturaDoTopoFixo()) {
        const diferenca = rolagemParaCentralizar(r.top, r.bottom);
        if (Math.abs(diferenca) > 24) { window.scrollBy(0, diferenca); log('post reassentado', diferenca); }
      }
      if (Date.now() >= estado.fim) return pararAssentar();
      estado.timer = setTimeout(passo, 150);
    };
    estado.timer = setTimeout(passo, 150);
  }

  function aoTeclaFora(e) {
    if (e.code !== 'KeyJ' && e.code !== 'KeyK') pararAssentar();
  }

  // Posts mais altos que a área visível ficam como o X deixou (topo à mostra).
  function centralizarPost(post) {
    const r = post.getBoundingClientRect();
    if (r.height >= window.innerHeight - alturaDoTopoFixo()) return;
    const diferenca = rolagemParaCentralizar(r.top, r.bottom);
    if (Math.abs(diferenca) > 2) window.scrollBy(0, diferenca);
  }

  // =====================================================================
  //  VOLTAR DE UM POST
  //  O X refaz a linha do tempo ao voltar (⌘← depois de abrir um post com
  //  Enter) e às vezes a deixa no topo. O script guarda a rolagem de cada
  //  página no momento do clique ou da tecla que abre outra e, ao voltar,
  //  devolve a página a esse ponto assim que a lista tiver altura para
  //  isso, e o mantém ali por até 3 s caso o X zere de novo. O j/k não
  //  atrapalha; rolar à mão (roda do mouse, toque, clique, outras teclas)
  //  cancela.
  // =====================================================================
  const rolagens = new Map(); // endereço → rolagem de antes de sair dele
  const enderecoAtual = () => location.pathname + location.search;
  let restauracao = null;     // { alvo, fim, parar }

  function guardarRolagem() {
    if (restauracao) return;
    const chave = enderecoAtual();
    rolagens.delete(chave); // reinsere no fim: o mais antigo é o primeiro
    rolagens.set(chave, window.scrollY);
    if (rolagens.size > 30) rolagens.delete(rolagens.keys().next().value);
  }

  // Em cada passo: se a página está fora do topo (o X restaurou, ou o j/k
  // andou), esse é o novo ponto de referência; se ela voltou ao topo (o X
  // ainda não restaurou, ou zerou de novo), o script a devolve ao último
  // ponto, assim que a lista tiver altura para isso.
  function tentarRestaurar() {
    if (!restauracao) return;
    if (window.scrollY > window.innerHeight) { restauracao.alvo = window.scrollY; return; }
    const { alvo } = restauracao;
    const doc = document.scrollingElement || document.documentElement;
    if (doc.scrollHeight < alvo + window.innerHeight) return;
    window.scrollTo(0, alvo);
    log('rolagem restaurada para', alvo);
  }

  // Outras teclas que não o j/k (Home, espaço, setas…) são o usuário
  // rolando: cancelam.
  function aoTeclaDuranteRestauracao(e) {
    if (e.code !== 'KeyJ' && e.code !== 'KeyK') terminarRestauracao();
  }

  function terminarRestauracao() {
    if (!restauracao) return;
    clearTimeout(restauracao.timer);
    for (const t of ['wheel', 'touchstart', 'mousedown']) window.removeEventListener(t, terminarRestauracao, true);
    window.removeEventListener('keydown', aoTeclaDuranteRestauracao, true);
    restauracao = null;
  }

  function aoVoltar() {
    terminarRestauracao();
    const alvo = rolagens.get(enderecoAtual());
    if (!alvo || alvo < window.innerHeight) return; // perto do topo, o X dá conta
    restauracao = { alvo, fim: Date.now() + 3000, timer: 0 };
    for (const t of ['wheel', 'touchstart', 'mousedown']) window.addEventListener(t, terminarRestauracao, { capture: true, passive: true });
    window.addEventListener('keydown', aoTeclaDuranteRestauracao, true);
    const passo = () => {
      if (!restauracao) return;
      tentarRestaurar();
      if (Date.now() > restauracao.fim) return terminarRestauracao();
      restauracao.timer = setTimeout(passo, 100);
    };
    passo();
  }

  if (OPCOES.restaurarRolagem) {
    window.addEventListener('click', guardarRolagem, true);
    window.addEventListener('keydown', guardarRolagem, true);
    window.addEventListener('popstate', aoVoltar);
  }

  if (OPCOES.cliqueAtivaPost) window.addEventListener('click', aoClicarNoPost, true);
  if (OPCOES.centralizarPostNoJK) {
    window.addEventListener('keydown', aoApertarJK, true);
    window.addEventListener('keydown', concluirJK, false);
    document.addEventListener('focusin', aoFocarPost, true);
    if (OPCOES.mostrarAtualAoVoltar) {
      anotarTrocasDePagina();
      window.addEventListener('popstate', aoVoltarDePost);
      for (const t of ['wheel', 'touchstart']) window.addEventListener(t, esquecerVolta, { capture: true, passive: true });
    }
    for (const t of ['wheel', 'touchstart', 'mousedown']) window.addEventListener(t, pararAssentar, { capture: true, passive: true });
    window.addEventListener('keydown', aoTeclaFora, true);
  }

  // =====================================================================
  //  AUTOPLAY SÓ DO POST ATIVO
  //  O X toca sozinho (sem som) todo vídeo que aparece na tela. Aqui só
  //  toca o vídeo do post ativo (o do j/k ou do clique; numa página de
  //  post aberto, o post principal). Quando o post ativo muda, o vídeo do
  //  anterior pausa e o do novo começa. Um play que você mesmo deu (clique
  //  no vídeo ou tecla logo antes, dentro do post) sempre vale. Vídeos
  //  fora da lista de posts (visualizador, tela cheia) não são tocados.
  // =====================================================================
  let ultimoToque = { post: null, quando: 0 }; // último clique/tecla do usuário num post

  function postDoVideo(video) {
    const post = video.closest(POST);
    return post && post.closest('main') ? post : null;
  }

  // O post "selecionado": o que tem o foco. Com o foco perdido (como fica
  // ao voltar de um post), o último post ativo desta página, se estiver na
  // tela: a seleção continua sendo ele. Numa página de post aberto
  // (/usuario/status/123), sem nada disso, o post principal.
  function postSelecionado() {
    const ativo = document.activeElement;
    if (ativo && ativo !== document.body) {
      const p = ativo.closest && ativo.closest(POST);
      if (p && p.closest('main')) return p;
    }
    if (!ativo || ativo === document.body) {
      const lembrado = postLembrado();
      if (lembrado && aMostra(lembrado)) return lembrado;
    }
    const m = /^\/[^/]+\/status\/\d+/.exec(location.pathname);
    if (!m) return null;
    for (const p of document.querySelectorAll('main ' + POST)) {
      if ((p.getAttribute('data-href') || '').startsWith(m[0])) return p;
    }
    return null;
  }

  function aoTocarUsuario(e) {
    // Teclas: só as que tocam/pausam (espaço, Enter); o j/k troca de post.
    if (e.type === 'keydown' && e.code !== 'Space' && e.code !== 'Enter') return;
    const alvo = (e.composedPath && e.composedPath()[0]) || e.target;
    const post = alvo instanceof Element ? alvo.closest(POST) : null;
    ultimoToque = { post, quando: Date.now() };
  }

  function aoComecarVideo(e) {
    const video = e.target;
    if (!(video instanceof HTMLVideoElement)) return;
    if (elementoEmTelaCheia()) return;
    const post = postDoVideo(video);
    if (!post) return; // visualizador de fotos/vídeos, outras páginas
    if (post === postSelecionado()) return;
    if (ultimoToque.post === post && Date.now() - ultimoToque.quando < 1500) return; // play seu
    video.pause();
    log('autoplay barrado fora do post ativo');
  }

  // Play dado pelo Controle de Vídeo (espaço no X): ele avisa o vídeo com o
  // evento "controle-de-video-tocar" logo antes do play. O aviso chega aqui
  // mesmo quando o Controle de Vídeo segura a tecla antes deste script (sem
  // ele, o vídeo de um post fora do ativo era pausado na hora). O evento não
  // borbulha: só a captura vê.
  function aoTocarPeloControle(e) {
    const video = e.target;
    if (!(video instanceof HTMLVideoElement)) return;
    ultimoToque = { post: postDoVideo(video), quando: Date.now() };
  }

  // Ao trocar de post ativo: pausa os vídeos dos outros posts e toca o do
  // novo (sem som, como o X faz), se ele tiver um.
  let postTocando = null;
  function aoTrocarPostAtivo() {
    setTimeout(() => {
      const post = postSelecionado();
      if (post === postTocando) return;
      postTocando = post;
      for (const v of document.querySelectorAll('main ' + POST + ' video')) {
        if (!v.paused && postDoVideo(v) !== post && !elementoEmTelaCheia()) v.pause();
      }
      const video = post && post.querySelector('video');
      if (video && video.paused && !video.ended) {
        const tentativa = video.play();
        if (tentativa && tentativa.catch) tentativa.catch(() => {});
        log('vídeo do post ativo tocando');
      }
    }, 0);
  }

  if (OPCOES.autoplaySoDoPostAtivo) {
    document.addEventListener('play', aoComecarVideo, true); // play não borbulha: só a captura vê
    document.addEventListener('controle-de-video-tocar', aoTocarPeloControle, true);
    window.addEventListener('pointerdown', aoTocarUsuario, true);
    window.addEventListener('keydown', aoTocarUsuario, true);
    document.addEventListener('focusin', aoTrocarPostAtivo, true);
  }

  // =====================================================================
  //  FOTO EM QUALIDADE MÁXIMA AO ABRIR (o, ou clique na foto)
  //  O visualizador do X mostra a versão "large" (até 2048 px). Quando
  //  ela termina de carregar, o script troca pela original
  //  (name=orig, do tamanho em que foi enviada): primeiro aparece a de
  //  2048, logo depois a original, sem tela em branco no meio. Só no
  //  visualizador; as fotos da linha do tempo não mudam.
  // =====================================================================
  function aoCarregarImagem(e) {
    const img = e.target;
    if (!(img instanceof HTMLImageElement)) return;
    const src = img.currentSrc || img.src;
    if (!/^https:\/\/pbs\.twimg\.com\/media\//.test(src) || /[?&]name=orig\b/.test(src)) return;
    if (img.closest(POST) || !img.closest('[role="dialog"]')) return; // só o visualizador
    const url = new URL(src);
    url.searchParams.set('name', 'orig');
    img.removeAttribute('srcset'); // senão o navegador escolhe de novo pela largura
    img.removeAttribute('sizes');
    img.src = url.href;
    log('foto original no visualizador');
  }

  if (OPCOES.fotoOriginalAoAbrir) document.addEventListener('load', aoCarregarImagem, true); // load não borbulha

  log('script carregado, v' + VERSAO);
})();
