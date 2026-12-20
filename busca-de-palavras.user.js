// ==UserScript==
// @name         Busca de Palavras
// @namespace    busca-de-palavras
// @version      0.4
// @description  Com ⌘⌥⇧F, procura na página as palavras da sua lista, avisa se encontrou ou não e destaca as encontradas. Segurar ⌘⌥⇧F abre o painel com a busca anterior; ⌘⌥⇧F duas vezes apaga a busca anterior e abre o painel vazio. No painel, Enter ou ⌘⌥⇧F procura e fecha.
// @author       vinivondegurechaff e Claude (Anthropic)
// @match        *://*/*
// @run-at       document-start
// @grant        GM_getValue
// @grant        GM_setValue
// @inject-into  auto
// @noframes
// @updateURL    https://raw.githubusercontent.com/vinivondegurechaff/userscripts/main/busca-de-palavras.user.js
// @downloadURL  https://raw.githubusercontent.com/vinivondegurechaff/userscripts/main/busca-de-palavras.user.js
// ==/UserScript==

(function () {
  'use strict';

  // =====================================================================
  //  OPÇÕES
  //  true liga, false desliga. Depois de mudar, salve o script no AdGuard
  //  e recarregue a página.
  // =====================================================================
  const OPCOES = {
    // ----- Atalhos -----
    atalhoVarrer: true,           // ⌘⌥⇧F procura as palavras na página
    atalhoPainel: true,           // segurar ⌘⌥⇧F abre o painel com a busca anterior; duas vezes, com uma busca nova (zerada)

    // ----- Resultado -----
    avisarQuandoEncontrar: true,  // mostra "Palavras Encontradas: ..." quando achar
    destacarPalavras: true,       // destaca as palavras encontradas em amarelo, com o texto em preto
    forcarDestaqueNoSafari: true, // no Safari, pinta caixas amarelas com o texto em preto por cima das palavras, em vez de usar o destaque do navegador (que não aparece lá)

    // ----- Avisos -----
    usarIcones: true,             // avisos de estado e de valor com ícones de pixels, como no Controle de Vídeo (false = todos em texto)
    avisoMaiorEmTelaGrande: true, // em janelas com 2.500 px de largura ou mais, o aviso e o painel ficam 1,5 vez maiores (pixels de 3 px)

    // ----- Manutenção -----
    diagnostico: false            // mensagens no console, para achar problemas
  };

  const VERSAO = '0.4';
  const MARCA = 'busca-de-palavras';
  const MARCA_ANTIGA = 'busca-de-palavras-melhorado'; // nome até a v1.2: a lista antiga é lida daqui se a nova estiver vazia
  const DURACAO_AVISO = 1250;             // tempo do aviso na tela, em ms (1,25 s)
  const DURACAO_AVISO_ENCONTRADAS = 2000; // a lista de palavras encontradas fica 2 s, para dar tempo de ler
  const INTERVALO_TOQUE_DUPLO = 500;     // ms de espera depois de um ⌘⌥⇧F, para saber se vem outro toque ou se a tecla está sendo segurada
  const MAX_NOMES_NO_AVISO = 3;           // quantas palavras aparecem no aviso antes do "e Mais N"

  function log(...partes) {
    if (OPCOES.diagnostico) console.log('[Busca de Palavras ' + VERSAO + ']', ...partes);
  }

  log('Carregou (v' + VERSAO + ').');

  // =====================================================================
  //  ARMAZENAMENTO
  //  A lista vale em todos os sites: fica no armazenamento do AdGuard, com
  //  o localStorage do site como reserva se as funções GM_ faltarem.
  // =====================================================================

  function lerLocal(marca, chave) {
    try {
      const v = localStorage.getItem(marca + ':' + chave);
      return v === null ? undefined : JSON.parse(v);
    } catch (e) {
      return undefined;
    }
  }

  // Reserva: o localStorage com o nome novo e, se não houver, com o nome antigo (v1.2)
  function lerReserva(chave, padrao) {
    const novo = lerLocal(MARCA, chave);
    if (novo !== undefined) return novo;
    const antigo = lerLocal(MARCA_ANTIGA, chave);
    if (antigo !== undefined) log('Usando o valor antigo de', chave);
    return antigo !== undefined ? antigo : padrao;
  }

  // Trata a resposta do GM_getValue tanto na hora quanto como promessa
  function lerValor(chave, padrao) {
    return new Promise((resolver) => {
      try {
        if (typeof GM_getValue === 'function') {
          const v = GM_getValue(chave, undefined);
          if (v && typeof v.then === 'function') {
            v.then(
              (x) => resolver(x === undefined ? lerReserva(chave, padrao) : x),
              () => resolver(lerReserva(chave, padrao))
            );
            return;
          }
          if (v !== undefined) { resolver(v); return; }
        }
      } catch (e) { log('GM_getValue falhou:', e); }
      resolver(lerReserva(chave, padrao));
    });
  }

  function gravarValor(chave, valor) {
    try {
      if (typeof GM_setValue === 'function') GM_setValue(chave, valor);
    } catch (e) { log('GM_setValue falhou:', e); }
    try {
      localStorage.setItem(MARCA + ':' + chave, JSON.stringify(valor));
    } catch (e) { /* sem localStorage */ }
  }

  async function lerConfig() {
    const palavras = await lerValor('palavras', []);
    const modo = await lerValor('modoComparacao', 'pedaco');
    return {
      palavras: Array.isArray(palavras) ? palavras : [],
      modoComparacao: modo === 'inteira' ? 'inteira' : 'pedaco'
    };
  }

  // =====================================================================
  //  COMPARAÇÃO DE TEXTO
  // =====================================================================

  // Comum: ignora acentos e maiúsculas
  function normalizar(texto) {
    return String(texto).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  }

  // Exata (palavras entre aspas): respeita acentos e maiúsculas
  function exato(texto) {
    return String(texto).normalize('NFC');
  }

  function juntarEspacos(texto) {
    return texto.replace(/\s+/g, ' ').trim();
  }

  function escaparRegex(texto) {
    return texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  const ASPAS = /^\s*["“”«»](.+?)["“”«»]\s*$/s;

  // Transforma a lista em termos de busca
  function montarTermos(palavras, modo) {
    const termos = [];
    for (const linha of palavras) {
      const m = String(linha).match(ASPAS);
      const ehExato = !!m;
      const texto = juntarEspacos(ehExato ? exato(m[1]) : normalizar(linha));
      if (!texto) continue;
      const corpo = escaparRegex(texto);
      const re = modo === 'inteira'
        ? new RegExp('(?<![\\p{L}\\p{N}])' + corpo + '(?![\\p{L}\\p{N}])', 'u')
        : new RegExp(corpo, 'u');
      termos.push({
        nome: ehExato ? texto : String(linha).trim(),
        exato: ehExato,
        texto,
        re
      });
    }
    return termos;
  }

  // =====================================================================
  //  VISUAL DE PIXELS 16 BITS (aviso e painel)
  //  Painel com as cores do tema do sistema; aviso com o tema único; moldura em degraus feita com
  //  quatro sombras sem desfoque; letras de pixels desenhadas num canvas,
  //  sem baixar fonte nenhuma. Mesmo código do Controle de Vídeo.
  // =====================================================================

  const LARGURA_GRANDE = 2500; // a partir desta largura (px de CSS), tudo fica 1,5 vez maior
  const fator = () => (OPCOES.avisoMaiorEmTelaGrande && window.innerWidth >= LARGURA_GRANDE ? 1.5 : 1);
  /* Cores do painel: seguem o tema do sistema */
  const CORES_ESCURO = { fundo: '#28282c', texto: '#ffffff', moldura: '#555555' };
  const CORES_CLARO = { fundo: '#f5f5f7', texto: '#1d1d1f', moldura: '#bbbbbb' };
  /* Tema único dos avisos (desde 14/12/2026): fundo grafite, letras brancas e moldura cinza-clara,
   * iguais no tema claro e no escuro do sistema. O aviso fica sobre o vídeo ou a página, que podem ser
   * claros ou escuros em qualquer tema: o fundo escuro destaca o aviso nas cenas claras, e a moldura
   * clara, nas escuras. */
  const CORES_AVISO = { fundo: '#28282c', texto: '#ffffff', moldura: '#9a9a9a' };
  /* Alerta vermelho (nenhuma palavra encontrada): fundo vermelho opaco, texto branco e moldura clara, em qualquer tema */
  const CORES_ALERTA = { fundo: '#b3261e', texto: '#ffffff', moldura: '#e57373' };
  const coresDoTema = () => (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? CORES_ESCURO : CORES_CLARO);
  const FONTE_RESERVA = 'ui-monospace,Menlo,monospace';
  /* Campo da lista: Monaco, a fonte de pixels do Macintosh original (1984), que já vem no macOS;
     sem ela, a fonte monoespaçada do sistema */
  const FONTE_CAMPO = 'Monaco,' + FONTE_RESERVA;

  /* Moldura em degraus: quatro sombras sem desfoque, uma de cada lado, deixam os cantos recortados */
  const moldura = (cor, l) => 'box-shadow:0 -' + l + 'px 0 0 ' + cor + ',0 ' + l + 'px 0 0 ' + cor + ',-' + l + 'px 0 0 0 ' + cor + ',' + l + 'px 0 0 0 ' + cor + ';';

  const telaCheia = () => document.fullscreenElement || document.webkitFullscreenElement || null;

  /* Página invertida por um filtro no <html> (como o do Modo Escuro): aviso e painel recebem o filtro inverso */
  function paginaInvertida() {
    try {
      return /invert\(/.test(getComputedStyle(document.documentElement).filter || '');
    } catch (e) {
      return false;
    }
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
  //  AVISO NA TELA
  //  Um só elemento, criado uma vez e reaproveitado, com estilo inline.
  //  O canto superior esquerdo da moldura fica a 40 px do topo e a 40 px
  //  da esquerda da janela (DISTANCIA_DO_CANTO). Cores do tema único. Avisos de texto começam com a setinha ▶. Se o
  //  texto tiver um caractere fora do alfabeto (uma palavra sua com ñ ou
  //  apóstrofo, por exemplo), ou não couber, usa a fonte monoespaçada do
  //  sistema. Tela cheia: com um vídeo ou iframe em tela cheia, o aviso
  //  entra na camada de cima (popover); com outro elemento, vai para
  //  dentro dele (ou do shadow DOM dele). Altura fixa de 40px (48px com a
  //  moldura).
  // =====================================================================

  const SETINHA = '▶ ';
  const SEPARADOR_DESENHADO = '  ·  '; /* " · " com um espaço fino a mais de cada lado */
  const ICONE_DO_ESTADO = { 'Mudo': '🔇', 'Som': '🔊', 'Pausado': '⏸', 'Reproduzindo': '⏵', 'Tela Cheia': '⛶', 'Picture in Picture': '⧉' };
  const ICONE_DO_VALOR = [['Velocidade: ', '⏩ '], ['Avanço: ', '↻ '], ['Retrocesso: ', '↺ ']];

  /* f = 1: 40px de altura (48px com a moldura); f = 1,5: 60px (72px com a moldura) */
  const DISTANCIA_DO_CANTO = 40; /* px do topo e da esquerda da janela até a moldura (também em tela grande; no player embutido, a área do player) */
  const estiloAviso = (f) => 'all:initial;position:fixed;top:' + DISTANCIA_DO_CANTO + 'px;left:' + DISTANCIA_DO_CANTO + 'px;margin:' + 4 * f + 'px;' +
    'z-index:2147483647;display:flex;align-items:center;gap:' + 16 * f + 'px;box-sizing:border-box;height:' + 40 * f + 'px;max-width:calc(90vw - ' + 8 * f + 'px);' +
    'padding:' + 7 * f + 'px ' + 14 * f + 'px ' + 9 * f + 'px;border-radius:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;' +
    'font:600 ' + 14 * f + 'px/' + 24 * f + 'px ' + FONTE_RESERVA + ';pointer-events:none;';
  /* Texto do aviso: escondido para os olhos (mas não para os leitores de tela) quando o aviso é desenhado em pixels */
  const LEGENDA_OCULTA = 'all:initial;position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;pointer-events:none;';
  const LEGENDA_VISIVEL = 'all:initial;display:block;min-width:0;font:inherit;color:inherit;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none;';

  /* Texto desenhado: ícones por parte (separadas por " · "), setinha só quando começa com texto */
  function textoDesenhado(texto) {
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
  let quadro = null;   /* canvas com as letras de pixels */
  let legenda = null;  /* texto do aviso (escondido, ou visível na fonte do sistema) */
  let desenhado = '';  /* texto, cor, tamanho e densidade do último desenho */
  let temporizadorAviso = 0;

  function fecharCamada() {
    try { if (aviso && aviso.matches(':popover-open')) aviso.hidePopover(); } catch (e) { /* sem popover */ }
  }

  function esconderAviso() {
    clearTimeout(temporizadorAviso);
    if (!aviso) return;
    fecharCamada();
    aviso.style.display = 'none';
  }

  /* alerta = true: aviso vermelho (usado quando nenhuma palavra é encontrada) */
  function mostrarAviso(texto, ms, alerta) {
    if (!document.documentElement) return;
    if (!aviso) {
      aviso = document.createElement('div');
      aviso.id = MARCA + '-aviso';
      aviso.setAttribute('role', 'status');
      quadro = document.createElement('canvas');
      quadro.setAttribute('aria-hidden', 'true');
      legenda = document.createElement('span');
      aviso.append(quadro, legenda);
    }
    const cheia = telaCheia();
    const camadaDeCima = !!cheia && (cheia.tagName === 'VIDEO' || cheia.tagName === 'IFRAME');
    const pai = cheia && !camadaDeCima ? (cheia.shadowRoot || cheia) : document.documentElement;
    fecharCamada();
    if (aviso.parentNode !== pai) pai.appendChild(aviso);

    const f = fator();
    const cores = alerta ? CORES_ALERTA : CORES_AVISO;
    aviso.style.cssText = estiloAviso(f) + 'background:' + cores.fundo + ';color:' + cores.texto + ';' + moldura(cores.moldura, 4 * f) +
      (!cheia && paginaInvertida() ? 'filter:hue-rotate(180deg) invert(1);' : '');

    /* Tamanho do pixel: 2 px (3 px em tela grande); se não couber, 1 px; se nem assim, a fonte do sistema */
    const alvo = textoDesenhado(texto);
    const colunas = medir(alvo);
    const livre = window.innerWidth * 0.9 - 36 * f;
    const tamanho = colunas === null ? 0 : f > 1 && colunas * 3 <= livre ? 3 : colunas * 2 <= livre ? 2 : colunas <= livre ? 1 : 0;
    const chave = alvo + '|' + cores.texto + '|' + tamanho + '|' + (window.devicePixelRatio || 1);
    const emPixels = chave === desenhado || (tamanho > 0 && desenharTexto(quadro, alvo, cores.texto, tamanho) > 0);
    desenhado = emPixels ? chave : '';
    if (!emPixels) quadro.style.cssText = 'all:initial;display:none;';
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

    clearTimeout(temporizadorAviso);
    temporizadorAviso = setTimeout(esconderAviso, ms || DURACAO_AVISO);
  }

  // =====================================================================
  //  DESTAQUE
  //  Chromium: usa a API de destaques do navegador (CSS Custom Highlight),
  //  que pinta o texto sem mexer na estrutura da página.
  //  Safari (forcarDestaqueNoSafari): pinta caixas amarelas numa camada
  //  transparente por cima da página, nos retângulos das palavras, com a
  //  palavra escrita em preto dentro de cada caixa (na mesma fonte e no
  //  mesmo tamanho do site). As caixas ficam num shadow DOM fechado, que o
  //  CSS do site e o Modo Escuro não alcançam. A camada
  //  não recebe cliques, só existe enquanto há destaque e só se redesenha
  //  quando a página rola, a janela muda de tamanho ou o corpo da página
  //  muda de tamanho (no máximo uma vez por quadro).
  // =====================================================================

  const NOME_DESTAQUE = MARCA;
  const COR_DESTAQUE = '#ffe600';       // fundo amarelo, o mesmo no Safari e no Chromium
  const COR_TEXTO_DESTAQUE = '#000000'; // texto preto por cima do amarelo
  const ID_ESTILO_DESTAQUE = MARCA + '-destaque'; // id do <style> de reserva (o Modo Escuro reconhece os estilos dos scripts pelo id)

  /*
   * Página invertida por um filtro no <html> (hue-rotate(180deg) invert(1)):
   * o destaque do navegador também seria invertido (amarelo viraria azul e o
   * preto, branco). Para aparecer certo, a regra recebe a cor que, depois do
   * filtro, volta a ser a desejada: inverte e gira o matiz em 180°.
   */
  function corAntesDoFiltro(hex) {
    const v = [1, 3, 5].map((i) => 1 - parseInt(hex.substr(i, 2), 16) / 255);
    const m = [[-0.574, 1.430, 0.144], [0.426, 0.430, 0.144], [0.426, 1.430, -0.856]];
    const canal = (l) => Math.round(Math.min(1, Math.max(0, l[0] * v[0] + l[1] * v[1] + l[2] * v[2])) * 255);
    return 'rgb(' + m.map(canal).join(', ') + ')';
  }
  const ehSafari = /^((?!chrome|chromium|crios|fxios|edg|android).)*safari/i.test(navigator.userAgent || '');
  const usarCamada = () => OPCOES.forcarDestaqueNoSafari && ehSafari;

  /* --- camada de caixas (destaque forçado) */

  let camada = null;
  let trechosCamada = [];   /* trechos (Range) destacados; continuam válidos se a página rolar */
  let caixas = [];          /* caixas reaproveitadas entre um desenho e outro */
  let quadroCamada = 0;
  let vigiaTamanho = null;

  let raizCamada = null;     /* shadow DOM fechado da camada, onde ficam as caixas */
  const fontes = new WeakMap(); /* estilo de letra de cada elemento, lido uma vez por busca */

  const PROPRIEDADES_DA_LETRA = ['font-family', 'font-size', 'font-weight', 'font-style', 'font-stretch', 'font-variant',
    'font-feature-settings', 'font-variation-settings', 'letter-spacing', 'word-spacing', 'text-transform'];

  function letraDe(el) {
    let css = fontes.get(el);
    if (css === undefined) {
      css = '';
      try {
        const st = getComputedStyle(el);
        for (const p of PROPRIEDADES_DA_LETRA) css += p + ':' + st.getPropertyValue(p) + ';';
      } catch (e) { /* sem estilo */ }
      fontes.set(el, css);
    }
    return css;
  }

  /*
   * Os pedaços de um trecho, um por linha: [retângulo, texto]. Quase sempre
   * a palavra fica numa linha só; se ela quebrar (frase longa, hífen), as
   * letras são medidas uma a uma e agrupadas pela linha em que estão.
   */
  function pedacosDoTrecho(trecho) {
    const retangulos = Array.from(trecho.getClientRects()).filter((r) => r.width >= 1 && r.height >= 1);
    if (retangulos.length <= 1) return retangulos.map((r) => [r, trecho.toString()]);
    const no = trecho.startContainer;
    const pedacos = [];
    let atual = null;
    const letra = new Range();
    for (let i = trecho.startOffset; i < trecho.endOffset; i++) {
      letra.setStart(no, i);
      letra.setEnd(no, i + 1);
      const r = letra.getBoundingClientRect();
      const c = no.data[i];
      if (r.width < 1 && /\s/.test(c)) continue;
      if (atual && Math.abs(r.top - atual.top) < atual.bottom - atual.top - 1) {
        atual.right = Math.max(atual.right, r.right);
        atual.bottom = Math.max(atual.bottom, r.bottom);
        atual.texto += c;
      } else {
        if (atual && atual.texto.trim()) pedacos.push(atual);
        atual = { left: r.left, top: r.top, right: r.right, bottom: r.bottom, texto: c };
      }
    }
    if (atual && atual.texto.trim()) pedacos.push(atual);
    return pedacos.map((p) => [{ left: p.left, top: p.top, width: p.right - p.left, height: p.bottom - p.top,
      right: p.right, bottom: p.bottom }, p.texto.replace(/\s+$/, '')]);
  }

  function desenharCamada() {
    quadroCamada = 0;
    if (!camada || !camada.isConnected) return;
    const altura = window.innerHeight;
    const largura = window.innerWidth;
    let n = 0;
    for (const trecho of trechosCamada) {
      let pedacos;
      try { pedacos = pedacosDoTrecho(trecho); } catch (e) { continue; }
      const pai = trecho.startContainer.parentElement;
      for (const [r, texto] of pedacos) {
        if (r.bottom < 0 || r.top > altura || r.right < 0 || r.left > largura) continue; /* fora da tela */
        let caixa = caixas[n];
        if (!caixa) {
          caixa = document.createElement('div');
          caixas.push(caixa);
          raizCamada.appendChild(caixa);
        }
        caixa.style.cssText = 'all:initial;position:absolute;display:block;box-sizing:border-box;pointer-events:none;overflow:visible;' +
          'background:' + COR_DESTAQUE + ';color:' + COR_TEXTO_DESTAQUE + ';-webkit-text-fill-color:' + COR_TEXTO_DESTAQUE + ';' +
          'white-space:pre;text-align:left;text-shadow:none;' + (pai ? letraDe(pai) : '') +
          'line-height:' + r.height + 'px;' +
          'left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;';
        if (caixa.textContent !== texto) caixa.textContent = texto;
        n++;
      }
    }
    for (let k = n; k < caixas.length; k++) caixas[k].style.display = 'none';
  }

  function pedirDesenhoCamada() {
    if (!quadroCamada) quadroCamada = requestAnimationFrame(desenharCamada);
  }

  function mostrarCamada(trechos) {
    trechosCamada = trechos;
    if (!camada) {
      camada = document.createElement('div');
      camada.id = MARCA + '-camada';
      camada.setAttribute('aria-hidden', 'true');
      raizCamada = camada.attachShadow ? camada.attachShadow({ mode: 'closed' }) : camada;
    }
    /* Abaixo do aviso e do painel; filtro inverso se a página estiver invertida (como no Modo Escuro) */
    camada.style.cssText = 'all:initial;position:fixed;left:0;top:0;width:0;height:0;overflow:visible;pointer-events:none;z-index:2147483646;' +
      (paginaInvertida() ? 'filter:hue-rotate(180deg) invert(1);' : '');
    if (!camada.isConnected) {
      document.documentElement.appendChild(camada);
      window.addEventListener('scroll', pedirDesenhoCamada, { capture: true, passive: true });
      window.addEventListener('resize', pedirDesenhoCamada, { passive: true });
      try {
        vigiaTamanho = new ResizeObserver(pedirDesenhoCamada);
        vigiaTamanho.observe(document.body || document.documentElement);
      } catch (e) { /* sem ResizeObserver */ }
    }
    desenharCamada();
  }

  function esconderCamada() {
    trechosCamada = [];
    if (!camada || !camada.isConnected) return;
    window.removeEventListener('scroll', pedirDesenhoCamada, { capture: true });
    window.removeEventListener('resize', pedirDesenhoCamada);
    if (vigiaTamanho) { vigiaTamanho.disconnect(); vigiaTamanho = null; }
    if (quadroCamada) { cancelAnimationFrame(quadroCamada); quadroCamada = 0; }
    camada.remove();
    raizCamada.textContent = '';
    caixas = [];
  }

  let folhaDestaque = null;   /* folha construída (adoptedStyleSheets) */
  let estiloReserva = null;   /* <style> de reserva, se a folha construída falhar */

  function regraDoDestaque() {
    const invertida = paginaInvertida();
    const fundo = invertida ? corAntesDoFiltro(COR_DESTAQUE) : COR_DESTAQUE;
    const texto = invertida ? corAntesDoFiltro(COR_TEXTO_DESTAQUE) : COR_TEXTO_DESTAQUE;
    return '::highlight(' + NOME_DESTAQUE + ') { background-color: ' + fundo + '; color: ' + texto + '; text-decoration: none; text-shadow: none; }';
  }

  // Monta (ou atualiza) a regra do destaque. Folha construída pelo próprio
  // script, que passa pela CSP de estilos dos sites; <style> de reserva.
  function prepararEstiloDestaque() {
    const regra = regraDoDestaque();
    if (folhaDestaque) {
      try {
        folhaDestaque.replaceSync(regra);
        /* o site pode ter trocado a lista de folhas: confere se a nossa continua nela */
        if (!document.adoptedStyleSheets.includes(folhaDestaque)) document.adoptedStyleSheets = [...document.adoptedStyleSheets, folhaDestaque];
        return;
      } catch (e) { log('Folha de estilo própria falhou:', e); folhaDestaque = null; }
    }
    if (!estiloReserva) {
      try {
        const folha = new CSSStyleSheet();
        folha.replaceSync(regra);
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, folha];
        folhaDestaque = folha;
        return;
      } catch (e) { log('Folha de estilo própria falhou:', e); }
    }
    try {
      if (!estiloReserva) {
        estiloReserva = document.createElement('style');
        estiloReserva.id = ID_ESTILO_DESTAQUE;
      }
      estiloReserva.textContent = regra;
      if (!estiloReserva.isConnected) (document.head || document.documentElement).appendChild(estiloReserva);
    } catch (e) { log('Estilo do destaque falhou:', e); }
  }

  function limparDestaque() {
    esconderCamada();
    try { if (window.CSS && CSS.highlights) CSS.highlights.delete(NOME_DESTAQUE); } catch (e) { /* sem destaques */ }
  }

  function temDestaque() {
    if (camada && camada.isConnected) return true;
    try { return !!(window.CSS && CSS.highlights && CSS.highlights.has(NOME_DESTAQUE)); } catch (e) { return false; }
  }

  let aoMudarDestaque = () => {}; // o painel aberto liga ou desliga o botão Desmarcar

  // Destaca os termos encontrados
  function destacar(termos, modo) {
    const camadaLigada = usarCamada();
    const temApi = !!(window.CSS && CSS.highlights && typeof Highlight !== 'undefined');
    log('Destaque:', camadaLigada ? 'camada de caixas (Safari)' : temApi ? 'API do navegador' : 'indisponível');
    if (!camadaLigada && !temApi) return;
    if (!camadaLigada) prepararEstiloDestaque();

    const montar = (lista) => {
      const textos = lista.map((t) => t.texto).sort((a, b) => b.length - a.length);
      if (textos.length === 0) return null;
      const corpo = textos.map(escaparRegex).join('|');
      return modo === 'inteira'
        ? new RegExp('(?<![\\p{L}\\p{N}])(?:' + corpo + ')(?![\\p{L}\\p{N}])', 'gu')
        : new RegExp(corpo, 'gu');
    };
    const buscas = [];
    const reComum = montar(termos.filter((t) => !t.exato));
    const reExato = montar(termos.filter((t) => t.exato));
    if (reComum) buscas.push({ re: reComum, transformar: normalizar });
    if (reExato) buscas.push({ re: reExato, transformar: exato });
    if (buscas.length === 0) { limparDestaque(); return; }

    const raiz = document.body || document.documentElement;
    const percorrer = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, {
      acceptNode(no) {
        const pai = no.parentElement;
        if (!pai) return NodeFilter.FILTER_REJECT;
        if (/^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA|TEMPLATE)$/.test(pai.tagName)) return NodeFilter.FILTER_REJECT;
        if (pai.closest('#' + MARCA + '-painel, #' + MARCA + '-aviso, #' + MARCA + '-camada')) return NodeFilter.FILTER_REJECT;
        if (!no.data.trim()) return NodeFilter.FILTER_REJECT;
        if (pai.checkVisibility && !pai.checkVisibility()) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    const trechos = [];
    for (let no = percorrer.nextNode(); no; no = percorrer.nextNode()) {
      const texto = no.data;
      for (const { re, transformar } of buscas) {
        let comparavel = '';
        const mapa = []; // para cada letra comparável, onde ela está no texto original
        let i = 0;
        for (const letra of texto) {
          const fim = i + letra.length;
          if (/\s/.test(letra)) {
            if (comparavel.length && comparavel[comparavel.length - 1] !== ' ') {
              comparavel += ' ';
              mapa.push([i, fim]);
            }
          } else {
            const n = transformar(letra);
            for (let k = 0; k < n.length; k++) {
              comparavel += n[k];
              mapa.push([i, fim]);
            }
          }
          i = fim;
        }
        re.lastIndex = 0;
        let achado;
        while ((achado = re.exec(comparavel))) {
          if (!achado[0].length) { re.lastIndex++; continue; }
          try {
            const trecho = new Range();
            trecho.setStart(no, mapa[achado.index][0]);
            trecho.setEnd(no, mapa[achado.index + achado[0].length - 1][1]);
            trechos.push(trecho);
          } catch (e) { /* trecho inválido */ }
        }
      }
    }
    log('Trechos destacados:', trechos.length);

    if (camadaLigada) {
      try { if (temApi) CSS.highlights.delete(NOME_DESTAQUE); } catch (e) { /* sem destaques */ }
      mostrarCamada(trechos);
      return;
    }
    esconderCamada();
    const destaque = new Highlight();
    for (const trecho of trechos) destaque.add(trecho);
    CSS.highlights.set(NOME_DESTAQUE, destaque);
  }

  // =====================================================================
  //  VARREDURA (⌘⌥⇧F)
  // =====================================================================

  // Lê o texto visível da página, sem contar o painel nem o aviso
  function lerTextoDaPagina() {
    const ativo = document.activeElement; /* esconder o painel tira o foco dele; devolve depois */
    const escondidos = [];
    for (const el of [painel, aviso]) {
      if (el && el.isConnected && el.style.display !== 'none') {
        escondidos.push([el, el.style.display]);
        el.style.display = 'none';
      }
    }
    const texto = document.body ? document.body.innerText : '';
    for (const [el, display] of escondidos) el.style.display = display;
    if (ativo && painel && painel.contains(ativo) && document.activeElement !== ativo) {
      try { ativo.focus({ preventScroll: true }); } catch (e) { /* sem foco */ }
    }
    return texto;
  }

  function listarNomes(nomes) {
    if (nomes.length <= MAX_NOMES_NO_AVISO) return nomes.join(', ');
    const resto = nomes.length - MAX_NOMES_NO_AVISO;
    return nomes.slice(0, MAX_NOMES_NO_AVISO).join(', ') + ' e Mais ' + resto;
  }

  let varrendo = false;

  async function varrer(configDoPainel) {
    if (varrendo || !document.body) return;
    varrendo = true;
    try {
      const config = configDoPainel || await lerConfig();
      const termos = montarTermos(config.palavras, config.modoComparacao);
      if (termos.length === 0) {
        limparDestaque();
        mostrarAviso('Lista de Palavras Vazia');
        return;
      }

      const bruto = lerTextoDaPagina();
      const textoComum = juntarEspacos(normalizar(bruto));
      const textoExato = juntarEspacos(exato(bruto));
      const achados = termos.filter((t) => t.re.test(t.exato ? textoExato : textoComum));
      log('Encontradas:', achados.map((t) => t.nome));

      if (achados.length === 0) {
        limparDestaque();
        mostrarAviso('Nenhuma Palavra Encontrada', DURACAO_AVISO, true);
        return;
      }

      if (OPCOES.destacarPalavras) destacar(achados, config.modoComparacao);
      if (OPCOES.avisarQuandoEncontrar) {
        const nomes = achados.map((t) => t.nome);
        mostrarAviso((nomes.length === 1 ? 'Palavra Encontrada: ' : 'Palavras Encontradas: ') + listarNomes(nomes), DURACAO_AVISO_ENCONTRADAS);
      }
    } catch (e) {
      log('Erro na varredura:', e);
    } finally {
      varrendo = false;
      aoMudarDestaque();
    }
  }

  // =====================================================================
  //  PAINEL COM A LISTA DE PALAVRAS (⌘⌥⇧F segurado ou duas vezes)
  //  Caixa de videogame de 16 bits, como o aviso: fundo opaco, moldura em
  //  degraus de 4px, título e rótulos em letras de pixels. A escolha do
  //  modo é um menu de RPG: o modo escolhido mostra o cursor ▶. Foco do
  //  teclado e mouse por cima invertem as cores do item ou do botão.
  //  Segurar o atalho: o painel abre com a busca anterior, para ajustar.
  //  Toque duplo: a busca anterior é apagada e o painel abre vazio. As palavras
  //  do campo só substituem a lista salva quando você procura (Enter
  //  procura e fecha); fechar sem procurar não muda a lista.
  //  Botões: Procurar (procura sem fechar o painel), Desmarcar
  //  (tira o destaque; apagado quando não há destaque) e Fechar, além do X no canto do título. O campo
  //  da lista usa a Monaco, a fonte de pixels do primeiro Mac, que é a
  //  fonte de verdade (para digitar) mais parecida com as letras de pixels.
  // =====================================================================

  let painel = null;
  let campo = null;
  let radios = [];
  let pintarItens = () => {};

  const MODOS = [
    ['pedaco', 'Pedaço de Palavra'],  // "gol" acha gol, gols e golpe
    ['inteira', 'Palavra Inteira']    // "gol" acha só gol
  ];

  /* Escondido para os olhos, mas não para o teclado nem para os leitores de tela */
  const OCULTO = 'all:initial;position:absolute;left:0;top:0;width:1px;height:1px;margin:0;padding:0;opacity:0;overflow:hidden;clip-path:inset(50%);';

  const modoDoPainel = () => ((radios.find((r) => r.checked) || {}).value === 'inteira' ? 'inteira' : 'pedaco');
  const palavrasDoCampo = () => (campo ? campo.value.split('\n').map((l) => l.trim()).filter((l) => l.length > 0) : []);

  /* O modo é salvo assim que muda */
  function salvarModo() {
    gravarValor('modoComparacao', modoDoPainel());
  }

  /*
   * Busca nova: as palavras do campo substituem a lista antiga. Só acontece ao
   * procurar; fechar o painel sem procurar mantém a lista antiga. Devolve a
   * lista para a busca, ou null com o campo vazio (aí avisa e não salva nada).
   */
  function salvarPainel() {
    const palavras = palavrasDoCampo();
    if (palavras.length === 0) {
      mostrarAviso('Lista de Palavras Vazia');
      return null;
    }
    const modo = modoDoPainel();
    gravarValor('palavras', palavras);
    gravarValor('modoComparacao', modo);
    log('Lista salva:', palavras, modo);
    return { palavras, modoComparacao: modo };
  }

  function criarPainel() {
    const f = fator();
    const px = f > 1 ? 3 : 2; /* tamanho do pixel das letras */
    const cores = coresDoTema();
    const texto = (regras) => 'all:initial;display:block;box-sizing:border-box;color:' + cores.texto + ';font:' + 12 * f + 'px/1.45 ' + FONTE_RESERVA + ';' + (regras || '');
    const linha = () => {
      const l = document.createElement('div');
      l.style.cssText = 'all:initial;display:block;height:' + 2 * f + 'px;margin:' + 12 * f + 'px 0;background:' + cores.moldura + ';';
      return l;
    };
    const rotuloPixel = (rotulo, regras) => {
      const c = document.createElement('canvas');
      if (!desenharTexto(c, rotulo, cores.texto, px)) {
        const t = document.createElement('div');
        t.style.cssText = texto('font-weight:600;' + (regras || ''));
        t.textContent = rotulo;
        return t;
      }
      c.style.cssText += regras || '';
      return c;
    };

    painel = document.createElement('div');
    painel.id = MARCA + '-painel';
    painel.setAttribute('role', 'dialog');
    painel.setAttribute('aria-label', 'Busca de Palavras');
    painel.style.cssText = 'all:initial;position:fixed;top:10vh;right:5vw;margin:' + 4 * f + 'px;z-index:2147483647;' +
      'display:block;box-sizing:border-box;width:' + 360 * f + 'px;max-width:calc(90vw - ' + 8 * f + 'px);' +
      'max-height:calc(80vh - ' + 8 * f + 'px);overflow:auto;padding:' + 14 * f + 'px;border-radius:0;' +
      'background:' + cores.fundo + ';color:' + cores.texto + ';' + moldura(cores.moldura, 4 * f) +
      (!telaCheia() && paginaInvertida() ? 'filter:hue-rotate(180deg) invert(1);' : '');

    // ----- Título
    const titulo = rotuloPixel('Busca de Palavras', 'margin:0 0 ' + 2 * f + 'px;');

    // ----- Campo da lista (moldura em degraus de 2px; fica na cor do texto com o foco)
    campo = document.createElement('textarea');
    campo.spellcheck = false;
    campo.setAttribute('aria-label', 'Palavras, uma por linha');
    const estiloCampo = (foco) => 'all:initial;display:block;box-sizing:border-box;width:calc(100% - ' + 4 * f + 'px);' +
      'height:' + 130 * f + 'px;margin:' + 10 * f + 'px ' + 2 * f + 'px ' + 2 * f + 'px;padding:' + 6 * f + 'px ' + 8 * f + 'px;' +
      'border:0;border-radius:0;outline:none;resize:vertical;overflow:auto;white-space:pre-wrap;' +
      'background:' + cores.fundo + ';color:' + cores.texto + ';caret-color:' + cores.texto + ';' +
      'font:' + 13 * f + 'px/1.5 ' + FONTE_CAMPO + ';' + moldura(foco ? cores.texto : cores.moldura, 2 * f);
    campo.style.cssText = estiloCampo(false);
    campo.addEventListener('focus', () => { campo.style.cssText = estiloCampo(true); });
    campo.addEventListener('blur', () => { campo.style.cssText = estiloCampo(false); });

    // ----- Como comparar: menu com o cursor ▶ no modo escolhido
    const tituloModo = rotuloPixel('Como Comparar', 'margin:0 0 ' + 4 * f + 'px;');
    const grupo = document.createElement('div');
    grupo.setAttribute('role', 'radiogroup');
    grupo.setAttribute('aria-label', 'Como comparar');
    grupo.style.cssText = 'all:initial;display:block;';

    radios = [];
    const itens = [];
    for (const [valor, rotulo] of MODOS) {
      const item = document.createElement('label');
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = MARCA + '-modo';
      radio.value = valor;
      radio.setAttribute('aria-label', rotulo);
      radio.style.cssText = OCULTO;
      const cursor = document.createElement('canvas');
      const nome = document.createElement('canvas');
      item.append(radio, cursor, nome);
      grupo.appendChild(item);
      radios.push(radio);
      const estado = { item, radio, cursor, nome, rotulo, mouse: false, foco: false };
      itens.push(estado);
      radio.addEventListener('change', () => { pintarItens(); salvarModo(); });
      radio.addEventListener('focus', () => { estado.foco = radio.matches(':focus-visible'); pintarItens(); });
      radio.addEventListener('blur', () => { estado.foco = false; pintarItens(); });
      item.addEventListener('mouseenter', () => { estado.mouse = true; pintarItens(); });
      item.addEventListener('mouseleave', () => { estado.mouse = false; pintarItens(); });
    }

    /* Item: 28px de altura; com o foco do teclado ou o mouse por cima, as cores se invertem */
    pintarItens = () => {
      for (const e of itens) {
        const realce = e.mouse || e.foco;
        const frente = realce ? cores.fundo : cores.texto;
        e.item.style.cssText = 'all:initial;position:relative;display:flex;align-items:center;gap:' + 4 * px + 'px;box-sizing:border-box;' +
          'height:' + 28 * f + 'px;padding:0 ' + 6 * f + 'px;cursor:pointer;background:' + (realce ? cores.texto : 'transparent') + ';';
        if (!desenharTexto(e.cursor, '▶', frente, px)) e.cursor.style.cssText = 'all:initial;display:block;width:' + 4 * px + 'px;';
        e.cursor.style.visibility = e.radio.checked ? 'visible' : 'hidden';
        if (!desenharTexto(e.nome, e.rotulo, frente, px)) {
          /* Reserva (sem canvas): o rótulo em texto, na fonte do sistema */
          e.nome.style.cssText = 'all:initial;display:none;';
          if (!e.reserva) {
            e.reserva = document.createElement('span');
            e.reserva.textContent = e.rotulo;
            e.item.append(e.reserva);
          }
          e.reserva.style.cssText = texto('display:inline;font-weight:600;color:' + frente + ';');
        }
      }
    };

    // ----- Botões
    /* Botão: 24px de altura e moldura em degraus de 2px na cor do texto. Realçado (mouse ou
       foco do teclado), inverte as cores; desligado, rótulo e moldura na cor da moldura. */
    /* desenho: o que aparece no botão (padrão: o rótulo); quadrado: botão de 24 × 24px (o X de fechar) */
    const criarBotao = (rotulo, acao, desenhoDoRotulo, quadrado) => {
      const visivel = desenhoDoRotulo || rotulo;
      const botao = document.createElement('button');
      botao.type = 'button';
      botao.setAttribute('aria-label', rotulo);
      const desenho = document.createElement('canvas');
      botao.append(desenho);
      const estado = { mouse: false, foco: false };
      const pintar = () => {
        const desligado = botao.disabled;
        const realce = !desligado && (estado.mouse || estado.foco);
        const cor = desligado ? cores.moldura : cores.texto;
        const frente = realce ? cores.fundo : cor;
        botao.style.cssText = 'all:initial;box-sizing:border-box;display:flex;align-items:center;flex:none;height:' + 24 * f + 'px;' +
          'margin:' + 2 * f + 'px;padding:0 ' + (quadrado ? (24 * f - (medir(visivel) || 5) * px) / 2 : 8 * f) + 'px;cursor:' + (desligado ? 'default' : 'pointer') + ';' +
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
      botao.pintar = pintar;
      return botao;
    };

    const procurar = criarBotao('Procurar', () => {
      const config = salvarPainel();
      if (config) varrer(config);
    });
    const desmarcar = criarBotao('Desmarcar', () => { limparDestaque(); aoMudarDestaque(); });
    const fechar = criarBotao('Fechar', fecharPainel);
    const fecharX = criarBotao('Fechar Painel', fecharPainel, 'X', true); /* X no canto do título */
    fecharX.pintar();
    aoMudarDestaque = () => {
      desmarcar.disabled = !temDestaque();
      desmarcar.pintar();
    };
    aoMudarDestaque();
    procurar.pintar();
    fechar.pintar();

    const rodape = document.createElement('div');
    rodape.style.cssText = 'all:initial;display:flex;align-items:center;gap:' + 8 * f + 'px;margin:' + 12 * f + 'px 0 0;';
    const espaco = document.createElement('div');
    espaco.style.cssText = 'all:initial;display:block;flex:1;';
    rodape.append(procurar, desmarcar, espaco, fechar);

    /* Cabeçalho: título à esquerda e o X à direita */
    const cabecalho = document.createElement('div');
    cabecalho.style.cssText = 'all:initial;display:flex;align-items:center;justify-content:space-between;gap:' + 8 * f + 'px;';
    titulo.style.margin = '0';
    cabecalho.append(titulo, fecharX);

    painel.append(cabecalho, campo, linha(), tituloModo, grupo, linha(), rodape);

    // As teclas digitadas no painel não chegam aos atalhos do site.
    // Esc fecha sem procurar. Enter procura e fecha o painel (no campo da
    // lista e no menu "Como Comparar"); ⇧Enter quebra a linha no campo.
    // Nos botões, o Enter aperta o botão.
    for (const tipo of ['keydown', 'keypress', 'keyup']) {
      painel.addEventListener(tipo, (e) => {
        if (tipo === 'keydown' && e.key === 'Escape') {
          e.preventDefault();
          fecharPainel();
        } else if (tipo === 'keydown' && e.key === 'Enter' && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey &&
          !e.isComposing && e.keyCode !== 229 && (e.target === campo || radios.includes(e.target))) {
          e.preventDefault();
          const config = salvarPainel();
          if (config) {
            fecharPainel();
            varrer(config);
          }
        }
        e.stopPropagation();
      });
    }
  }

  /* nova = true: busca nova, que apaga a lista anterior e o destaque e abre o campo vazio */
  async function abrirPainel(nova) {
    if (!document.body) return;
    if (painel) painel.remove();
    if (nova) {
      gravarValor('palavras', []);
      limparDestaque();
      esconderAviso();
    }
    criarPainel(); // recria para seguir o tema do sistema e o tamanho da janela de agora
    const config = await lerConfig();
    campo.value = nova ? '' : config.palavras.join('\n');
    for (const r of radios) r.checked = r.value === config.modoComparacao;
    pintarItens();
    (telaCheia() || document.body).appendChild(painel);
    campo.focus();
    campo.setSelectionRange(campo.value.length, campo.value.length); // cursor no fim, pronto para acrescentar
  }

  function fecharPainel() {
    if (!painel || !painel.isConnected) return;
    painel.remove();
    aoMudarDestaque = () => {};
  }

  // =====================================================================
  //  ATALHOS
  //  ⌘⌥⇧F uma vez procura (com o painel aberto, procura as palavras do
  //  campo e fecha o painel, como o Enter). Segurado, abre o painel com a busca anterior
  //  (se ele já estiver aberto, nada muda). Duas vezes seguidas apaga a
  //  busca anterior e abre o painel vazio. Depois de cada toque, o script
  //  espera 0,5 s para saber se vem outro toque ou se a tecla está sendo
  //  segurada (por isso a busca espera 0,5 s). "Segurar" é reconhecido
  //  pela repetição automática da tecla do macOS: o navegador do Mac não
  //  avisa quando uma tecla é solta com o ⌘ apertado. Não disparam enquanto
  //  você digita num campo do site; no campo do próprio painel, funcionam. No Mac, ⌥ transforma a tecla
  //  num símbolo (Ï), por isso olhamos a posição da tecla (código KeyF)
  //  e, de reserva, o caractere digitado.
  // =====================================================================

  function estaDigitando(e) {
    const alvo = (e.composedPath && e.composedPath()[0]) || e.target;
    if (!alvo || !alvo.tagName) return false;
    if (painel && painel.contains(alvo)) return false; // o painel é do script: o atalho vale nele
    if (alvo.isContentEditable) return true;
    return /^(INPUT|TEXTAREA|SELECT)$/.test(alvo.tagName);
  }

  /*
   * Toque simples: com o painel aberto, faz como o Enter (procura as palavras do
   * campo e fecha o painel; com o campo vazio, avisa e o painel fica aberto).
   * Com o painel fechado, procura a lista salva.
   */
  function varrerPeloAtalho() {
    if (painel && painel.isConnected) {
      const config = salvarPainel();
      if (config) {
        fecharPainel();
        varrer(config);
      }
    } else {
      varrer();
    }
  }

  let toques = 0;         // toques seguidos do ⌘⌥⇧F
  let toqueEsperando = 0; // temporizador, à espera de um possível próximo toque
  let segurado = false;   // esta pressão já abriu o painel (a repetição da tecla continua chegando)

  window.addEventListener('keydown', (e) => {
    if (!e.metaKey || !e.altKey || !e.shiftKey || e.ctrlKey) return;
    if (e.code !== 'KeyF' && e.key !== 'f' && e.key !== 'F') return;
    if (!OPCOES.atalhoVarrer && !OPCOES.atalhoPainel) return;
    if (estaDigitando(e)) return;

    e.preventDefault();
    e.stopPropagation();
    if (!OPCOES.atalhoPainel) {
      // Sem o painel pelo atalho, a busca não precisa esperar
      if (!e.repeat && OPCOES.atalhoVarrer) varrerPeloAtalho();
      return;
    }

    if (e.repeat) {
      // Tecla segurada: abre o painel com a busca anterior, uma vez por pressão
      if (segurado) return;
      segurado = true;
      log('⌘⌥⇧F segurado');
      clearTimeout(toqueEsperando);
      toqueEsperando = 0;
      toques = 0;
      if (!painel || !painel.isConnected) abrirPainel(false);
      return;
    }

    log('⌘⌥⇧F', '| código =', e.code, '| caractere =', e.key);
    segurado = false;
    toques++;
    clearTimeout(toqueEsperando);
    toqueEsperando = setTimeout(() => {
      const n = toques;
      toques = 0;
      toqueEsperando = 0;
      if (n === 1) {
        if (OPCOES.atalhoVarrer) varrerPeloAtalho();
      } else {
        abrirPainel(true); // toque duplo: busca nova, zerada
      }
    }, INTERVALO_TOQUE_DUPLO);
  }, true);
})();
