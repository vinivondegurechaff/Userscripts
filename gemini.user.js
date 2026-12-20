// ==UserScript==
// @name         Gemini
// @namespace    gemini
// @version      0.2
// @description  Deixa o Gemini mais limpo e calmo: sem o aviso "pode cometer erros", sem o botão de baixar o app, sem faixas de promoção e sem as etiquetas de fontes no meio do texto; barra lateral começa expandida; respostas com fonte maior numa coluna estreita. Leve: quase tudo é CSS.
// @author       vinivondegurechaff e Claude (Anthropic)
// @match        https://gemini.google.com/*
// @run-at       document-start
// @grant        none
// @inject-into  auto
// @noframes
// @updateURL    https://raw.githubusercontent.com/vinivondegurechaff/userscripts/main/gemini.user.js
// @downloadURL  https://raw.githubusercontent.com/vinivondegurechaff/userscripts/main/gemini.user.js
// ==/UserScript==

(function () {
  'use strict';

  // =====================================================================
  //  OPÇÕES
  //  true liga, false desliga. Depois de mudar, salve o script no AdGuard
  //  e recarregue o Gemini.
  // =====================================================================
  const OPCOES = {
    // ----- Limpeza -----
    esconderAvisoDeErros: true,       // frase "O Gemini é uma IA e pode cometer erros." embaixo da caixa de texto
    esconderBaixarApp: true,          // botão "Baixar app" no canto de cima
    esconderPromocoes: true,          // faixas de assinatura/upgrade no topo e na tela inicial
    esconderAnuncios: true,           // faixas de novidades do Gemini no topo da página
    esconderFontesNoTexto: true,      // etiquetas cinza de fontes no meio das respostas (como "Apple Support")

    // ----- Barra lateral -----
    barraLateralExpandida: true,      // ao abrir o Gemini, expande a barra lateral (o botão continua funcionando)

    // ----- Leitura -----
    fonteMaior: true,                 // texto das respostas maior (tamanho em TAMANHO_DA_FONTE, abaixo)
    fonteMaiorNaPergunta: true,       // suas perguntas no mesmo tamanho das respostas
    colunaEstreita: true,             // respostas, tabelas e perguntas numa coluna só (largura em LARGURA_DA_COLUNA)
    menosTransicoes: true,            // corta os efeitos de deslizar e esmaecer (o indicador de carregamento continua)

    // ----- Avançado -----
    diagnostico: false,               // mensagens no console
  };

  const VERSAO = '0.2';
  const TAMANHO_DA_FONTE = 20;        // em pixels (o Gemini usa 17)
  const ESPACO_ENTRE_LINHAS = 1.6;    // altura da linha (1.4 é mais junto, 1.8 mais solto)
  const LARGURA_DA_COLUNA = 720;      // em pixels (o Gemini usa cerca de 708 no texto e deixa as tabelas largas)
  const JANELA_MINIMA = 1000;         // abaixo desta largura de janela, em pixels, a barra não é expandida (cobriria a conversa)

  const log = (...a) => OPCOES.diagnostico && console.log('[Gemini]', ...a);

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
  //  Só entra o CSS das opções ligadas. O navegador aplica as regras
  //  sozinho quando cada elemento aparece, sem o script varrer a página.
  //  Os seletores usam os nomes dos componentes do Gemini (como
  //  <hallucination-disclaimer>), que mudam bem menos que as classes.
  // =====================================================================
  const ESCONDER = '{ display: none !important; }';

  // Texto corrido das respostas. Os blocos de código ficam de fora, com o
  // tamanho original.
  const TEXTO = 'model-response .markdown';

  const BLOCOS = {
    esconderAvisoDeErros: `
      hallucination-disclaimer ${ESCONDER}`,

    esconderBaixarApp: `
      desktop-get-app-button ${ESCONDER}`,

    esconderPromocoes: `
      chat-app-banners,
      zero-state-banners ${ESCONDER}`,

    esconderAnuncios: `
      chat-app-announcement-banners ${ESCONDER}`,

    // A lista de fontes no fim da resposta continua, só somem as do meio do texto
    esconderFontesNoTexto: `
      model-response :is(sources-carousel-inline, source-inline-chip, source-footnote) ${ESCONDER}`,

    fonteMaior: `
      ${TEXTO} {
        font-size: ${TAMANHO_DA_FONTE}px !important;
        line-height: ${ESPACO_ENTRE_LINHAS} !important;
      }
      ${TEXTO} :is(p, li, td, th, blockquote) {
        font-size: inherit !important;
        line-height: inherit !important;
      }
      ${TEXTO} h1 { font-size: 1.45em !important; line-height: 1.3 !important; }
      ${TEXTO} h2 { font-size: 1.3em !important;  line-height: 1.3 !important; }
      ${TEXTO} h3 { font-size: 1.18em !important; line-height: 1.35 !important; }
      ${TEXTO} :is(h4, h5, h6) { font-size: 1.05em !important; line-height: 1.4 !important; }`,

    fonteMaiorNaPergunta: `
      user-query .query-text {
        font-size: ${TAMANHO_DA_FONTE}px !important;
        line-height: 1.5 !important;
      }`,

    colunaEstreita: `
      ${TEXTO} > * {
        max-width: ${LARGURA_DA_COLUNA}px !important;
        margin-left: auto !important;
        margin-right: auto !important;
      }
      user-query { max-width: ${LARGURA_DA_COLUNA}px !important; }`,

    // Só transições: as animações ficam, porque o Gemini as usa para mostrar
    // que a resposta ainda está sendo gerada.
    menosTransicoes: `
      *, *::before, *::after {
        transition-duration: 0.01ms !important;
        transition-delay: 0s !important;
      }`,
  };

  const estilo = document.createElement('style');
  estilo.id = 'gemini-limpo';
  estilo.textContent = Object.keys(BLOCOS).filter(k => OPCOES[k]).map(k => BLOCOS[k]).join('\n');
  quandoHouverRaiz(() => (document.head || document.documentElement).appendChild(estilo));
  log('CSS aplicado');

  // =====================================================================
  //  BARRA LATERAL EXPANDIDA
  //  O Gemini lembra se a barra lateral ficou aberta ou fechada. Ao abrir o
  //  Gemini (só nessa hora, não a cada troca de conversa), o script espera o
  //  botão da barra aparecer e, se ela estiver recolhida, clica uma vez em
  //  "Abrir barra lateral". Depois disso, o observador é desligado: se você
  //  recolher a barra, ela fica recolhida até a próxima vez que abrir o
  //  Gemini. Em janelas estreitas (menos de JANELA_MINIMA) o script não mexe,
  //  porque a barra ficaria por cima da conversa.
  // =====================================================================
  if (OPCOES.barraLateralExpandida) {
    const ESPERA_MAXIMA = 15000;   // desiste depois de 15 s, se o botão não aparecer

    const barraAberta = () => !!document.body && document.body.classList.contains('chat-app-side-nav-open');
    // Só um botão que está de fato na tela: o Gemini também guarda uma cópia
    // escondida e desativada do botão de abrir.
    const visivel = b => !!b && !b.disabled && b.getClientRects().length > 0;
    const botaoFechar = () => document.querySelector('.close-sidenav-button button[aria-expanded="true"]');
    const botaoAbrir = () => {
      for (const b of document.querySelectorAll('side-nav-sparkle-button button[aria-expanded="false"]')) {
        if (visivel(b)) return b;
      }
      return null;
    };

    let terminado = false, agendado = false, observador = null, limite = 0;

    const terminar = motivo => {
      if (terminado) return;
      terminado = true;
      if (observador) observador.disconnect();
      clearTimeout(limite);
      log('barra lateral:', motivo);
    };

    const tentar = () => {
      agendado = false;
      if (terminado || !document.body) return;
      if (window.innerWidth < JANELA_MINIMA) { terminar('janela estreita, nada feito'); return; }
      if (barraAberta() && visivel(botaoFechar())) { terminar('já estava expandida'); return; }
      const botao = botaoAbrir();
      if (!botao) return;                       // ainda não apareceu
      botao.click();
      terminar('expandida');
    };

    const agendar = () => { if (!agendado && !terminado) { agendado = true; requestAnimationFrame(tentar); } };

    quandoHouverRaiz(() => {
      observador = new MutationObserver(agendar);
      observador.observe(document.documentElement, { childList: true, subtree: true });
      limite = setTimeout(() => terminar('botão não encontrado'), ESPERA_MAXIMA);
      agendar();
    });
  }

  log('script carregado, versão ' + VERSAO);
})();
