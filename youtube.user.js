// ==UserScript==
// @name         YouTube
// @namespace    youtube
// @version      0.11
// @description  4 vídeos por fileira no Início, em Inscrições e nos canais, sem espaços vazios e só com fileiras completas; miniaturas dos vídeos baixadas um pouco antes de aparecerem na tela; vídeos de música e Mixes só no filtro Música, não em Tudo; prateleira de Shorts sem título e com o mesmo espaço entre fileiras dos vídeos comuns; sem os botões de teclado, microfone, Criar e notificações; nos Shorts, os botões do topo do player só aparecem com o vídeo pausado; Esc fecha o miniplayer. Opções fixas no código.
// @author       vinivondegurechaff e Claude (Anthropic)
// @match        https://www.youtube.com/*
// @match        https://youtube.com/*
// @run-at       document-start
// @grant        none
// @inject-into  auto
// @noframes
// @updateURL    https://raw.githubusercontent.com/vinivondegurechaff/userscripts/main/youtube.user.js
// @downloadURL  https://raw.githubusercontent.com/vinivondegurechaff/userscripts/main/youtube.user.js
// ==/UserScript==

(function () {
  'use strict';

  // =====================================================================
  //  OPÇÕES
  //  true = ligado, false = desligado. Depois de mudar algo, salve o script
  //  no AdGuard e recarregue o YouTube.
  // =====================================================================
  const OPCOES = {
    // ----- Grade do Início -----
    gradePropria: true,             // VIDEOS_POR_LINHA vídeos por fileira no Início, em Inscrições e nos canais, sem espaços vazios e só com fileiras completas
    esconderMusicaEmTudo: true,     // no Início, com o filtro "Tudo", esconde os vídeos de música (os que têm a nota ♪ ao lado da duração); no filtro "Música" eles aparecem
    esconderMixesEmTudo: true,      // no Início, com o filtro "Tudo", esconde também os Mixes (playlists automáticas do YouTube)
    esconderTituloShorts: true,     // tira a linha do título "Shorts" (ícone, texto e menu ⋮) da prateleira de Shorts, com o mesmo espaço entre fileiras dos vídeos comuns

    // ----- Barra superior -----
    esconderTeclado: true,          // esconde o ícone de teclado dentro da caixa de pesquisa
    esconderMicrofone: true,        // esconde o botão de pesquisa por voz (microfone)
    esconderCriar: true,            // esconde o botão "Criar"
    esconderNotificacoes: true,     // esconde o sino de notificações

    // ----- Shorts -----
    controlesShortsSoPausado: true, // nos Shorts, a barra do topo do player (play, som, legendas, ⋮, tela cheia) só aparece com o vídeo pausado

    // ----- Miniaturas -----
    adiantarMiniaturas: true,       // baixa as miniaturas um pouco antes de elas entrarem na tela, para não aparecerem vazias ao rolar

    // ----- Miniplayer -----
    fecharMiniplayerComEsc: true,   // com o miniplayer aberto, o Esc fecha o miniplayer (e o Esc não segue para o navegador)

    // ----- Avançado -----
    diagnostico: false,             // mensagens no console
  };

  const VIDEOS_POR_LINHA = 4;
  const LARGURA_MINIMA_GRADE = 1000; // janelas mais estreitas (px) mantêm o número de vídeos por linha do YouTube
  const MARGEM_MINIATURAS = 1.5;
  const MAX_MINIATURAS_JUNTAS = 3;     // quantas miniaturas adiantadas podem estar sendo baixadas ao mesmo tempo (as outras esperam na fila)
  const PAUSA_AO_NAVEGAR_MS = 2500;    // depois de um clique num vídeo, por quanto tempo as miniaturas adiantadas ficam paradas, para a rede ficar livre para a página do vídeo

  // Marcas que o YouTube põe dentro de um vídeo do Início. Usadas no CSS e
  // na contagem das fileiras completas, para as duas partes concordarem.
  const FILTRO_TUDO = 'ytd-feed-filter-chip-bar-renderer yt-chip-cloud-chip-renderer:first-of-type[selected]';
  const MARCA_MUSICA = '.ytThumbnailBottomOverlayViewModelBadgeContainer .ytBadgeShapeIcon';   // nota ♪ ao lado da duração
  const MARCA_MIX = 'a[href*="list=RD"][href*="start_radio=1"]';                                 // link que abre um Mix
  const ESCONDIDOS_EM_TUDO = [
    OPCOES.esconderMusicaEmTudo && MARCA_MUSICA,
    OPCOES.esconderMixesEmTudo && MARCA_MIX,
  ].filter(Boolean).join(', ');     // quantas telas abaixo da janela as miniaturas começam a ser baixadas

  const VERSAO = '0.11';
  const log = (...a) => OPCOES.diagnostico && console.log('[YouTube]', ...a);

  // Em document-start o <html> pode ainda não existir: espera por ele
  function quandoHouverRaiz(fn) {
    if (document.documentElement) { fn(); return; }
    new MutationObserver((_, o) => {
      if (!document.documentElement) return;
      o.disconnect();
      fn();
    }).observe(document, { childList: true });
  }

  quandoHouverRaiz(iniciar);

  function iniciar() {
    const raiz = document.documentElement;

    // ===================================================================
    //  CSS
    //  Tudo o que é visual é CSS puro: nada de varrer a página.
    // ===================================================================
    const css = [];

    if (OPCOES.gradePropria) css.push(`
    /* Vídeos por linha. O YouTube agrupa os vídeos em linhas próprias;
       "display: contents" desfaz essas linhas para os vídeos fluírem livremente. */
    @media (min-width: ${LARGURA_MINIMA_GRADE}px) {
      ytd-rich-grid-renderer {
        --ytd-rich-grid-items-per-row: ${VIDEOS_POR_LINHA} !important;
        --ytd-rich-grid-posts-per-row: ${VIDEOS_POR_LINHA} !important;
      }
      ytd-rich-grid-row,
      ytd-rich-grid-row > #contents { display: contents !important; }
    }`);

    if (OPCOES.gradePropria) css.push(`
    /* Espaços vazios. O YouTube posiciona as prateleiras (como a de Shorts)
       como se houvesse outro número de vídeos por linha, deixando buracos
       antes delas. Uma grade com preenchimento "dense" deixa os próximos
       vídeos subirem para esses buracos; os blocos de largura total ficam
       com uma linha inteira só para eles. */
    @media (min-width: ${LARGURA_MINIMA_GRADE}px) {
      ytd-rich-grid-renderer > #contents {
        display: grid !important;
        grid-template-columns: repeat(${VIDEOS_POR_LINHA}, minmax(0, 1fr)) !important;
        grid-auto-flow: row dense !important;
        align-items: start !important;
      }
      ytd-rich-grid-renderer > #contents > :not(ytd-rich-item-renderer):not(ytd-rich-grid-row) {
        grid-column: 1 / -1 !important;
      }
      ytd-rich-grid-renderer > #contents > ytd-rich-item-renderer,
      ytd-rich-grid-row ytd-rich-item-renderer {
        width: auto !important;
        min-width: 0 !important;
        max-width: none !important;
        margin-left: calc(var(--ytd-rich-grid-item-margin, 16px) / 2) !important;
        margin-right: calc(var(--ytd-rich-grid-item-margin, 16px) / 2) !important;
      }
    }`);

    if (OPCOES.gradePropria) css.push(`
    /* Vídeos que sobram na última fileira enquanto a próxima leva carrega
       (a marca é posta e tirada pelo código "FILEIRAS COMPLETAS", abaixo). */
    ytd-rich-grid-renderer > #contents > ytd-rich-item-renderer.youtube-script-sobra { display: none !important; }`);

    if (OPCOES.esconderMusicaEmTudo) css.push(`
    /* Vídeos de música no filtro "Tudo" do Início. O YouTube marca esses
       vídeos com uma nota musical (♪) ao lado da duração, e é o único ícone
       que aparece nessa etiqueta. A regra só vale quando o primeiro filtro
       ("Tudo") está selecionado; nos outros filtros, como "Música", nada muda.
       O YouTube reaproveita os blocos de vídeo ao trocar de filtro; como a
       regra é CSS, ela se atualiza sozinha. */
    ytd-browse[page-subtype="home"]:has(${FILTRO_TUDO})
      ytd-rich-grid-renderer ytd-rich-item-renderer:has(${MARCA_MUSICA}) { display: none !important; }`);

    if (OPCOES.esconderMixesEmTudo) css.push(`
    /* Mixes no filtro "Tudo" do Início. O link de um Mix abre uma playlist
       automática (list=RD... com start_radio=1); a regra segue o link, que
       não depende do idioma da página. Mesma condição do filtro acima. */
    ytd-browse[page-subtype="home"]:has(${FILTRO_TUDO})
      ytd-rich-grid-renderer ytd-rich-item-renderer:has(${MARCA_MIX}) { display: none !important; }`);

    if (OPCOES.controlesShortsSoPausado) css.push(`
    /* Barra de botões no topo do player dos Shorts. O player marca o estado
       com as classes playing-mode e paused-mode; enquanto o vídeo toca, a
       barra fica invisível (e sem receber cliques), no mesmo lugar, para nada
       pular quando ela volta ao pausar. Clicar no vídeo continua pausando. */
    ytd-shorts #player-container:has(#shorts-player.playing-mode) ytd-shorts-player-controls { visibility: hidden !important; }`);

    if (OPCOES.esconderTituloShorts) css.push(`
    /* Linha do título "Shorts" da prateleira de Shorts (ícone, texto e menu ⋮).
       Sem ela, os Shorts começam à mesma distância da fileira de cima que
       as fileiras de vídeos comuns entre si; embaixo, o espaço da prateleira
       (54 px) passa a ser o mesmo das fileiras (--ytd-rich-grid-row-margin). */
    ytd-rich-shelf-renderer[is-shorts] #rich-shelf-header { display: none !important; }
    ytd-rich-shelf-renderer[is-shorts] #dismissible { margin-bottom: var(--ytd-rich-grid-row-margin, 36px) !important; }`);

    if (OPCOES.esconderTeclado) css.push(`
    /* Ícone de teclado dentro da caixa de pesquisa */
    ytd-masthead ytd-text-input-assistant,
    ytd-masthead .ytSearchboxComponentYtdTextInputAssistantWrapper { display: none !important; }`);

    if (OPCOES.esconderMicrofone) css.push(`
    /* Botão de pesquisa por voz ao lado da caixa de pesquisa */
    ytd-masthead #voice-search-button { display: none !important; }`);

    if (OPCOES.esconderCriar) css.push(`
    /* Botão "Criar" na barra superior. O botão de fazer login (que só aparece
       sem login) é um botão do mesmo tipo, então fica de fora. */
    ytd-masthead #buttons ytd-button-renderer:not(:has(a[href*="ServiceLogin"])) { display: none !important; }`);

    if (OPCOES.esconderNotificacoes) css.push(`
    /* Sino de notificações na barra superior */
    ytd-masthead ytd-notification-topbar-button-renderer { display: none !important; }`);

    if (css.length) {
      const estilo = document.createElement('style');
      estilo.id = 'youtube-script-estilo';
      estilo.textContent = css.join('\n');   // textContent, não innerHTML: o YouTube exige Trusted Types
      (document.head || raiz).appendChild(estilo);
    }

    // ===================================================================
    //  FILEIRAS COMPLETAS
    //  O YouTube manda os vídeos em levas que não fecham fileiras de 4.
    //  Sempre que a grade muda, os vídeos visíveis são contados e os que
    //  sobram na última fileira ficam ocultos até a próxima leva chegar.
    //  No fim do feed (sem mais nada para carregar), todos aparecem.
    //  A contagem não mede a página: um vídeo conta como visível quando o
    //  YouTube não o escondeu (atributo hidden) e quando ele não tem a marca
    //  de música ou de Mix com o filtro "Tudo" (as mesmas regras do CSS).
    //  Roda quando a lista muda, quando o YouTube esconde ou mostra um vídeo
    //  (ele reaproveita os blocos ao trocar de filtro) e quando o filtro muda;
    //  no máximo uma vez por quadro, com duas conferências logo depois, para
    //  os vídeos que terminam de se montar mais tarde. Só mexe nas marcas que
    //  mudaram.
    // ===================================================================
    if (OPCOES.gradePropria) (function fileirasCompletas() {
      const SOBRA = 'youtube-script-sobra';
      const GRADES = 'ytd-rich-grid-renderer > #contents';
      const observadas = new WeakSet();
      let quadroPedido = false, conferencia1 = 0, conferencia2 = 0, fimDoRedimensionamento = 0;

      // Com o filtro "Tudo" do Início, os vídeos de música e os Mixes ficam escondidos pelo CSS
      function filtroTudo(conteudo) {
        if (!ESCONDIDOS_EM_TUDO) return false;
        const pagina = conteudo.closest('ytd-browse');
        return !!pagina && pagina.getAttribute('page-subtype') === 'home' && !!pagina.querySelector(FILTRO_TUDO);
      }

      function ajustarGrade(conteudo) {
        const marcar = new Set();
        if (window.innerWidth >= LARGURA_MINIMA_GRADE &&                                // grade própria ligada
            conteudo.querySelector(':scope > ytd-continuation-item-renderer')) {        // ainda há o que carregar
          const tudo = filtroTudo(conteudo);
          const visiveis = [];
          for (const el of conteudo.children) {
            if (el.tagName !== 'YTD-RICH-ITEM-RENDERER' || el.hidden) continue;
            if (tudo && el.querySelector(ESCONDIDOS_EM_TUDO)) continue;
            visiveis.push(el);
          }
          const sobra = visiveis.length % VIDEOS_POR_LINHA;
          for (let i = visiveis.length - sobra; i < visiveis.length; i++) marcar.add(visiveis[i]);
          if (sobra) log('fileira incompleta: escondidos', sobra, 'de', visiveis.length);
        }
        for (const el of conteudo.querySelectorAll(':scope > .' + SOBRA)) {
          if (!marcar.has(el)) el.classList.remove(SOBRA);
        }
        for (const el of marcar) {
          if (!el.classList.contains(SOBRA)) el.classList.add(SOBRA);
        }
      }

      function ajustar() {
        for (const conteudo of document.querySelectorAll(GRADES)) ajustarGrade(conteudo);
      }

      function pedirAjuste() {
        if (quadroPedido) return;
        quadroPedido = true;
        requestAnimationFrame(() => {
          quadroPedido = false;
          ajustar();
          clearTimeout(conferencia1);
          clearTimeout(conferencia2);
          conferencia1 = setTimeout(ajustar, 400);    // depois que os vídeos novos se montam
          conferencia2 = setTimeout(ajustar, 1500);   // e os que demoram mais
        });
      }

      // A lista de vídeos de cada grade (sem descer nos vídeos)
      const vigiaLista = new MutationObserver(pedirAjuste);
      // Vídeos escondidos ou mostrados pelo YouTube, e troca de filtro
      const vigiaEstado = new MutationObserver(registros => {
        for (const r of registros) {
          if (r.attributeName === 'selected' || observadas.has(r.target.parentNode)) { pedirAjuste(); return; }
        }
      });

      function conectar() {
        for (const conteudo of document.querySelectorAll(GRADES)) {
          if (observadas.has(conteudo)) continue;
          observadas.add(conteudo);
          vigiaLista.observe(conteudo, { childList: true });
          vigiaEstado.observe(conteudo, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
          const filtros = conteudo.closest('ytd-browse')?.querySelector('ytd-feed-filter-chip-bar-renderer');
          if (filtros) vigiaEstado.observe(filtros, { subtree: true, attributes: true, attributeFilter: ['selected'] });
        }
        pedirAjuste();
      }

      // O YouTube troca de página sem recarregar e avisa com estes eventos
      window.addEventListener('yt-page-data-updated', conectar);
      window.addEventListener('yt-navigate-finish', conectar);
      // Ao redimensionar a janela, espera você terminar para refazer a conta
      window.addEventListener('resize', () => {
        clearTimeout(fimDoRedimensionamento);
        fimDoRedimensionamento = setTimeout(pedirAjuste, 200);
      });
    })();

    // ===================================================================
    //  MINIATURAS ADIANTADAS
    //  O YouTube só começa a baixar a miniatura de um vídeo quando ela entra
    //  na tela; por isso, ao rolar, aparecem quadros vazios por um instante.
    //  Aqui, cada miniatura que chega a MARGEM_MINIATURAS telas abaixo da
    //  janela é baixada antes, com prioridade baixa, no mesmo endereço e
    //  tamanho que o YouTube vai pedir. Quando ela entra na tela, o navegador
    //  já a tem guardada e a mostra na hora.
    //  O endereço sai dos dados que o próprio YouTube guarda em cada bloco
    //  da página; se ele não for encontrado, a miniatura fica como sempre.
    //  Desde a v0.10, no máximo MAX_MINIATURAS_JUNTAS baixam juntas e tudo
    //  para por um instante quando você clica num vídeo (PAUSA_AO_NAVEGAR_MS),
    //  para a rede não ficar ocupada quando a página do vídeo é pedida.
    //  Custo: um vigia de visibilidade (IntersectionObserver), sem medir a
    //  página e sem varrê-la de tempos em tempos.
    // ===================================================================
    if (OPCOES.adiantarMiniaturas) (function adiantarMiniaturas() {
      const IMAGENS = 'img.ytCoreImageHost, img.yt-core-image';
      const MOLDURAS = '.ytThumbnailViewModelImage, ytd-thumbnail, yt-thumbnail-view-model';
      const pedidas = new Set();          // endereços já adiantados
      const baixando = new Set();         // imagens em download (guardadas até terminar)
      const fila = [];                    // endereços esperando a vez (no máximo MAX_MINIATURAS_JUNTAS baixam juntos)
      let paradoAte = 0, retomar = 0;     // pausa ao navegar: nada novo é pedido até esse instante
      const vigiadas = new WeakSet();
      const indices = new WeakMap();      // dados de um bloco → (vídeo → tamanhos da miniatura)
      let novos = [], quadroPedido = false;

      // Os dados de um bloco, organizados por vídeo (montado uma vez por bloco)
      function indice(dados) {
        let mapa = indices.get(dados);
        if (mapa) return mapa;
        mapa = new Map();
        const vistos = new Set();
        (function percorrer(o, nivel) {
          if (!o || typeof o !== 'object' || nivel > 20 || vistos.has(o) || vistos.size > 50000) return;
          vistos.add(o);
          if (typeof o.url === 'string' && o.width > 0) {
            const r = /\/vi(?:_webp)?\/([\w-]{11})\//.exec(o.url);
            if (r) {
              if (!mapa.has(r[1])) mapa.set(r[1], []);
              mapa.get(r[1]).push({ url: o.url, largura: o.width });
            }
          }
          for (const k in o) percorrer(o[k], nivel + 1);
        })(dados, 0);
        indices.set(dados, mapa);
        return mapa;
      }

      // Qual vídeo a miniatura mostra (pelo link em volta dela)
      function idDoVideo(img) {
        const link = img.closest('a[href]');
        if (!link) return null;
        const r = /[?&]v=([\w-]{11})|\/shorts\/([\w-]{11})/.exec(link.getAttribute('href'));
        return r ? (r[1] || r[2]) : null;
      }

      // Os tamanhos disponíveis da miniatura, procurados do bloco mais próximo para fora
      function tamanhosDe(img) {
        const id = idDoVideo(img);
        if (!id) return null;
        for (let n = img, i = 0; n && i < 20; n = n.parentElement, i++) {
          let dados = null;
          try { dados = n.data || (n.__data && n.__data.data); } catch (e) { /* bloco sem dados */ }
          if (dados && typeof dados === 'object') {
            const lista = indice(dados).get(id);
            if (lista && lista.length) return lista;
          }
        }
        return null;
      }

      // O mesmo tamanho que o YouTube escolhe: o menor que cobre a largura na tela
      function escolher(lista, largura) {
        const ordenada = lista.slice().sort((a, b) => a.largura - b.largura);
        const precisa = largura * (window.devicePixelRatio || 1);
        return (ordenada.find(f => f.largura >= precisa) || ordenada[ordenada.length - 1]).url;
      }

      function adiantar(img, largura) {
        if (img.getAttribute('src')) return;              // o YouTube já pediu esta
        const lista = tamanhosDe(img);
        if (!lista) return;
        const url = escolher(lista, largura);
        if (pedidas.has(url)) return;
        if (pedidas.size > 3000) pedidas.clear();
        pedidas.add(url);
        fila.push(url);
        if (fila.length > 24) fila.shift();    // fila velha: a miniatura já saiu de perto da tela
        andarFila();
      }

      // Baixa da fila só algumas por vez e nunca durante a pausa ao navegar
      function andarFila() {
        while (fila.length && baixando.size < MAX_MINIATURAS_JUNTAS && performance.now() >= paradoAte) {
          const url = fila.shift();
          const imagem = new Image();
          try { imagem.fetchPriority = 'low'; } catch (e) { /* navegador sem prioridade */ }
          imagem.decoding = 'async';
          const soltar = () => { clearTimeout(limite); if (baixando.delete(imagem)) andarFila(); };
          const limite = setTimeout(soltar, 8000);   // pedido que não termina não segura a vez das outras
          imagem.onload = imagem.onerror = soltar;
          baixando.add(imagem);
          imagem.src = url;
          log('miniatura adiantada:', url.slice(0, 60));
        }
      }

      // Clique num vídeo ou troca de página: larga a fila, cancela o que ainda está baixando
      // e espera a página nova se acomodar antes de adiantar mais miniaturas
      function pausarAoNavegar() {
        paradoAte = performance.now() + PAUSA_AO_NAVEGAR_MS;
        fila.length = 0;
        for (const imagem of baixando) { imagem.onload = imagem.onerror = null; imagem.src = ''; }
        baixando.clear();
        clearTimeout(retomar);
        retomar = setTimeout(andarFila, PAUSA_AO_NAVEGAR_MS + 50);
        log('pausa das miniaturas adiantadas (navegando)');
      }

      window.addEventListener('pointerdown', e => {
        if (e.button !== 0 || !e.target || !e.target.closest) return;
        if (e.target.closest('a[href^="/watch"], a[href^="/shorts/"], a[href^="/playlist"]')) pausarAoNavegar();
      }, true);
      window.addEventListener('yt-navigate-start', pausarAoNavegar);

      const vigia = new IntersectionObserver(entradas => {
        for (const e of entradas) {
          if (!e.isIntersecting) continue;
          vigia.unobserve(e.target);              // uma vez basta; sem isso, o vigia guardaria as miniaturas que saíram da página
          adiantar(e.target, e.boundingClientRect.width);
        }
      }, { rootMargin: '0px 0px ' + Math.round(MARGEM_MINIATURAS * 100) + '% 0px' });

      function vigiar(img) {
        if (vigiadas.has(img) || !img.closest(MOLDURAS)) return;
        vigiadas.add(img);
        vigia.observe(img);
      }

      // Miniaturas novas: processadas no máximo uma vez por quadro
      function processar() {
        quadroPedido = false;
        const lote = novos;
        novos = [];
        for (const no of lote) {
          if (!no.isConnected) continue;
          if (no.matches(IMAGENS)) vigiar(no);
          else for (const img of no.querySelectorAll(IMAGENS)) vigiar(img);
        }
      }

      new MutationObserver(registros => {
        for (const r of registros) {
          for (const no of r.addedNodes) if (no.nodeType === 1) novos.push(no);
        }
        if (novos.length && !quadroPedido) {
          quadroPedido = true;
          requestAnimationFrame(processar);
        }
      }).observe(raiz, { childList: true, subtree: true });

      // Miniaturas que já estavam na página quando o script chegou
      novos.push(raiz);
      quadroPedido = true;
      requestAnimationFrame(processar);
    })();

    // ===================================================================
    //  ESC FECHA O MINIPLAYER
    //  Com o miniplayer aberto, o Esc aperta o botão "Fechar" do próprio
    //  miniplayer e não segue adiante, para o navegador não usar o Esc para
    //  sair da tela cheia. Sem miniplayer, o Esc segue normal. Não age
    //  enquanto você digita nem com ⌘, ⌃, ⌥ ou ⇧.
    //  O ouvinte é registrado em document-start, na fase de captura, para
    //  pegar o Esc antes do YouTube.
    // ===================================================================
    if (OPCOES.fecharMiniplayerComEsc) {
      const digitando = e => {
        const alvo = (e.composedPath && e.composedPath()[0]) || e.target;
        if (!alvo || alvo.nodeType !== 1) return false;
        return alvo.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(alvo.tagName);
      };

      window.addEventListener('keydown', e => {
        if (e.key !== 'Escape' || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.isComposing) return;
        if (digitando(e)) return;
        const app = document.querySelector('ytd-app');
        if (!app || !app.hasAttribute('miniplayer-is-active')) return;   // miniplayer fechado
        const miniplayer = document.querySelector('ytd-miniplayer');
        const botoes = miniplayer ? [...miniplayer.querySelectorAll('button.ytp-miniplayer-close-button')] : [];
        const fechar = botoes.find(b => b.getClientRects().length) || botoes[0];
        if (!fechar) return;                                            // botão não achado: o Esc segue normal
        e.preventDefault();
        e.stopImmediatePropagation();
        fechar.click();
        log('miniplayer fechado pelo Esc');
      }, true);
    }

    log('script carregado, versão', VERSAO);
  }
})();
