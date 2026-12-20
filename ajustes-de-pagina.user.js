// ==UserScript==
// @name         Ajustes de Página
// @namespace    ajustes-de-pagina
// @version      0.8
// @description  Com ⌥⇧A, abre um seletor parecido com o "Inspecionar" do navegador: clique num elemento e, no painel, deixe-o maior ou menor, esconda-o, tire os filtros dele, marque-o (moldura, marca-texto, nota) ou escreva CSS para ele, só nele, nos parecidos ou em todos do mesmo tipo. ← e → passam pelas camadas empilhadas no ponto do clique. Os ajustes ficam guardados no próprio site e voltam sozinhos.
// @author       vinivondegurechaff e Claude (Anthropic)
// @match        *://*/*
// @run-at       document-start
// @grant        none
// @inject-into  auto
// @noframes
// @updateURL    https://raw.githubusercontent.com/vinivondegurechaff/userscripts/main/ajustes-de-pagina.user.js
// @downloadURL  https://raw.githubusercontent.com/vinivondegurechaff/userscripts/main/ajustes-de-pagina.user.js
// ==/UserScript==

/*
 * Atalhos (só com o seletor aberto, menos o primeiro):
 *   ⌥⇧A        abre e fecha o seletor (pela posição da tecla, porque o ⌥ troca o caractere)
 *   clique     escolhe o elemento debaixo do mouse (o clique não chega ao site)
 *   ↑ / ↓      escolhe o elemento de fora (o "pai") / volta para o de dentro
 *   ← / →      camada de cima / de baixo, entre as empilhadas no ponto do clique
 *   + / -      deixa maior / menor, de 10% em 10%
 *   Enter      aplica (guarda) as mudanças da prévia
 *   Esc        fecha o seletor (o que não foi aplicado é desfeito)
 * Os ajustes ficam no localStorage do próprio site: cada site guarda só os
 * dele, e nenhuma lista de sites é guardada em lugar nenhum.
 */

(function () {
  'use strict';

  // =====================================================================
  //  OPÇÕES
  //  true liga, false desliga. Depois de mudar, salve o script no AdGuard
  //  e recarregue a página.
  // =====================================================================
  const OPCOES = {
    // ----- Atalho -----
    atalho: true,                  // ⌥⇧A abre e fecha o seletor

    // ----- Ajustes -----
    aplicarAjustes: true,          // aplica os ajustes guardados ao abrir o site (false = guarda, mas não aplica)
    guardarAjustes: true,          // guarda os ajustes no site (false = valem só até recarregar a página)
    previaAntesDeAplicar: true,    // as mudanças aparecem na hora, mas só ficam guardadas com o Aplicar (ou Enter); fechar sem aplicar desfaz (false = guarda cada mudança na hora)
    forcarTamanho: true,           // se a imagem não crescer com o Maior (a moldura dela manda no tamanho), aumenta a moldura no lugar dela

    // ----- Painel -----
    etiquetaDoElemento: true,      // etiqueta com o nome e o tamanho do elemento debaixo do mouse, como no "Inspecionar"
    painelMaiorEmTelaGrande: true, // em janelas com 2.500 px de largura ou mais, o painel fica 1,5 vez maior (pixels de 3 px)

    // ----- Manutenção -----
    diagnostico: false             // mensagens no console, para achar problemas
  };

  const VERSAO = '0.8';
  const MARCA = 'ajustes-de-pagina';
  const CHAVE = MARCA + ':ajustes';  /* chave no localStorage do site */
  const PASSO_TAMANHO = 0.1;         /* +10% ou -10% a cada toque */
  const TAMANHO_MINIMO = 0.2;
  const TAMANHO_MAXIMO = 5;
  const MAX_CAIXAS = 60;             /* quantos elementos parecidos são contornados de uma vez */
  const TEMPO_CONFIRMAR = 4000;      /* ms para confirmar o "Apagar Tudo" */
  const DISTANCIA_DO_CANTO = 40;     /* px do topo e da lateral da janela até a moldura do painel */

  function log(...partes) {
    if (OPCOES.diagnostico) console.log('[Ajustes de Página ' + VERSAO + ']', ...partes);
  }

  log('Carregou (v' + VERSAO + ').');

  // =====================================================================
  //  AJUSTES GUARDADOS
  //  Uma lista de regras: { s: seletor, z: tamanho (1 = normal), h: escondido,
  //  c: CSS livre, sf: sem filtros, dm: moldura de destaque, dt: marca-texto,
  //  n: nota, f: tamanho forçado { w, h: medidas a 100%, p: tirar o
  //  espaço interno, m: a imagem de dentro, que passa a preencher a moldura,
  //  o: cortar em vez de esticar, k e kw: o cartão em volta e a largura dele } }. Fica no localStorage do site, que já é separado por site:
  //  o script não grava o endereço de nada. Lembre: o Safari pode apagar o
  //  localStorage de um site que você não visita há cerca de 7 dias.
  // =====================================================================

  let regras = [];  /* o que está na tela (com a prévia) */
  let salvas = [];  /* o que está guardado */
  const copiar = (lista) => lista.map((r) => JSON.parse(JSON.stringify(r)));
  const pendente = () => JSON.stringify(regras) !== JSON.stringify(salvas);

  function lerRegras() {
    try {
      const bruto = localStorage.getItem(CHAVE);
      const dados = bruto ? JSON.parse(bruto) : null;
      const lista = dados && Array.isArray(dados.regras) ? dados.regras : [];
      return lista.filter((r) => r && typeof r.s === 'string' && r.s.length > 0);
    } catch (e) {
      return [];
    }
  }

  /* Com a prévia ligada, cada mudança só aparece; o Aplicar é que guarda */
  function gravarRegras() {
    if (!OPCOES.previaAntesDeAplicar) aplicarPrevia();
  }

  function aplicarPrevia() {
    salvas = copiar(regras);
    if (!OPCOES.guardarAjustes) return;
    try {
      if (regras.length) localStorage.setItem(CHAVE, JSON.stringify({ v: 1, regras }));
      else localStorage.removeItem(CHAVE);
    } catch (e) {
      log('Não deu para guardar os ajustes:', e);
    }
  }

  const regraDe = (seletor) => regras.find((r) => r.s === seletor) || null;
  const regraVazia = (r) => (!r.z || r.z === 1) && !r.h && !r.c && !r.sf && !r.dm && !r.dt && !r.n;

  /* Muda a regra de um seletor (cria se não existir; apaga se ficar vazia), aplica e guarda */
  function mudarRegra(seletor, mudanca) {
    let r = regraDe(seletor);
    if (!r) {
      r = { s: seletor };
      regras.push(r);
    }
    Object.assign(r, mudanca);
    if (!r.z || Math.abs(r.z - 1) < 0.001) delete r.z;
    if (!r.h) delete r.h;
    if (!r.c) delete r.c;
    if (!r.sf) delete r.sf;
    if (!r.dm) delete r.dm;
    if (!r.dt) delete r.dt;
    if (!r.n) delete r.n;
    if (!r.z) delete r.f;
    if (regraVazia(r)) regras = regras.filter((x) => x !== r);
    aplicarRegras();
    gravarRegras();
  }

  // =====================================================================
  //  ESTILO DOS AJUSTES
  //  Folha construída (adoptedStyleSheets), que a proteção de estilos (CSP)
  //  de alguns sites não bloqueia, com um <style> comum de reserva. Por ser
  //  CSS, vale também para o que aparece depois na página, sem vigiar nada.
  // =====================================================================

  let folha = null;   /* folha construída */
  let reserva = null; /* <style> de reserva */

  const temFolhaConstruida = () => {
    try {
      return typeof CSSStyleSheet === 'function' && 'adoptedStyleSheets' in document && !!new CSSStyleSheet().replaceSync;
    } catch (e) {
      return false;
    }
  };

  /* Seletor que o navegador aceita (um seletor inválido estragaria a regra) */
  function seletorValido(s) {
    try {
      document.createDocumentFragment().querySelector(s);
      return true;
    } catch (e) {
      return false;
    }
  }

  /* CSS livre: cada declaração ganha !important, para vencer o estilo do site.
     Chaves e "<" saem, para o texto não escapar da regra. */
  function declaracoes(texto) {
    return String(texto || '').replace(/[{}<]/g, '').split(';').map((d) => d.trim())
      .filter((d) => /^[-a-zA-Z]+\s*:\s*\S/.test(d))
      .map((d) => (/!\s*important\s*$/i.test(d) ? d : d + ' !important')).join(';');
  }

  /* Tamanho forçado: a moldura ganha largura e altura fixas (as medidas a 100% vezes o
     tamanho), sem limites de máximo, e a imagem de dentro passa a preenchê-la. A largura
     mínima faz as grades e as fileiras abrirem espaço, em vez de espremer a moldura. */
  function cssForcado(r) {
    const n = (v) => Math.round(v * r.z * 10) / 10 + 'px !important;';
    let css = r.s + '{box-sizing:border-box !important;width:' + n(r.f.w) + 'min-width:' + n(r.f.w) + 'max-width:none !important;' +
      'height:' + n(r.f.h) + 'min-height:' + n(r.f.h) + 'max-height:none !important;flex:0 0 auto !important;' +
      (r.f.p ? 'padding-top:0 !important;padding-bottom:0 !important;' : '') + '}\n';
    if (r.f.m && seletorValido(r.s + ' ' + r.f.m)) {
      css += r.s + ' ' + r.f.m + '{width:100% !important;height:100% !important;max-width:none !important;max-height:none !important;' +
        (r.f.o ? 'object-fit:cover !important;' : '') + '}\n';
    }
    /* Cartão em volta (moldura com o título embaixo, por exemplo): só a largura, para a fileira abrir espaço */
    if (r.f.k && seletorValido(r.f.k)) {
      css += r.f.k + '{width:' + n(r.f.kw) + 'min-width:' + n(r.f.kw) + 'max-width:none !important;flex:0 0 auto !important;}\n';
    }
    return css;
  }

  /* Moldura de destaque em degraus: 3px brancos por dentro e 3px grafite por fora,
     com os cantos recortados (aparece em fundo claro e escuro) */
  const MOLDURA_DESTAQUE = ['0 -3px 0 0 #fff', '0 3px 0 0 #fff', '-3px 0 0 0 #fff', '3px 0 0 0 #fff',
    '0 -6px 0 0 #28282c', '0 6px 0 0 #28282c', '-6px 0 0 0 #28282c', '6px 0 0 0 #28282c'].join(',');
  /* Nota: etiqueta grafite no começo do elemento (imagens e vídeos não mostram notas) */
  const ESTILO_NOTA = 'display:inline-block !important;position:static !important;margin:2px 6px 4px 2px !important;padding:0 6px !important;' +
    'background:#28282c !important;color:#ffffff !important;-webkit-text-fill-color:#ffffff !important;font:600 12px/20px Monaco,ui-monospace,Menlo,monospace !important;' +
    'box-shadow:0 -2px 0 0 #9a9a9a,0 2px 0 0 #9a9a9a,-2px 0 0 0 #9a9a9a,2px 0 0 0 #9a9a9a !important;border:0 !important;border-radius:0 !important;' +
    'width:auto !important;height:auto !important;opacity:1 !important;filter:none !important;text-transform:none !important;white-space:normal !important;';
  /* Texto dentro de content:"" do CSS: aspas, barras e quebras de linha ficam escapadas */
  const textoCSS = (t) => String(t).slice(0, 200).replace(/[\\"]/g, '\\$&').replace(/[\n\r\f]/g, ' ').replace(/</g, '\\3C ');

  function textoDasRegras() {
    if (!OPCOES.aplicarAjustes) return '';
    let css = '';
    for (const r of regras) {
      if (!seletorValido(r.s)) continue;
      let corpo = '';
      if (r.h) corpo += 'display:none !important;';
      if (r.z && r.z !== 1 && r.f) css += cssForcado(r);
      else if (r.z && r.z !== 1) corpo += 'zoom:' + r.z + ' !important;';
      if (r.sf) {
        /* Sem filtros: o elemento e as camadas desenhadas pelo CSS dele (::before e ::after) */
        corpo += 'filter:none !important;backdrop-filter:none !important;-webkit-backdrop-filter:none !important;opacity:1 !important;mix-blend-mode:normal !important;';
        css += r.s + '::before,' + r.s + '::after{background-image:none !important;filter:none !important;backdrop-filter:none !important;-webkit-backdrop-filter:none !important;mix-blend-mode:normal !important;}\n';
      }
      /* Marcações, no visual dos avisos: grafite, branco e moldura em degraus */
      if (r.dm) corpo += 'box-shadow:' + MOLDURA_DESTAQUE + ' !important;';
      if (r.dt) corpo += 'background:#28282c !important;color:#ffffff !important;-webkit-text-fill-color:#ffffff !important;';
      if (r.n) css += r.s + '::before{content:"' + textoCSS('✎ ' + r.n) + '" !important;' + ESTILO_NOTA + '}\n';
      if (r.c) corpo += declaracoes(r.c) + ';';
      if (corpo) css += r.s + '{' + corpo + '}\n';
    }
    return css;
  }

  function aplicarRegras() {
    const css = textoDasRegras();
    if (temFolhaConstruida()) {
      try {
        if (!folha) folha = new CSSStyleSheet();
        folha.replaceSync(css);
        const atuais = Array.from(document.adoptedStyleSheets || []);
        if (css && !atuais.includes(folha)) document.adoptedStyleSheets = atuais.concat(folha);
        return;
      } catch (e) {
        log('Folha construída falhou; usando o <style> de reserva.', e);
      }
    }
    if (!css && !reserva) return;
    if (!reserva) {
      reserva = document.createElement('style');
      reserva.id = MARCA + '-estilo';
    }
    if (reserva.textContent !== css) reserva.textContent = css;
    if (!reserva.isConnected) {
      const pai = document.head || document.documentElement;
      if (pai) pai.appendChild(reserva);
    }
  }

  regras = lerRegras();
  salvas = copiar(regras);
  if (regras.length) {
    aplicarRegras();
    log('Ajustes aplicados:', regras.length);
  }
  /* Em document-start o <head> pode ainda não existir: confere de novo */
  document.addEventListener('DOMContentLoaded', () => {
    if (regras.length && reserva && !reserva.isConnected) aplicarRegras();
  }, { once: true });
  /* Outra aba do mesmo site mudou os ajustes */
  window.addEventListener('storage', (e) => {
    if (e.key !== CHAVE) return;
    const tinhaPrevia = pendente();
    salvas = lerRegras();
    if (tinhaPrevia) return; /* a prévia desta aba continua na tela até você aplicar ou descartar */
    regras = copiar(salvas);
    aplicarRegras();
    if (aberto) desenharPainel();
  });

  // =====================================================================
  //  VISUAL DE PIXELS 16 BITS (painel)
  //  Mesmo código e mesmo alfabeto do painel da Busca de Palavras: cores do
  //  tema do sistema, moldura em degraus feita com quatro sombras sem
  //  desfoque e letras de pixels desenhadas num canvas, sem baixar fonte.
  // =====================================================================

  const LARGURA_GRANDE = 2500; // a partir desta largura (px de CSS), o painel fica 1,5 vez maior
  const fator = () => (OPCOES.painelMaiorEmTelaGrande && window.innerWidth >= LARGURA_GRANDE ? 1.5 : 1);
  const CORES_ESCURO = { fundo: '#28282c', texto: '#ffffff', moldura: '#555555' };
  const CORES_CLARO = { fundo: '#f5f5f7', texto: '#1d1d1f', moldura: '#bbbbbb' };
  const coresDoTema = () => (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? CORES_ESCURO : CORES_CLARO);
  const FONTE_RESERVA = 'ui-monospace,Menlo,monospace';
  /* Seletor e campo de CSS: Monaco, a fonte de pixels do Macintosh original, que já vem no macOS */
  const FONTE_CAMPO = 'Monaco,' + FONTE_RESERVA;
  /* Contorno dos elementos escolhidos: azul, como o do "Inspecionar" */
  const COR_CONTORNO = '#4c9aff';

  /* Moldura em degraus: quatro sombras sem desfoque, uma de cada lado, deixam os cantos recortados */
  const moldura = (cor, l) => 'box-shadow:0 -' + l + 'px 0 0 ' + cor + ',0 ' + l + 'px 0 0 ' + cor + ',-' + l + 'px 0 0 0 ' + cor + ',' + l + 'px 0 0 0 ' + cor + ';';

  /* Página invertida por um filtro no <html>: o painel recebe o filtro inverso */
  let invertidaEm = 0;
  let invertidaValor = false;
  function paginaInvertida() {
    const agora = Date.now();
    if (agora - invertidaEm < 1000) return invertidaValor;
    invertidaEm = agora;
    try {
      invertidaValor = /invert\(/.test(getComputedStyle(document.documentElement).filter || '');
    } catch (e) {
      invertidaValor = false;
    }
    return invertidaValor;
  }

  /* --- alfabeto de pixels */

  /*
   * Grade de 12 linhas: 3 para os acentos das maiúsculas, 7 para as maiúsculas
   * e 2 para as pernas. Cada glifo é uma lista de linhas separadas por "|":
   * "#" acende o pixel, "." deixa apagado. Os desenhos ficam guardados nesta
   * função e só são montados no primeiro uso: páginas sem aviso nem painel
   * não os montam.
   */
  function desenhosDoAlfabeto() {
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

    /* Ícones, na altura das maiúsculas (7 linhas) */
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
      ' ': '.|.|.|.|.|.|.' /* espaço fino: dá mais respiro em volta do " · " */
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
  const TOPO_LETRAS = 3;   /* linha do quadro onde fica o topo das maiúsculas */
  let glifos = null;       /* alfabeto pronto, montado no primeiro uso */

  function montarGlifos() {
    const { FONTE, ACENTOS, COMPOSTOS } = desenhosDoAlfabeto();
    glifos = new Map();
    for (const ch of Object.keys(FONTE)) glifos.set(ch, { linhas: FONTE[ch].split('|'), acento: null, maiuscula: false });
    for (const ch of Object.keys(COMPOSTOS)) {
      const [base, nome] = COMPOSTOS[ch];
      glifos.set(ch, { linhas: glifos.get(base).linhas, acento: ACENTOS[nome].split('|'), maiuscula: base !== base.toLowerCase() });
    }
  }

  /* Acende uma linha da grade, juntando os pixels vizinhos num retângulo só */
  function acenderLinha(ctx, linha, x, y, escala) {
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

  /* Quantas colunas o texto ocupa; null se algum caractere não estiver no alfabeto */
  function medir(texto) {
    if (!glifos) montarGlifos();
    let colunas = 0;
    for (const ch of texto) {
      const g = glifos.get(ch);
      if (!g) {
        log('caractere fora do alfabeto de pixels:', ch);
        return null;
      }
      colunas += g.linhas[0].length + 1; /* 1 coluna de espaço entre as letras */
    }
    return Math.max(0, colunas - 1);
  }

  /*
   * Desenha o texto no canvas, com pixels de "tamanho" px (1, 2 ou 3), usando os
   * pixels reais da tela (devicePixelRatio) para ficar nítido. Devolve a largura
   * em px, ou 0 se não der (caractere fora do alfabeto ou sem canvas).
   */
  function desenharTexto(canvas, texto, cor, tamanho) {
    const colunas = medir(texto);
    if (!colunas || !tamanho) return 0;
    const dpr = Math.max(1, Math.round(window.devicePixelRatio || 1));
    const escala = tamanho * dpr;
    canvas.width = colunas * escala;
    canvas.height = LINHAS_PIXEL * escala;
    let ctx = null;
    try { ctx = canvas.getContext('2d'); } catch (e) { /* sem canvas */ }
    if (!ctx) return 0;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = cor;
    let x = 0;
    for (const ch of texto) {
      const g = glifos.get(ch);
      g.linhas.forEach((linha, r) => acenderLinha(ctx, linha, x, TOPO_LETRAS + r, escala));
      if (g.acento) {
        const dx = Math.floor((g.linhas[0].length - g.acento[0].length) / 2);
        const topo = TOPO_LETRAS + (g.maiuscula ? -3 : -1);
        g.acento.forEach((linha, r) => acenderLinha(ctx, linha, x + dx, topo + r, escala));
      }
      x += g.linhas[0].length + 1;
    }
    canvas.setAttribute('aria-hidden', 'true');
    /* Não recebe cliques nem filtros da página (como o do Modo Escuro) */
    canvas.style.cssText = 'all:initial;display:block;flex:none;pointer-events:none;filter:none !important;' +
      'width:' + colunas * tamanho + 'px;height:' + LINHAS_PIXEL * tamanho + 'px;';
    return colunas * tamanho;
  }

  // =====================================================================
  //  SELETORES
  //  Três alcances, do mais estreito ao mais largo:
  //  0 = só este elemento (o caminho até ele, como o "Copiar seletor"),
  //  1 = elementos parecidos (mesmo tipo e mesmas classes),
  //  2 = todos do mesmo tipo (todas as imagens, por exemplo).
  //  Classes e ids que parecem gerados automaticamente (com números e letras
  //  misturados, ou de estado, como "active") ficam de fora, porque mudam.
  // =====================================================================

  const ALCANCES = ['Só Este Elemento', 'Elementos Parecidos', 'Todos do Tipo'];
  const esc = (t) => (window.CSS && CSS.escape ? CSS.escape(t) : t.replace(/[^\w-]/g, '\\$&'));
  const tipo = (el) => el.localName;

  function nomeEstavel(n) {
    if (!n || n.length > 40 || !/^[A-Za-z_-]/.test(n)) return false;
    if (/^(css|sc|jsx|emotion|styled|svelte|chakra|mui|tw)-/i.test(n)) return false;      /* classes geradas por ferramentas */
    if (/(^|[-_])(is|has)[-_A-Z]|active|selected|hover|focus|open|visible|hidden|current|loaded|loading/i.test(n)) return false; /* estados, que mudam */
    if (/__[A-Za-z0-9]{4,}$/.test(n)) return false;                                         /* módulos CSS: Nome_algo__a1b2c */
    const digitos = (n.match(/\d/g) || []).length;
    if (digitos && !/^[A-Za-z]+([-_][A-Za-z]+)*[-_]?\d{1,2}$/.test(n)) return false;        /* aceita "col-2", "h1"; recusa "x7f3k" */
    return true;
  }

  const classesEstaveis = (el) => Array.from(el.classList || []).filter(nomeEstavel).slice(0, 2);
  const idEstavel = (el) => (el.id && nomeEstavel(el.id) ? el.id : '');

  function atributoDeTeste(el) {
    for (const nome of ['data-testid', 'data-test-id', 'data-qa', 'data-test']) {
      const v = el.getAttribute(nome);
      if (v && v.length <= 60 && !/\d{3,}/.test(v)) return '[' + nome + '="' + v.replace(/["\\]/g, '\\$&') + '"]';
    }
    return '';
  }

  /* Tipo + atributo de teste ou até 2 classes estáveis: "img.foto" */
  function assinatura(el) {
    const teste = atributoDeTeste(el);
    if (teste) return tipo(el) + teste;
    return tipo(el) + classesEstaveis(el).map((c) => '.' + esc(c)).join('');
  }

  const unico = (s, el) => {
    try {
      const todos = document.querySelectorAll(s);
      return todos.length === 1 && todos[0] === el;
    } catch (e) {
      return false;
    }
  };

  /* Só este elemento: sobe pelos pais até o seletor apontar só para ele */
  function seletorDoElemento(el) {
    const id = idEstavel(el);
    if (id && unico('#' + esc(id), el)) return '#' + esc(id);
    const partes = [];
    let atual = el;
    for (let nivel = 0; atual && atual.nodeType === 1 && nivel < 20; nivel++) {
      if (atual === document.documentElement) { partes.unshift('html'); break; }
      if (atual === document.body) { partes.unshift('body'); break; }
      const idAtual = idEstavel(atual);
      if (idAtual && unico('#' + esc(idAtual), atual)) { partes.unshift('#' + esc(idAtual)); break; }
      let parte = assinatura(atual);
      const pai = atual.parentElement;
      if (pai) {
        const irmaos = Array.from(pai.children).filter((x) => x.matches(parte));
        if (irmaos.length > 1) {
          const mesmos = Array.from(pai.children).filter((x) => x.localName === atual.localName);
          parte += ':nth-of-type(' + (mesmos.indexOf(atual) + 1) + ')';
        }
      }
      partes.unshift(parte);
      if (unico(partes.join(' > '), el)) break;
      atual = pai;
    }
    return partes.join(' > ');
  }

  /* Parecidos: mesmo tipo e classes; sem classe nenhuma, com a caixa de fora que tiver nome */
  function seletorParecidos(el) {
    const base = assinatura(el);
    if (base !== tipo(el)) return base;
    for (let pai = el.parentElement, nivel = 0; pai && pai !== document.body && pai !== document.documentElement && nivel < 6; pai = pai.parentElement, nivel++) {
      const idPai = idEstavel(pai);
      if (idPai) return '#' + esc(idPai) + ' ' + base;
      const sigPai = assinatura(pai);
      if (sigPai !== tipo(pai)) return sigPai + (nivel === 0 ? ' > ' : ' ') + base;
    }
    return base;
  }

  function seletoresDe(el) {
    const s = [seletorDoElemento(el), seletorParecidos(el), tipo(el)];
    return s.map((x) => (seletorValido(x) ? x : tipo(el)));
  }

  function contar(s) {
    try {
      return document.querySelectorAll(s).length;
    } catch (e) {
      return 0;
    }
  }

  // =====================================================================
  //  SELETOR NA TELA
  //  Enquanto está aberto, o mouse contorna (tracejado) o elemento debaixo
  //  dele, e o clique escolhe esse elemento sem chegar ao site. Os elementos
  //  do alcance escolhido ficam contornados em azul. Tudo fica numa camada
  //  própria, dentro de um shadow DOM fechado, que o CSS do site (e os
  //  próprios ajustes) não alcançam.
  // =====================================================================

  let aberto = false;
  let host = null;        /* <ajustes-de-pagina>, na raiz da página */
  let raiz = null;        /* shadow DOM fechado */
  let camada = null;      /* contornos */
  let caixaMouse = null;  /* contorno tracejado do elemento debaixo do mouse */
  let etiqueta = null;    /* nome e tamanho do elemento debaixo do mouse */
  let textoEtiqueta = '';
  let contornos = false;  /* contornos de todas as partes da página */
  let folhaContornos = null;
  let estiloContornos = null;
  let caixas = [];        /* contornos dos elementos do alcance */
  let painel = null;
  let alvo = null;        /* elemento escolhido */
  let debaixo = null;     /* elemento debaixo do mouse */
  let descida = [];       /* elementos de dentro, para o ↓ voltar */
  let pilha = [];         /* camadas empilhadas no ponto do último clique, da de cima para a de baixo */
  let alcance = 1;
  let seletores = [];
  let painelNaEsquerda = false;
  let quadroPedido = 0;
  let confirmarAte = 0;
  let campoCSS = null;

  const OCULTO = 'all:initial;position:absolute;left:0;top:0;width:1px;height:1px;margin:0;padding:0;opacity:0;overflow:hidden;clip-path:inset(50%);';

  function criarHost() {
    host = document.createElement(MARCA);
    host.id = MARCA + '-painel';
    host.style.cssText = 'all:initial;position:fixed;left:0;top:0;width:0;height:0;z-index:2147483647;display:block;pointer-events:none;';
    raiz = host.attachShadow({ mode: 'closed' });
    camada = document.createElement('div');
    camada.style.cssText = 'all:initial;position:fixed;left:0;top:0;width:0;height:0;display:block;pointer-events:none;';
    caixaMouse = document.createElement('div');
    etiqueta = document.createElement('div');
    etiqueta.setAttribute('aria-hidden', 'true');
    camada.append(caixaMouse, etiqueta);
    raiz.appendChild(camada);
  }

  /* Elemento da página (fora de shadow DOM) debaixo do evento, sem contar o próprio script */
  function elementoDoEvento(e) {
    const caminho = e.composedPath ? e.composedPath() : [e.target];
    if (host && caminho.includes(host)) return null;
    for (const no of caminho) {
      if (no && no.nodeType === 1 && no.getRootNode && no.getRootNode() === document) {
        return no === document.documentElement ? document.body : no;
      }
    }
    return null;
  }

  const doScript = (e) => !!(host && e.composedPath && e.composedPath().includes(host));

  function posicionar(caixa, el, tracejado) {
    const r = el && el.isConnected ? el.getBoundingClientRect() : null;
    if (!r || (!r.width && !r.height)) {
      caixa.style.cssText = 'all:initial;display:none;';
      return;
    }
    caixa.style.cssText = 'all:initial;position:fixed;display:block;box-sizing:border-box;pointer-events:none;' +
      'left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;' +
      (tracejado ? 'border:2px dashed ' + COR_CONTORNO + ';' : 'border:2px solid ' + COR_CONTORNO + ';background:rgba(76,154,255,0.16);');
  }

  /*
   * Etiqueta, como a do "Inspecionar": nome (tipo e classes) e tamanho do
   * elemento, numa caixinha grafite com moldura de pixels, logo acima dele
   * (ou dentro, no alto da janela). O texto só é trocado quando muda.
   */
  function posicionarEtiqueta(el) {
    const r = OPCOES.etiquetaDoElemento && el && el.isConnected ? el.getBoundingClientRect() : null;
    if (!r || (!r.width && !r.height)) {
      etiqueta.style.cssText = 'all:initial;display:none;';
      return;
    }
    const texto = assinatura(el) + '  ' + Math.round(r.width) + '×' + Math.round(r.height);
    if (texto !== textoEtiqueta) {
      etiqueta.textContent = texto;
      textoEtiqueta = texto;
    }
    const topo = r.top >= 26 ? r.top - 24 : Math.max(2, r.top + 2);
    const esquerda = Math.min(Math.max(2, r.left), Math.max(2, window.innerWidth - 320));
    etiqueta.style.cssText = 'all:initial;position:fixed;display:block;pointer-events:none;box-sizing:border-box;height:20px;max-width:316px;' +
      'overflow:hidden;white-space:nowrap;text-overflow:ellipsis;left:' + (esquerda + 2) + 'px;top:' + topo + 'px;padding:0 6px;' +
      'background:#28282c;color:#ffffff;font:11px/20px ' + FONTE_CAMPO + ';' + moldura('#9a9a9a', 2);
  }

  /*
   * Contornos de todas as partes, sempre ligados com o editor aberto: tracejado
   * branco por cima de uma linha preta (aparece em fundo claro e escuro, no
   * jeito de pixels). Enquanto o editor está aberto, as sombras do site somem.
   */
  const CSS_CONTORNOS = 'body *:not(script):not(style):not(br){outline:1px dashed rgba(255,255,255,0.9) !important;outline-offset:-1px !important;' +
    'box-shadow:inset 0 0 0 1px rgba(0,0,0,0.6) !important;}';

  function mostrarContornos(sim) {
    contornos = sim;
    if (temFolhaConstruida()) {
      try {
        if (!folhaContornos) {
          folhaContornos = new CSSStyleSheet();
          folhaContornos.replaceSync(CSS_CONTORNOS);
        }
        const atuais = Array.from(document.adoptedStyleSheets || []).filter((f) => f !== folhaContornos);
        document.adoptedStyleSheets = sim ? atuais.concat(folhaContornos) : atuais;
        return;
      } catch (e) {
        log('Contornos pela folha construída falharam:', e);
      }
    }
    if (sim) {
      if (!estiloContornos) {
        estiloContornos = document.createElement('style');
        estiloContornos.id = MARCA + '-contornos';
        estiloContornos.textContent = CSS_CONTORNOS;
      }
      (document.head || document.documentElement).appendChild(estiloContornos);
    } else if (estiloContornos) {
      estiloContornos.remove();
    }
  }

  function elementosDoAlcance() {
    if (!alvo || !seletores[alcance]) return [];
    if (alcance === 0) return [alvo];
    try {
      return Array.from(document.querySelectorAll(seletores[alcance])).slice(0, MAX_CAIXAS);
    } catch (e) {
      return [alvo];
    }
  }

  /* Redesenha os contornos, no máximo uma vez por quadro */
  function pedirQuadro() {
    if (quadroPedido || !aberto) return;
    quadroPedido = requestAnimationFrame(() => {
      quadroPedido = 0;
      desenharContornos();
    });
  }

  function desenharContornos() {
    if (!aberto) return;
    if (alvo && !alvo.isConnected) { /* o site trocou o conteúdo: escolha de novo */
      alvo = null;
      descida = [];
      desenharPainel();
    }
    posicionar(caixaMouse, debaixo && debaixo !== alvo ? debaixo : null, true);
    posicionarEtiqueta(debaixo || alvo);
    const lista = elementosDoAlcance();
    while (caixas.length < lista.length) {
      const c = document.createElement('div');
      camada.appendChild(c);
      caixas.push(c);
    }
    caixas.forEach((c, i) => {
      if (i < lista.length) posicionar(c, lista[i], false);
      else c.style.cssText = 'all:initial;display:none;';
    });
  }

  function ladoDoPainel() {
    if (!painel) return;
    painel.style.left = painelNaEsquerda ? DISTANCIA_DO_CANTO + 'px' : 'auto';
    painel.style.right = painelNaEsquerda ? 'auto' : DISTANCIA_DO_CANTO + 'px';
  }

  /*
   * Camadas: todos os elementos empilhados no ponto do clique, da de cima para a
   * de baixo. Por um instante, todos passam a receber o mouse (pointer-events),
   * para entrarem na lista também os véus e filtros que o site fez "invisíveis"
   * ao mouse. Custa dois recálculos de estilo, só no clique.
   */
  let folhaPilha = null;
  function montarPilha(x, y) {
    let lista = [];
    let estilo = null;
    try {
      if (temFolhaConstruida()) {
        if (!folhaPilha) {
          folhaPilha = new CSSStyleSheet();
          folhaPilha.replaceSync('*{pointer-events:auto !important}');
        }
        document.adoptedStyleSheets = Array.from(document.adoptedStyleSheets || []).concat(folhaPilha);
      } else {
        estilo = document.createElement('style');
        estilo.id = MARCA + '-camadas';
        estilo.textContent = '*{pointer-events:auto !important}';
        (document.head || document.documentElement).appendChild(estilo);
      }
      lista = document.elementsFromPoint(x, y);
    } catch (e) {
      log('Camadas indisponíveis:', e);
    } finally {
      if (folhaPilha) document.adoptedStyleSheets = Array.from(document.adoptedStyleSheets || []).filter((f) => f !== folhaPilha);
      if (estilo) estilo.remove();
    }
    return lista.filter((el) => el !== host && el !== document.documentElement && el !== document.body);
  }

  function trocarCamada(sentido) {
    const i = pilha.indexOf(alvo);
    if (i < 0) return;
    const j = i + sentido;
    if (j < 0 || j >= pilha.length) return;
    const guardada = pilha;
    escolher(pilha[j]);
    pilha = guardada;
    desenharPainel();
  }

  function escolher(el) {
    if (!el || el === host) return;
    if (el !== alvo) descida = [];
    alvo = el;
    seletores = seletoresDe(el);
    confirmarAte = 0;
    log('Escolhido:', seletores);
    desenharPainel();
    pedirQuadro();
  }

  function subir() {
    if (!alvo) return;
    const pai = alvo.parentElement;
    if (!pai || pai === document.documentElement) return;
    descida.push(alvo);
    const guardada = descida;
    escolher(pai);
    descida = guardada;
  }

  function descer() {
    if (!alvo) return;
    const filho = descida.pop() || alvo.firstElementChild;
    if (!filho) return;
    const guardada = descida;
    escolher(filho);
    descida = guardada;
  }

  /* Botão Outro Lado: leva o painel para o outro canto, para escolher o que está debaixo dele */
  function trocarDeLado() {
    painelNaEsquerda = !painelNaEsquerda;
    ladoDoPainel();
  }

  // ----- Ações do painel

  const tamanhoAtual = () => {
    const r = seletores[alcance] && regraDe(seletores[alcance]);
    return (r && r.z) || 1;
  };

  /*
   * Moldura: a caixa de fora que tem o mesmo tamanho do elemento (a imagem só
   * preenche o espaço que ela dá). Sobe enquanto os pais tiverem quase o mesmo
   * tamanho e fica com o mais de fora deles. Sem moldura, é o próprio elemento.
   */
  function acharMoldura(el) {
    const r = el.getBoundingClientRect();
    let melhor = el;
    for (let pai = el.parentElement, nivel = 0; pai && pai !== document.body && pai !== document.documentElement && nivel < 8; pai = pai.parentElement, nivel++) {
      const rp = pai.getBoundingClientRect();
      const parecidaLargura = Math.abs(rp.width - r.width) <= Math.max(8, r.width * 0.08);
      const parecidaAltura = Math.abs(rp.height - r.height) <= Math.max(8, r.height * 0.08);
      if (!parecidaLargura || !parecidaAltura) break;
      melhor = pai;
    }
    return melhor;
  }

  /* Cartão: a caixa de fora da moldura com a mesma largura (e o título embaixo, por
     exemplo). Ela precisa crescer junto, senão a moldura maior invade as vizinhas. */
  function acharCartao(moldura) {
    const r = moldura.getBoundingClientRect();
    let melhor = null;
    for (let pai = moldura.parentElement, nivel = 0; pai && pai !== document.body && pai !== document.documentElement && nivel < 4; pai = pai.parentElement, nivel++) {
      const rp = pai.getBoundingClientRect();
      if (Math.abs(rp.width - r.width) > Math.max(8, r.width * 0.08)) break;
      melhor = pai;
    }
    return melhor;
  }

  const ehMidia = (el) => /^(img|video|picture|canvas|svg)$/.test(tipo(el));

  /* Seletor da moldura no mesmo alcance escolhido (só esta, as parecidas ou todas do tipo) */
  const seletorNoAlcance = (el) => seletoresDe(el)[alcance];

  /*
   * Maior e Menor. Primeiro tenta o zoom no próprio elemento. Se ele não crescer
   * (a moldura manda no tamanho), passa para o tamanho forçado: escolhe a
   * moldura, mede o tamanho dela a 100% e dá a ela largura e altura fixas.
   */
  function mudarTamanho(sentido) {
    if (!alvo) return;
    const s = seletores[alcance];
    const zAntes = tamanhoAtual();
    const novo = Math.min(TAMANHO_MAXIMO, Math.max(TAMANHO_MINIMO, Math.round((zAntes + sentido * PASSO_TAMANHO) * 100) / 100));
    if (novo === zAntes) return;
    const regra = regraDe(s);
    if (regra && regra.f) { /* já forçado: só muda o tamanho */
      mudarRegra(s, { z: novo });
    } else {
      const antes = alvo.getBoundingClientRect();
      mudarRegra(s, { z: novo });
      const depois = alvo.getBoundingClientRect();
      const esperado = antes.width * novo / zAntes;
      const cresceu = Math.abs(depois.width - antes.width) >= Math.abs(esperado - antes.width) * 0.5;
      if (!cresceu && OPCOES.forcarTamanho && antes.width > 0 && antes.height > 0) forcar(s, zAntes, novo);
    }
    desenharPainel();
    pedirQuadro();
  }

  function forcar(s, zAntes, novo) {
    mudarRegra(s, { z: zAntes }); /* desfaz o zoom que não funcionou */
    const midia = alvo;
    const moldura = acharMoldura(midia);
    const sm = seletorNoAlcance(moldura);
    const existente = regraDe(sm);
    if (existente && existente.f) { /* a moldura já estava forçada */
      escolherMantendo(moldura);
      mudarRegra(sm, { z: novo });
      return;
    }
    const r = moldura.getBoundingClientRect();
    const zM = (existente && existente.z) || 1;
    const est = getComputedStyle(moldura);
    const espacoInterno = (parseFloat(est.paddingTop) || 0) + (parseFloat(est.paddingBottom) || 0);
    const f = { w: Math.round(r.width / zM * 10) / 10, h: Math.round(r.height / zM * 10) / 10 };
    if (espacoInterno > r.height * 0.3) f.p = true; /* caixa que usa o espaço interno para ter a proporção (16:9) */
    if (moldura !== midia && ehMidia(midia)) {
      f.m = assinatura(midia);
      if (getComputedStyle(midia).objectFit === 'fill') f.o = true;
    }
    const cartao = acharCartao(moldura);
    if (cartao) {
      f.k = seletorNoAlcance(cartao);
      f.kw = Math.round(cartao.getBoundingClientRect().width / zM * 10) / 10;
    }
    escolherMantendo(moldura);
    mudarRegra(sm, { z: Math.max(novo, zM + PASSO_TAMANHO), f });
    log('Tamanho forçado na moldura:', sm, f);
  }

  /* Escolhe outro elemento sem perder o alcance */
  function escolherMantendo(el) {
    if (el === alvo) return;
    descida = [];
    alvo = el;
    seletores = seletoresDe(el);
  }

  function alternarEsconder() {
    if (!alvo) return;
    const r = regraDe(seletores[alcance]);
    mudarRegra(seletores[alcance], { h: !(r && r.h) });
    desenharPainel();
    pedirQuadro();
  }

  /* Sem Filtros: tira filtro, desfoque do fundo, transparência e mistura de cores do
     elemento, e os fundos e filtros das camadas ::before e ::after dele */
  function alternarFiltros() {
    if (!alvo) return;
    const r = regraDe(seletores[alcance]);
    mudarRegra(seletores[alcance], { sf: !(r && r.sf) });
    desenharPainel();
    pedirQuadro();
  }

  /* Moldura de destaque (dm) e marca-texto (dt): ligam e desligam */
  function alternarMarca(chave) {
    if (!alvo) return;
    const r = regraDe(seletores[alcance]);
    mudarRegra(seletores[alcance], { [chave]: !(r && r[chave]) });
    desenharPainel();
    pedirQuadro();
  }

  function restaurar() {
    if (!alvo) return;
    regras = regras.filter((r) => r.s !== seletores[alcance]);
    aplicarRegras();
    gravarRegras();
    desenharPainel();
    pedirQuadro();
  }

  /* Apagar Tudo: o primeiro clique pede confirmação; o segundo, em até 4 s, apaga */
  function apagarTudo() {
    if (Date.now() > confirmarAte) {
      confirmarAte = Date.now() + TEMPO_CONFIRMAR;
      desenharPainel();
      setTimeout(() => { if (aberto && confirmarAte && Date.now() > confirmarAte) desenharPainel(); }, TEMPO_CONFIRMAR + 50);
      return;
    }
    confirmarAte = 0;
    regras = [];
    aplicarRegras();
    gravarRegras();
    desenharPainel();
    pedirQuadro();
  }

  /* Descartar: volta ao que está guardado */
  function descartarPrevia() {
    regras = copiar(salvas);
    aplicarRegras();
    confirmarAte = 0;
    desenharPainel();
    pedirQuadro();
  }

  function aplicarEMostrar() {
    aplicarPrevia();
    desenharPainel();
  }

  // =====================================================================
  //  PAINEL
  //  No canto superior direito, a 40 px das bordas (o botão Outro Lado o
  //  leva para a esquerda e de volta). Mostra o seletor do alcance escolhido,
  //  quantos elementos ele pega e os ajustes. É redesenhado só quando algo
  //  muda (escolha, alcance, ajuste), nunca ao mexer o mouse.
  // =====================================================================

  function desenharPainel() {
    if (!aberto || !raiz) return;
    const f = fator();
    const px = f > 1 ? 3 : 2; /* tamanho do pixel das letras */
    const cores = coresDoTema();
    const ativo = raiz.activeElement;
    const campoComFoco = ativo && ativo.dataset ? ativo.dataset.campo : null; /* 'c' (CSS) ou 'n' (nota) */
    const textoDoCampo = campoComFoco ? ativo.value : null;
    const cursorDoCampo = campoComFoco ? [ativo.selectionStart, ativo.selectionEnd] : null;
    let campoParaFocar = null;

    const texto = (regrasCSS) => 'all:initial;display:block;box-sizing:border-box;color:' + cores.texto + ';font:' + 12 * f + 'px/1.45 ' + FONTE_RESERVA + ';' + (regrasCSS || '');
    const linha = () => {
      const l = document.createElement('div');
      l.style.cssText = 'all:initial;display:block;height:' + 2 * f + 'px;margin:' + 10 * f + 'px 0;background:' + cores.moldura + ';';
      return l;
    };
    const rotuloPixel = (rotulo, regrasCSS) => {
      const c = document.createElement('canvas');
      if (!desenharTexto(c, rotulo, cores.texto, px)) {
        const t = document.createElement('div');
        t.style.cssText = texto('font-weight:600;' + (regrasCSS || ''));
        t.textContent = rotulo;
        return t;
      }
      c.style.cssText += regrasCSS || '';
      return c;
    };
    const fila = (...itens) => {
      const d = document.createElement('div');
      d.style.cssText = 'all:initial;display:flex;align-items:center;flex-wrap:wrap;gap:' + 6 * f + 'px;margin:' + 6 * f + 'px 0 0;';
      d.append(...itens);
      return d;
    };
    const espaco = () => {
      const d = document.createElement('div');
      d.style.cssText = 'all:initial;display:block;flex:1;';
      return d;
    };

    /* Botão: 24px de altura e moldura em degraus de 2px na cor do texto. Realçado (mouse ou
       foco do teclado), inverte as cores; desligado, rótulo e moldura na cor da moldura. */
    /* ligado: botão de liga e desliga que está ligado (cores invertidas, como apertado) */
    const criarBotao = (rotulo, acao, desligado, desenhoDoRotulo, quadrado, ligado) => {
      const visivel = desenhoDoRotulo || rotulo;
      const botao = document.createElement('button');
      botao.type = 'button';
      botao.disabled = !!desligado;
      botao.setAttribute('aria-label', rotulo);
      if (ligado !== undefined) botao.setAttribute('aria-pressed', String(!!ligado));
      const desenho = document.createElement('canvas');
      botao.append(desenho);
      const estado = { mouse: false, foco: false };
      const pintar = () => {
        const realce = !botao.disabled && (estado.mouse || estado.foco || !!ligado);
        const cor = botao.disabled ? cores.moldura : cores.texto;
        const frente = realce ? cores.fundo : cor;
        botao.style.cssText = 'all:initial;box-sizing:border-box;display:flex;align-items:center;flex:none;height:' + 24 * f + 'px;' +
          'margin:' + 2 * f + 'px;padding:0 ' + (quadrado ? (24 * f - (medir(visivel) || 5) * px) / 2 : 8 * f) + 'px;cursor:' + (botao.disabled ? 'default' : 'pointer') + ';' +
          'background:' + (realce ? cor : 'transparent') + ';color:' + frente + ';' +
          'font:600 ' + 14 * f + 'px/' + 24 * f + 'px ' + FONTE_RESERVA + ';' + moldura(cor, 2 * f);
        if (desenho.parentNode === botao && !desenharTexto(desenho, visivel, frente, px)) {
          desenho.remove(); /* reserva: o rótulo na fonte do sistema */
          botao.textContent = visivel;
        }
      };
      botao.addEventListener('mouseenter', () => { estado.mouse = true; pintar(); });
      botao.addEventListener('mouseleave', () => { estado.mouse = false; pintar(); });
      botao.addEventListener('focus', () => { estado.foco = botao.matches(':focus-visible'); pintar(); });
      botao.addEventListener('blur', () => { estado.foco = false; pintar(); });
      botao.addEventListener('click', acao);
      pintar();
      return botao;
    };

    const novo = document.createElement('div');
    novo.setAttribute('role', 'dialog');
    novo.setAttribute('aria-label', 'Ajustes de Página');
    novo.style.cssText = 'all:initial;position:fixed;top:' + DISTANCIA_DO_CANTO + 'px;margin:' + 4 * f + 'px;' +
      'display:block;box-sizing:border-box;width:' + 340 * f + 'px;max-width:calc(90vw - ' + 8 * f + 'px);' +
      'max-height:calc(100vh - ' + (2 * DISTANCIA_DO_CANTO + 8 * f) + 'px);overflow:auto;padding:' + 14 * f + 'px;border-radius:0;pointer-events:auto;' +
      'background:' + cores.fundo + ';color:' + cores.texto + ';' + moldura(cores.moldura, 4 * f) +
      (paginaInvertida() ? 'filter:hue-rotate(180deg) invert(1);' : '');

    // ----- Cabeçalho: título à esquerda e o X à direita
    const cabecalho = document.createElement('div');
    cabecalho.style.cssText = 'all:initial;display:flex;align-items:center;justify-content:space-between;gap:' + 8 * f + 'px;';
    cabecalho.append(rotuloPixel('Ajustes de Página'), criarBotao('Fechar', fechar, false, 'X', true));
    novo.append(cabecalho, linha());

    if (!alvo) {
      // ----- Ainda sem elemento escolhido
      novo.append(rotuloPixel('Clique num Elemento'));
      const dica = document.createElement('div');
      dica.style.cssText = texto('margin:' + 8 * f + 'px 0 0;opacity:0.8;');
      dica.textContent = 'Depois: ← e → passam pelas camadas empilhadas no ponto do clique (véus e filtros por cima de imagens), ↑ escolhe o elemento de fora, ↓ volta, + e − mudam o tamanho, Esc fecha.';
      novo.append(dica);
    } else {
      const s = seletores[alcance];
      const r = regraDe(s) || {};
      const n = contar(s);

      // ----- Seletor e contagem
      const caixaSeletor = document.createElement('div');
      caixaSeletor.style.cssText = texto('font:' + 12 * f + 'px/1.45 ' + FONTE_CAMPO + ';word-break:break-all;max-height:' + 54 * f + 'px;overflow:auto;user-select:text;-webkit-user-select:text;');
      caixaSeletor.textContent = s;
      novo.append(caixaSeletor, fila(rotuloPixel(n === 1 ? '1 Elemento' : n + ' Elementos')));

      // ----- Camadas no ponto do clique
      const ic = pilha.indexOf(alvo);
      if (pilha.length > 1 && ic >= 0) {
        novo.append(fila(rotuloPixel('Camada ' + (ic + 1) + ' de ' + pilha.length)), fila(
          criarBotao('Acima', () => trocarCamada(-1), ic === 0),
          criarBotao('Abaixo', () => trocarCamada(1), ic === pilha.length - 1)));
      }

      // ----- Efeitos que o elemento tem (como no "Inspecionar")
      const efeitos = [];
      try {
        const est = getComputedStyle(alvo);
        if (est.filter && est.filter !== 'none') efeitos.push('filter: ' + est.filter);
        const fundoDesfocado = est.backdropFilter || est.webkitBackdropFilter;
        if (fundoDesfocado && fundoDesfocado !== 'none') efeitos.push('backdrop-filter: ' + fundoDesfocado);
        if (est.opacity && est.opacity !== '1') efeitos.push('opacity: ' + est.opacity);
        if (est.mixBlendMode && est.mixBlendMode !== 'normal') efeitos.push('mix-blend-mode: ' + est.mixBlendMode);
        if (est.backgroundImage && est.backgroundImage !== 'none') efeitos.push('background-image: ' + est.backgroundImage.slice(0, 60) + (est.backgroundImage.length > 60 ? '…' : ''));
        for (const p of ['::before', '::after']) {
          const ep = getComputedStyle(alvo, p);
          if (ep.content && ep.content !== 'none' && ep.content !== 'normal' && ((ep.backgroundImage && ep.backgroundImage !== 'none') || (ep.filter && ep.filter !== 'none') || (ep.backdropFilter && ep.backdropFilter !== 'none'))) efeitos.push(p + ' com efeito');
        }
      } catch (e) { /* sem estilo */ }
      if (efeitos.length) {
        const caixaEfeitos = document.createElement('div');
        caixaEfeitos.style.cssText = texto('font:' + 11 * f + 'px/1.4 ' + FONTE_CAMPO + ';word-break:break-all;opacity:0.8;margin:' + 4 * f + 'px 0 0;');
        caixaEfeitos.textContent = efeitos.join(' · ');
        novo.append(caixaEfeitos);
      }

      // ----- Alcance: menu com o cursor ▶ no escolhido
      novo.append(linha());
      const grupo = document.createElement('div');
      grupo.setAttribute('role', 'radiogroup');
      grupo.setAttribute('aria-label', 'Alcance');
      grupo.style.cssText = 'all:initial;display:block;';
      ALCANCES.forEach((nome, i) => {
        const rotulo = i === 2 ? 'Todos do Tipo (' + tipo(alvo) + ')' : nome;
        const item = document.createElement('button');
        item.type = 'button';
        item.setAttribute('role', 'radio');
        item.setAttribute('aria-checked', String(i === alcance));
        item.setAttribute('aria-label', rotulo);
        const cursor = document.createElement('canvas');
        const nomeItem = document.createElement('canvas');
        item.append(cursor, nomeItem);
        const estado = { mouse: false, foco: false };
        const pintar = () => {
          const realce = estado.mouse || estado.foco;
          const frente = realce ? cores.fundo : cores.texto;
          item.style.cssText = 'all:initial;position:relative;display:flex;align-items:center;gap:' + 4 * px + 'px;box-sizing:border-box;width:100%;' +
            'height:' + 28 * f + 'px;padding:0 ' + 6 * f + 'px;cursor:pointer;background:' + (realce ? cores.texto : 'transparent') + ';' +
            'color:' + frente + ';font:600 ' + 12 * f + 'px/' + 28 * f + 'px ' + FONTE_RESERVA + ';';
          if (cursor.parentNode && !desenharTexto(cursor, '▶', frente, px)) cursor.style.cssText = 'all:initial;display:block;width:' + 4 * px + 'px;';
          cursor.style.visibility = i === alcance ? 'visible' : 'hidden';
          if (nomeItem.parentNode && !desenharTexto(nomeItem, rotulo, frente, px)) {
            nomeItem.remove(); /* reserva: o rótulo em texto, na fonte do sistema */
            item.append(document.createTextNode(rotulo));
          }
        };
        item.addEventListener('mouseenter', () => { estado.mouse = true; pintar(); });
        item.addEventListener('mouseleave', () => { estado.mouse = false; pintar(); });
        item.addEventListener('focus', () => { estado.foco = item.matches(':focus-visible'); pintar(); });
        item.addEventListener('blur', () => { estado.foco = false; pintar(); });
        item.addEventListener('click', () => {
          alcance = i;
          confirmarAte = 0;
          desenharPainel();
          pedirQuadro();
        });
        pintar();
        grupo.appendChild(item);
      });
      novo.append(grupo, linha());

      // ----- Ajustes do alcance escolhido
      const z = r.z || 1;
      novo.append(fila(rotuloPixel('Tamanho: ' + Math.round(z * 100) + '%' + (r.f ? ' · Forçado' : '')), espaco(),
        criarBotao('Menor', () => mudarTamanho(-1), z <= TAMANHO_MINIMO),
        criarBotao('Maior', () => mudarTamanho(1), z >= TAMANHO_MAXIMO)));
      novo.append(fila(criarBotao(r.h ? 'Mostrar' : 'Esconder', alternarEsconder),
        criarBotao(r.sf ? 'Com Filtros' : 'Sem Filtros', alternarFiltros)));

      // ----- Marcações: moldura de destaque, marca-texto e nota
      novo.append(fila(criarBotao('Moldura', () => alternarMarca('dm'), false, null, false, !!r.dm),
        criarBotao('Marca-texto', () => alternarMarca('dt'), false, null, false, !!r.dt)));
      novo.append(fila(criarBotao('Restaurar', restaurar, !regraDe(s))));

      /* Campo de texto (nota e CSS): aparece na página enquanto você digita; Enter aplica */
      const criarCampo = (chave, titulo, dica, descricao) => {
        const tit = rotuloPixel(titulo);
        tit.style.margin = 10 * f + 'px 0 0';
        const campo = document.createElement('input');
        campo.type = 'text';
        campo.spellcheck = false;
        campo.autocomplete = 'off';
        campo.placeholder = dica;
        campo.dataset.campo = chave;
        campo.setAttribute('aria-label', descricao);
        campo.value = campoComFoco === chave ? textoDoCampo : (r[chave] || '');
        const estiloCampo = (foco) => 'all:initial;display:block;box-sizing:border-box;width:calc(100% - ' + 4 * f + 'px);' +
          'margin:' + 8 * f + 'px ' + 2 * f + 'px ' + 2 * f + 'px;padding:' + 5 * f + 'px ' + 8 * f + 'px;border:0;border-radius:0;outline:none;' +
          'background:' + cores.fundo + ';color:' + cores.texto + ';caret-color:' + cores.texto + ';' +
          'font:' + 12 * f + 'px/1.5 ' + FONTE_CAMPO + ';' + moldura(foco ? cores.texto : cores.moldura, 2 * f);
        campo.style.cssText = estiloCampo(false);
        campo.addEventListener('focus', () => { campo.style.cssText = estiloCampo(true); });
        campo.addEventListener('blur', () => { campo.style.cssText = estiloCampo(false); });
        campo.addEventListener('input', () => {
          if (!alvo) return;
          mudarRegra(seletores[alcance], { [chave]: campo.value.trim() });
          desenharPainel();
          pedirQuadro();
        });
        campo.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) {
            e.preventDefault();
            mudarRegra(seletores[alcance], { [chave]: campo.value.trim() });
            if (pendente()) aplicarPrevia();
            desenharPainel();
            pedirQuadro();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            campo.blur();
          }
        });
        if (campoComFoco === chave) campoParaFocar = campo;
        novo.append(tit, campo);
        return campo;
      };
      criarCampo('n', 'Nota', 'Ver depois', 'Nota que aparece no elemento (aparece ao digitar; Enter aplica)');
      campoCSS = criarCampo('c', 'CSS', 'font-size: 20px; border-radius: 0', 'CSS para os elementos escolhidos (aparece ao digitar; Enter aplica)');
    }

    // ----- Rodapé: apagar tudo do site e levar o painel para o outro lado (fechar: o X do cabeçalho ou Esc)
    novo.append(linha());
    const confirmando = Date.now() <= confirmarAte;
    if (pendente()) {
      /* Prévia: as mudanças estão na tela, mas ainda não foram guardadas */
      novo.append(fila(rotuloPixel('Prévia: Não Aplicado')),
        fila(criarBotao('Aplicar', aplicarEMostrar), criarBotao('Descartar', descartarPrevia)), linha());
    }
    novo.append(fila(rotuloPixel('Ajustes no Site: ' + regras.length)));
    /* Lista dos ajustes guardados, cada um com um X para apagar (é o jeito de
       trazer de volta um elemento escondido que não dá mais para clicar) */
    if (regras.length) {
      const lista = document.createElement('div');
      lista.style.cssText = 'all:initial;display:block;margin:' + 4 * f + 'px 0 0;max-height:' + 140 * f + 'px;overflow:auto;';
      for (const regra of regras) {
        const partes = [];
        if (regra.z) partes.push(Math.round(regra.z * 100) + '%' + (regra.f ? ' forçado' : ''));
        if (regra.h) partes.push('escondido');
        if (regra.sf) partes.push('sem filtros');
        if (regra.dm) partes.push('moldura');
        if (regra.dt) partes.push('marca-texto');
        if (regra.n) partes.push('nota');
        if (regra.c) partes.push('CSS');
        const item = document.createElement('div');
        item.style.cssText = 'all:initial;display:flex;align-items:center;gap:' + 6 * f + 'px;';
        const nome = document.createElement('div');
        nome.style.cssText = texto('flex:1;min-width:0;font:' + 11 * f + 'px/1.4 ' + FONTE_CAMPO + ';word-break:break-all;' +
          (regra.s === seletores[alcance] && alvo ? 'text-decoration:underline;' : ''));
        nome.textContent = regra.s + ' · ' + partes.join(', ');
        item.append(nome, criarBotao('Apagar o Ajuste ' + regra.s, () => {
          regras = regras.filter((x) => x !== regra);
          aplicarRegras();
          gravarRegras();
          desenharPainel();
          pedirQuadro();
        }, false, 'X', true));
        lista.appendChild(item);
      }
      novo.append(lista);
    }
    novo.append(fila(criarBotao(confirmando ? 'Apagar Tudo? Clique de Novo' : 'Apagar Tudo', apagarTudo, !regras.length), espaco(),
        criarBotao('Outro Lado', trocarDeLado)));

    /* As teclas digitadas no painel não chegam aos atalhos do site */
    for (const t of ['keydown', 'keypress', 'keyup']) novo.addEventListener(t, (e) => e.stopPropagation());

    if (painel) painel.replaceWith(novo);
    else raiz.appendChild(novo);
    painel = novo;
    ladoDoPainel();

    if (campoParaFocar) {
      campoParaFocar.focus();
      if (cursorDoCampo) campoParaFocar.setSelectionRange(cursorDoCampo[0], cursorDoCampo[1]);
    }
  }

  // =====================================================================
  //  ABRIR E FECHAR
  //  Fechado, o script só tem o ouvinte do atalho e a folha dos ajustes:
  //  nenhum ouvinte de mouse nem de rolagem.
  // =====================================================================

  const EVENTOS_DE_CLIQUE = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'auxclick'];

  function aoClicar(e) {
    if (doScript(e)) return;
    if (e.type === 'auxclick' || e.button > 0) return; /* botão do meio e o direito seguem para o navegador */
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.type === 'click') {
      const el = elementoDoEvento(e);
      escolher(el);
      pilha = montarPilha(e.clientX, e.clientY);
      if (el && !pilha.includes(el)) pilha.unshift(el);
      desenharPainel();
    }
  }

  function aoMexer(e) {
    if (doScript(e)) {
      if (debaixo) { debaixo = null; pedirQuadro(); }
      return;
    }
    const el = elementoDoEvento(e);
    if (el !== debaixo) {
      debaixo = el;
      pedirQuadro();
    }
  }

  function aoSairDaJanela(e) {
    if (!e.relatedTarget && debaixo) {
      debaixo = null;
      pedirQuadro();
    }
  }

  function abrir() {
    if (aberto || !document.documentElement) return;
    aberto = true;
    if (!host) criarHost();
    document.documentElement.appendChild(host);
    alvo = null;
    debaixo = null;
    descida = [];
    pilha = [];
    alcance = 1;
    confirmarAte = 0;
    for (const t of EVENTOS_DE_CLIQUE) window.addEventListener(t, aoClicar, true);
    window.addEventListener('pointermove', aoMexer, { capture: true, passive: true });
    document.addEventListener('mouseout', aoSairDaJanela, true);
    window.addEventListener('scroll', pedirQuadro, { capture: true, passive: true });
    window.addEventListener('resize', pedirQuadro, { passive: true });
    mostrarContornos(true); /* contornos de todas as partes, sempre no editor */
    desenharPainel();
    log('Seletor aberto.');
  }

  function fechar() {
    if (!aberto) return;
    aberto = false;
    if (contornos) mostrarContornos(false);
    if (pendente()) { /* fechar sem aplicar desfaz a prévia */
      regras = copiar(salvas);
      aplicarRegras();
    }
    for (const t of EVENTOS_DE_CLIQUE) window.removeEventListener(t, aoClicar, true);
    window.removeEventListener('pointermove', aoMexer, { capture: true });
    document.removeEventListener('mouseout', aoSairDaJanela, true);
    window.removeEventListener('scroll', pedirQuadro, { capture: true });
    window.removeEventListener('resize', pedirQuadro);
    if (quadroPedido) cancelAnimationFrame(quadroPedido);
    quadroPedido = 0;
    if (painel) painel.remove();
    painel = null;
    campoCSS = null;
    for (const c of caixas) c.remove();
    caixas = [];
    alvo = null;
    debaixo = null;
    textoEtiqueta = '';
    if (host) host.remove();
    log('Seletor fechado.');
  }

  // =====================================================================
  //  TECLADO
  //  ⌥⇧A pela posição da tecla (code KeyA), porque no Mac o ⌥ troca o
  //  caractere (Å). Não age enquanto você digita num campo do site. Com o
  //  seletor aberto, ↑ ↓ + - e Esc são do script (fora do campo de CSS);
  //  as outras teclas seguem para o site.
  // =====================================================================

  function estaDigitando(e) {
    const el = (e.composedPath && e.composedPath()[0]) || e.target;
    if (!el || !el.tagName) return false;
    if (el.isContentEditable) return true;
    return /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName);
  }

  window.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    const atalho = OPCOES.atalho && e.code === 'KeyA' && e.altKey && e.shiftKey && !e.metaKey && !e.ctrlKey;
    if (atalho && !e.repeat && (doScript(e) || !estaDigitando(e))) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (aberto) fechar();
      else abrir();
      return;
    }
    if (!aberto || e.metaKey || e.ctrlKey || e.altKey) return;
    if (doScript(e) && raiz.activeElement && raiz.activeElement.dataset && raiz.activeElement.dataset.campo) return; /* digitando a nota ou o CSS */
    if (!doScript(e) && estaDigitando(e)) return;
    let feito = true;
    if (e.key === 'Escape') fechar();
    else if (e.key === 'ArrowUp') subir();
    else if (e.key === 'ArrowDown') descer();
    else if (e.key === 'Enter' && pendente()) aplicarEMostrar();
    else if (e.key === 'ArrowLeft') trocarCamada(-1);
    else if (e.key === 'ArrowRight') trocarCamada(1);
    else if (e.key === '+' || e.key === '=') mudarTamanho(1);
    else if (e.key === '-' || e.key === '−') mudarTamanho(-1);
    else feito = false;
    if (feito) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);

  /* Voltar e avançar com a página guardada na memória: fecha o seletor que ficou aberto */
  window.addEventListener('pagehide', () => { if (aberto) fechar(); });
})();
