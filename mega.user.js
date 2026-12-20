// ==UserScript==
// @name         MEGA
// @namespace    mega
// @version      0.3
// @description  MEGA mais leve e calmo: sem avisos de Pro, convites de app e pop-ups de novidades; nomes completos; filtro por extensão com tamanho total; miniaturas leves e pré-carregadas; o player lembra onde você parou; ⇧P/⇧N trocam de mídia (anterior/próxima) e ⇧⌫ move para a Lixeira. Os atalhos do player e a velocidade salva ficam no Controle de Vídeo.
// @author       vinivondegurechaff e Claude (Anthropic)
// @match        https://mega.nz/*
// @run-at       document-start
// @grant        none
// @inject-into  auto
// @noframes
// @updateURL    https://raw.githubusercontent.com/vinivondegurechaff/userscripts/main/mega.user.js
// @downloadURL  https://raw.githubusercontent.com/vinivondegurechaff/userscripts/main/mega.user.js
// ==/UserScript==

(function () {
    'use strict';

    // =====================================================================
    //  OPÇÕES
    //  true = ligado, false = desligado. Depois de mudar algo, salve o
    //  script no AdGuard e recarregue o MEGA.
    // =====================================================================
    const OPCOES = {
        // ----- Limpeza -----
        esconderUpgrade: true,        // botões "Upgrade", "Desbloquear bônus" e "Upgrade now" nas transferências
        esconderConvites: true,       // produtos MEGA (ícone de grade) e convites de app/extensão
        esconderMenusExtras: true,    // "Object storage" e "Central de dispositivos" no menu lateral
        esconderPopups: true,         // pop-ups de promoção, de app para desktop e de novidades
        recusarCookies: true,         // responde o aviso de cookies só com os essenciais (o mais privado)

        // ----- Lista de arquivos -----
        nomesCompletos: true,         // miniaturas mostram o nome em até 2 linhas
        esconderColunaTipo: true,     // tira a coluna "Tipo" da lista (a extensão já está no nome)
        visualCalmo: true,            // nome em destaque, colunas secundárias apagadas, coração só com o mouse em cima
        filtroExtensao: true,         // chips "MKV 12 · MP4 3" para filtrar a pasta aberta
        tamanhoNoFiltro: true,        // cada chip mostra também o tamanho total: "MKV 12 · 8,4 GB"

        // ----- Miniaturas -----
        miniaturasLeves: true,        // na grade, baixa a miniatura pequena em vez da prévia grande (preferência guardada na conta MEGA; false desfaz)
        preCarregarMiniaturas: true,  // busca as miniaturas da próxima tela antes de você rolar até ela

        // ----- Leveza -----
        modoLeve: true,               // sem transições e sem desfoque de fundo (menos GPU e bateria)

        // ----- Player -----
        lembrarPosicao: true,         // o vídeo continua de onde parou

        // ----- Atalhos (com o visualizador aberto) -----
        // Os atalhos do player (A/S/D/G, J/L, K, F, ⇧F, M, P, 0 a 9)
        // ficam no Controle de Vídeo.
        atalhoTrocarMidia: true,      // ⇧P / ⇧N: mídia anterior / próxima da pasta (⇧← e ⇧→ giram o vídeo em tela cheia, no Controle de Vídeo)
        atalhoApagarMidia: true,      // ⇧⌫ duas vezes: move a mídia aberta para a Lixeira

        // ----- Avisos -----
        usarIcones: true,          // avisos de estado e de valor com ícones de pixels, como no Controle de Vídeo (false = todos em texto)
        avisoMaiorEmTelaGrande: true, // em janelas com 2.500 px de largura ou mais, o aviso fica 1,5 vez maior (pixels de 3 px)

        // ----- Avançado -----
        diagnostico: false,           // mensagens no console
    };

    const VERSAO = '0.3';
    const DURACAO_AVISO = 1250;            // tempo dos avisos na tela, em ms (1,25 s)
    const DURACAO_AVISO_COM_BOTAO = 6000;  // avisos com botão ficam mais, para dar tempo de clicar
    const log = (...a) => { if (OPCOES.diagnostico) { console.log('[MEGA]', ...a); } };

    // Com @grant none o script roda dentro da página e enxerga os objetos
    // do próprio MEGA (M, mega, mBroadcaster, slideshowid…)
    const W = window;

    // Pop-ups do MEGA que o script fecha assim que abrem: [seletor, botão de fechar]
    const POPUPS = [
        ['.mega-dialog.dc-app-promo-dialog', '.js-close'],         // promoção do app / Pro
        ['.mega-dialog.ob-promo-dialog', '.js-close'],             // "conheça o novo layout"
        ['.mega-dialog.upgrade-to-pro-dialog', '.close-dialog'],   // oferta de Pro
        ['#ob-dialog', '.js-skip, .js-dark-skip'],                 // tour de novidades
    ];

    // =====================================================================
    //  CSS
    // =====================================================================
    const css = [];

    if (OPCOES.esconderUpgrade) {
        css.push(`
            .storage-usage-panel .upgrade,
            .storage-usage-panel .achieve-link,
            .top-menu-logged .upgrade-your-account,
            .banner.transfer .up-action { display: none !important; }
        `);
    }

    if (OPCOES.esconderConvites) {
        css.push(`
            .mega-header .bento,
            .top-submenu .top-menu-item.mobile,
            .top-submenu .top-menu-item.desktop,
            .top-submenu .top-menu-item.extensions { display: none !important; }
        `);
    }

    if (OPCOES.esconderMenusExtras) {
        css.push(`
            .mega-top-menu .menu-item.s4,
            .mega-top-menu .menu-item.device-centre { display: none !important; }
        `);
    }

    if (OPCOES.esconderPopups) {
        // Anúncios e faixas de promoção (não são modais, então esconder é seguro)
        css.push(`
            .commercial-wrapper,
            .mega-comms,
            .dl-ads-body,
            .fm-right-files-block .notification-banner { display: none !important; }
        `);
        // Os pop-ups ficam invisíveis enquanto o script clica em "fechar"
        css.push(`${POPUPS.map((p) => p[0]).join(',\n')} { visibility: hidden !important; }`);
    }

    if (OPCOES.recusarCookies) {
        css.push(`.cookie-banner { display: none !important; }`);
    }

    if (OPCOES.nomesCompletos) {
        // A altura do cartão é fixa (o site calcula a rolagem com ela), então
        // o nome usa 2 linhas menores dentro dos mesmos 32px.
        css.push(`
            .fm-blocks-view .mega-node.fm-item .fm-item-name {
                white-space: normal !important;
                display: -webkit-box !important;
                -webkit-box-orient: vertical !important;
                -webkit-line-clamp: 2;
                overflow: hidden !important;
                line-height: 16px !important;
                font-size: 12.5px !important;
                word-break: break-word;
                align-self: start;
            }
        `);
    }

    if (OPCOES.esconderColunaTipo) {
        css.push(`
            .grid-table.fm th[megatype="type"],
            .grid-table.fm td[megatype="type"] { display: none !important; }
        `);
    }

    if (OPCOES.visualCalmo) {
        css.push(`
            .grid-table.fm td[megatype="fname"] .tranfer-filetype-txt { font-weight: 500; }
            .grid-table.fm tr.megaListItem td:not([megatype="fname"]) { color: var(--mobile-text-secondary) !important; }
            .grid-table.fm td[megatype="fav"] .icon-heart-thin-outline { visibility: hidden; }
            .grid-table.fm tr:hover td[megatype="fav"] .icon-heart-thin-outline { visibility: visible; }
        `);
    }

    if (OPCOES.modoLeve) {
        css.push(`
            *, *::before, *::after {
                transition: none !important;
                scroll-behavior: auto !important;
                backdrop-filter: none !important;
                -webkit-backdrop-filter: none !important;
            }
            .overlayed .main-blur-block,
            .overlayed .mega-dialog.arrange-to-back,
            body.web-desktop .mega-sheet.arrange-to-back .sheet {
                filter: none !important;
                -webkit-filter: none !important;
            }
        `);
    }

    // Componentes do próprio script
    css.push(`
        .mlx-ext {
            display: flex; align-items: center; gap: 6px;
            margin-inline-start: 4px; padding-inline-start: 10px;
            border-inline-start: 1px solid rgba(128, 128, 128, .35);
            max-width: min(52vw, 640px); overflow-x: auto; scrollbar-width: none;
        }
        .mlx-ext::-webkit-scrollbar { display: none; }
        .mlx-chip {
            display: inline-flex; align-items: center; gap: 6px; flex: none;
            height: 24px; padding: 0 10px; border: 0; border-radius: 12px;
            background: var(--mobile-button-secondary, rgba(128,128,128,.18));
            color: var(--mobile-text-primary, inherit);
            font: inherit; font-size: 12px; cursor: pointer; white-space: nowrap;
        }
        .mlx-chip:hover { background: var(--mobile-button-secondary-hover, rgba(128,128,128,.28)); }
        .mlx-chip b { font-weight: 600; letter-spacing: .02em; }
        .mlx-chip span { opacity: .6; font-variant-numeric: tabular-nums; }
        .mlx-chip.on { background: rgba(252, 239, 239, 1); color: rgba(123, 33, 24, 1); }
        .theme-dark .mlx-chip.on { background: rgba(91, 19, 13, 1); color: rgba(252, 239, 239, 1); }
        .mlx-clear {
            flex: none; border: 0; background: none; cursor: pointer; white-space: nowrap;
            color: var(--mobile-text-secondary, inherit); text-decoration: underline; font: inherit; font-size: 12px;
        }
        .mlx-clear[hidden] { display: none; }
    `);

    // Em document-start o <html> pode ainda não existir: espera por ele
    function quandoHouverRaiz(fn) {
        if (document.documentElement) {
            fn();
            return;
        }
        new MutationObserver((_, obs) => {
            if (!document.documentElement) {
                return;
            }
            obs.disconnect();
            fn();
        }).observe(document, {childList: true});
    }

    // =====================================================================
    //  ARMAZENAMENTO (localStorage do mega.nz, sempre dentro de try/catch)
    // =====================================================================
    const STORE_KEY = 'megaLimpo.video';

    let store = null;
    function getStore() {
        if (store) {
            return store;
        }
        try {
            const raw = localStorage.getItem(STORE_KEY);
            store = raw ? JSON.parse(raw) : null;
        }
        catch (e) {
            store = null;
        }
        if (!store || typeof store !== 'object') {
            store = {};
        }
        store.pos = store.pos || {};
        return store;
    }
    function saveStore() {
        const s = getStore();
        // Guarda só os 300 vídeos mais recentes
        const keys = Object.keys(s.pos);
        if (keys.length > 300) {
            keys.sort((a, b) => s.pos[a].ts - s.pos[b].ts)
                .slice(0, keys.length - 300)
                .forEach((k) => delete s.pos[k]);
        }
        try {
            localStorage.setItem(STORE_KEY, JSON.stringify(s));
        }
        catch (e) {
            log('falha ao salvar', e);
        }
    }

    // =====================================================================
    //  POP-UPS: fecha pelo botão do próprio site assim que aparecem
    //  (o MEGA protege suas funções internas contra alteração, então o
    //  script observa só a classe "hidden" destes poucos elementos)
    // =====================================================================
    //  Toda janela do MEGA põe a classe "overlayed" no <body> (o tour de
    //  novidades a põe no <html>). Em vez de vigiar a página inteira, o
    //  script vigia só a classe desses dois elementos e, quando ela muda,
    //  confere se a janela aberta é um dos pop-ups da lista.
    const popupsFechando = new WeakSet();

    function fecharPopups() {
        for (const [selector, closeSel] of POPUPS) {
            const el = document.querySelector(selector);
            if (!el || el.classList.contains('hidden') || popupsFechando.has(el)) {
                continue;
            }
            popupsFechando.add(el);
            setTimeout(() => {
                popupsFechando.delete(el);
                const btn = el.querySelector(closeSel);
                if (btn && !el.classList.contains('hidden')) {
                    log('pop-up fechado:', selector);
                    btn.click();
                }
            }, 150);
        }
    }

    let janelasVigiadas = false;
    function vigiarJanelas() {
        if (!OPCOES.esconderPopups || janelasVigiadas) {
            return true;
        }
        if (!document.body) {
            return false;
        }
        let quadroPedido = false;
        const conferir = () => {
            if (quadroPedido) {
                return;
            }
            quadroPedido = true;
            requestAnimationFrame(() => {
                quadroPedido = false;
                try {
                    fecharPopups();
                }
                catch (e) {
                    log('falha ao fechar pop-up', e);
                }
            });
        };
        const obs = new MutationObserver(conferir);
        obs.observe(document.body, {attributes: true, attributeFilter: ['class']});
        obs.observe(document.documentElement, {attributes: true, attributeFilter: ['class']});
        janelasVigiadas = true;
        conferir(); // caso uma janela já esteja aberta
        return true;
    }

    // Folhas (sheets) de promoção do layout novo
    const patchedSheets = new WeakSet();

    function isPromoSheet(opts) {
        if (!opts || typeof opts !== 'object') {
            return false;
        }
        if (/promo/i.test(String(opts.name || ''))) {
            return true;
        }
        return Array.isArray(opts.classList) && opts.classList.some((c) => /promo/i.test(String(c)));
    }

    function wrapSheet(sheet) {
        if (!sheet || patchedSheets.has(sheet) || typeof sheet.show !== 'function') {
            return;
        }
        const original = sheet.show;
        try {
            sheet.show = function (opts) {
                if (isPromoSheet(opts)) {
                    log('folha de promoção bloqueada:', opts.name);
                    return undefined;
                }
                return original.apply(this, arguments);
            };
            patchedSheets.add(sheet);
        }
        catch (e) {
            log('não foi possível interceptar folhas', e);
        }
    }

    let sheetHooked = false;
    function patchSheet() {
        if (!OPCOES.esconderPopups || sheetHooked) {
            return true;
        }
        const ui = W.mega && W.mega.ui;
        if (!ui) {
            return false;
        }
        const d = Object.getOwnPropertyDescriptor(ui, 'sheet');
        if (!d) {
            return false;
        }
        if (d.get) {
            // Ainda não foi criada: embrulha o "getter" preguiçoso do site
            if (d.configurable) {
                Object.defineProperty(ui, 'sheet', {
                    configurable: true,
                    enumerable: d.enumerable,
                    get() {
                        const value = d.get.call(this);
                        wrapSheet(value);
                        return value;
                    }
                });
            }
        }
        else {
            wrapSheet(d.value);
        }
        sheetHooked = true;
        return true;
    }

    // =====================================================================
    //  COOKIES: responde "só essenciais" (equivale a recusar os opcionais)
    // =====================================================================
    let cookiesWatched = false;
    function watchCookies() {
        if (!OPCOES.recusarCookies || cookiesWatched) {
            return true;
        }
        const banner = document.querySelector('.cookie-banner');
        if (!banner) {
            return false;
        }
        const answer = () => {
            if (banner.classList.contains('hidden')) {
                return;
            }
            setTimeout(() => {
                const reject = banner.querySelector('.reject-all:not(.hidden)');
                const saveEssential = document.querySelector('.cookie-dialog .save-settings');
                if (reject) {
                    reject.click();
                }
                else if (saveEssential) {
                    saveEssential.click();
                }
            }, 300);
        };
        new MutationObserver(answer).observe(banner, {attributes: true, attributeFilter: ['class']});
        answer();
        cookiesWatched = true;
        return true;
    }

    // =====================================================================
    //  FILTRO POR EXTENSÃO
    // =====================================================================
    const filtro = {base: null, dir: null, sel: new Set(), bar: null};

    function extOf(name) {
        name = String(name || '');
        const i = name.lastIndexOf('.');
        if (i <= 0 || i === name.length - 1) {
            return '';
        }
        const ext = name.slice(i + 1).toLowerCase();
        return ext.length <= 8 ? ext : '';
    }

    // Tamanho legível, em base 1024 como o próprio MEGA: "8,4 GB"
    function fmtTamanho(b) {
        const unidades = ['B', 'KB', 'MB', 'GB', 'TB'];
        let i = 0;
        while (b >= 1024 && i < unidades.length - 1) {
            b /= 1024;
            i++;
        }
        const casas = i === 0 || b >= 100 ? 0 : 1;
        return `${b.toLocaleString('pt-BR', {maximumFractionDigits: casas})} ${unidades[i]}`;
    }

    function removeBar() {
        if (filtro.bar) {
            filtro.bar.remove();
            filtro.bar = null;
        }
    }

    function onFolderOpen() {
        removeBar();
        filtro.sel.clear();
        filtro.base = null;

        const M = W.M;
        const ui = W.mega && W.mega.ui;
        if (!OPCOES.filtroExtensao || !M || !Array.isArray(M.v)) {
            return;
        }
        if (M.gallery || M.albums || M.chat || (ui && ui.mNodeFilter && ui.mNodeFilter.viewEnabled === false)) {
            return;
        }

        const counts = new Map();
        const bytes = new Map();
        for (const n of M.v) {
            if (n && !n.t) {
                const ext = extOf(n.name);
                counts.set(ext, (counts.get(ext) || 0) + 1);
                bytes.set(ext, (bytes.get(ext) || 0) + (Number(n.s) || 0));
            }
        }
        if (counts.size < 2) {
            return; // com um tipo só, filtrar não ajuda
        }

        const host = document.querySelector(
            '.fm-right-files-block:not(.in-chat) .fm-filter-chips-wrapper .fm-filter-chips'
        );
        if (!host) {
            return;
        }

        filtro.base = M.v.slice();
        filtro.dir = M.currentdirid;

        const bar = document.createElement('div');
        bar.className = 'mlx-ext';
        bar.setAttribute('role', 'group');
        bar.setAttribute('aria-label', 'Filtrar por extensão');

        const sorted = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
        for (const [ext, count] of sorted) {
            const chip = document.createElement('button');
            chip.type = 'button';
            chip.className = 'mlx-chip';
            chip.dataset.ext = ext;
            chip.setAttribute('aria-pressed', 'false');
            const label = document.createElement('b');
            label.textContent = ext ? ext.toUpperCase() : 'sem ext.';
            const num = document.createElement('span');
            num.textContent = OPCOES.tamanhoNoFiltro
                ? `${count} · ${fmtTamanho(bytes.get(ext) || 0)}`
                : String(count);
            chip.append(label, num);
            bar.append(chip);
        }

        const clear = document.createElement('button');
        clear.type = 'button';
        clear.className = 'mlx-clear';
        clear.textContent = 'Limpar';
        clear.hidden = true;
        bar.append(clear);

        bar.addEventListener('click', (ev) => {
            const target = ev.target.closest('button');
            if (!target) {
                return;
            }
            ev.stopPropagation();
            if (target === clear) {
                filtro.sel.clear();
            }
            else {
                const ext = target.dataset.ext;
                if (filtro.sel.has(ext)) {
                    filtro.sel.delete(ext);
                }
                else {
                    filtro.sel.add(ext);
                }
            }
            applyFilter();
        });

        host.append(bar);
        filtro.bar = bar;
    }

    function applyFilter() {
        const M = W.M;
        if (!M || !filtro.base || M.currentdirid !== filtro.dir) {
            return;
        }
        const alive = filtro.base.filter((n) => n && M.d && M.d[n.h]);
        M.v = filtro.sel.size
            ? alive.filter((n) => !n.t && filtro.sel.has(extOf(n.name)))
            : alive;
        try {
            M.sort();
        }
        catch (e) {
            log('sort falhou', e);
        }
        M.renderMain();

        if (filtro.bar) {
            filtro.bar.querySelectorAll('.mlx-chip').forEach((chip) => {
                const on = filtro.sel.has(chip.dataset.ext);
                chip.classList.toggle('on', on);
                chip.setAttribute('aria-pressed', String(on));
            });
            filtro.bar.querySelector('.mlx-clear').hidden = !filtro.sel.size;
        }
    }

    let folderEventsBound = false;
    function bindFolderEvents() {
        if (folderEventsBound) {
            return true;
        }
        const B = W.mBroadcaster;
        if (!B || typeof B.addListener !== 'function') {
            return false;
        }
        B.addListener('mega:openfolder', () => {
            try {
                onFolderOpen();
            }
            catch (e) {
                log(e);
            }
            agendarPreCarga(600); // espera a pasta aparecer na tela
        });
        folderEventsBound = true;
        if (W.M && Array.isArray(W.M.v) && W.M.currentdirid) {
            onFolderOpen();
            agendarPreCarga(600);
        }
        return true;
    }

    // =====================================================================
    //  MINIATURAS
    //  1. Miniaturas leves: na grade, o MEGA baixa a prévia grande de cada
    //     arquivo e a encolhe no navegador. A chave "noflytn" do próprio
    //     MEGA desliga isso, e o site passa a baixar a miniatura pequena.
    //     Arquivos sem miniatura continuam usando a prévia.
    //     A chave fica guardada na conta MEGA. O script anota que foi ele
    //     quem a ligou; com a opção em false, ele a desliga de novo.
    //  2. Pré-carga: depois de abrir uma pasta ou de rolar a lista, pede ao
    //     MEGA as miniaturas da tela seguinte, pela mesma função que o site
    //     usa. O MEGA guarda umas 200 miniaturas na memória, então a
    //     pré-carga se limita a uma tela.
    // =====================================================================
    const MARCA_LEVES = 'megaLimpo.noflytn';

    function lerMarca() {
        try {
            return localStorage.getItem(MARCA_LEVES) === '1';
        }
        catch (e) {
            return false;
        }
    }

    function gravarMarca(ligada) {
        try {
            if (ligada) {
                localStorage.setItem(MARCA_LEVES, '1');
            }
            else {
                localStorage.removeItem(MARCA_LEVES);
            }
        }
        catch (e) {
            log('falha ao gravar a marca das miniaturas', e);
        }
    }

    // As preferências do MEGA só ficam prontas depois do login; antes disso
    // o "fmconfig" é provisório e o que se grava nele se perde.
    function configPronta() {
        const d = Object.getOwnPropertyDescriptor(W, 'fmconfig');
        return !!(d && 'value' in d && W.mega && W.mega.config && typeof W.mega.config.set === 'function');
    }

    let leveAjustada = false;
    function ajustarMiniaturasLeves() {
        if (leveAjustada) {
            return true;
        }
        if (!OPCOES.miniaturasLeves && !lerMarca()) {
            leveAjustada = true; // nada a desfazer
            return true;
        }
        if (!configPronta()) {
            return false;
        }
        const cfg = W.mega.config;
        try {
            if (OPCOES.miniaturasLeves) {
                if (!cfg.get('noflytn')) {
                    cfg.set('noflytn', 1);
                    gravarMarca(true);
                    log('miniaturas leves ligadas');
                }
            }
            else {
                cfg.remove('noflytn');
                gravarMarca(false);
                log('miniaturas leves desligadas (preferência removida da conta)');
            }
        }
        catch (e) {
            log('não foi possível ajustar as miniaturas leves', e);
        }
        leveAjustada = true;
        return true;
    }

    // Na grade, sem as miniaturas leves, o MEGA trocaria a miniatura
    // pré-carregada pela prévia grande, e a pré-carga só gastaria rede.
    function preCargaValeAPena(M) {
        if (!M.onIconView) {
            return true;
        }
        try {
            return !!W.mega.config.get('noflytn');
        }
        catch (e) {
            return false;
        }
    }

    // Índice "arquivo → posição na lista", refeito só quando a pasta, a
    // ordem ou o filtro mudam. Com ele, o script acha o último item da tela
    // olhando só os itens montados (umas poucas dezenas), sem percorrer a
    // pasta inteira a cada rolagem.
    const indice = {v: null, tamanho: 0, mapa: new Map()};

    function posicaoNaLista(v, h) {
        let i = indice.mapa.get(h);
        if (indice.v !== v || indice.tamanho !== v.length || (i !== undefined && (!v[i] || v[i].h !== h))) {
            indice.mapa.clear();
            for (let j = 0; j < v.length; j++) {
                if (v[j]) {
                    indice.mapa.set(v[j].h, j);
                }
            }
            indice.v = v;
            indice.tamanho = v.length;
            i = indice.mapa.get(h);
        }
        return i === undefined ? -1 : i;
    }

    const SELETOR_ITENS = '.fm-blocks-view .mega-node.fm-item[id], .grid-table.fm tr.megaListItem[id]';

    function ultimoItemNaTela(M, v) {
        const itens = document.querySelectorAll(SELETOR_ITENS);
        let ultimo = -1;
        for (const el of itens) {
            if (M.megaRender.isDOMNodeVisible(el.id)) {
                ultimo = Math.max(ultimo, posicaoNaLista(v, el.id));
            }
        }
        if (itens.length) {
            return ultimo;
        }
        // Reserva, caso o MEGA mude o nome dos itens: percorre a lista
        for (let i = v.length - 1; i >= 0; i--) {
            if (v[i] && M.megaRender.isDOMNodeVisible(v[i].h)) {
                return i;
            }
        }
        return -1;
    }

    function preCarregar() {
        const M = W.M;
        const thumbs = W.thumbnails;
        if (!M || !Array.isArray(M.v) || !M.v.length || typeof W.fm_thumbnails !== 'function' || !thumbs) {
            return;
        }
        if (M.gallery || M.albums || M.chat || !M.megaRender
            || typeof M.megaRender.isDOMNodeVisible !== 'function') {
            return;
        }
        if (!preCargaValeAPena(M)) {
            return;
        }

        // Último item que está montado na tela
        const v = M.v;
        const ultimo = ultimoItemNaTela(M, v);
        if (ultimo < 0 || ultimo >= v.length - 1) {
            return;
        }

        const porTela = Math.min(Math.max(M.rmItemsInView | 0, 24), 60);
        const lista = [];
        for (let i = ultimo + 1; i < v.length && i <= ultimo + porTela; i++) {
            const n = v[i];
            if (n && !n.t && n.fa && !thumbs.has(n.fa)) {
                lista.push(n);
            }
        }
        if (!lista.length) {
            return;
        }
        log('pré-carregando', lista.length, 'miniaturas');
        W.fm_thumbnails('standalone', lista);
    }

    let timerPreCarga = 0;
    function agendarPreCarga(ms) {
        if (!OPCOES.preCarregarMiniaturas) {
            return;
        }
        clearTimeout(timerPreCarga);
        timerPreCarga = setTimeout(() => {
            requestAnimationFrame(() => {
                try {
                    preCarregar();
                }
                catch (e) {
                    log('pré-carga falhou', e);
                }
            });
        }, ms);
    }

    if (OPCOES.preCarregarMiniaturas) {
        // O evento de rolagem não sobe na árvore, mas passa pela fase de
        // captura. Aqui ele só reinicia um temporizador.
        document.addEventListener('scroll', (ev) => {
            const alvo = ev.target;
            if (alvo instanceof Element && alvo.closest('.fm-right-files-block')) {
                agendarPreCarga(250);
            }
        }, {capture: true, passive: true});
    }

    // =====================================================================
    //  PLAYER: lembrar onde você parou
    //  (a velocidade salva fica no Controle de Vídeo)
    // =====================================================================
    const vstate = new WeakMap();

    function isMainVideo(v) {
        return v instanceof HTMLVideoElement
            && !!v.closest('.media-viewer')
            && !v.closest('.vad')            // durante o anúncio de vídeo
            && v.style.zIndex !== '9';       // o próprio vídeo do anúncio
    }

    function mediaKey() {
        const h = W.slideshowid || W.dlpage_ph;
        if (h && typeof h === 'string') {
            return 'h:' + h;
        }
        const nameEl = document.querySelector('.media-viewer .file-name');
        const name = nameEl && nameEl.textContent.trim();
        return name ? 'n:' + name : null;
    }

    function fmtTime(sec) {
        sec = Math.floor(sec);
        const h = Math.floor(sec / 3600);
        const m = Math.floor(sec % 3600 / 60);
        const s = String(sec % 60).padStart(2, '0');
        return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
    }

    // Aviso curto a 40 px do topo e a 40 px da esquerda da janela, contando do canto
    // superior esquerdo da moldura. Um só elemento, criado uma vez e
    // reaproveitado, com estilo inline para aparecer também em tela cheia. As
    // cores são as mesmas nos temas claro e escuro (tema único). Visual de videogame
    // antigo (16 bits): moldura em degraus, setinha ▶ e letras de pixels
    // desenhadas pelo próprio script num canvas, sem baixar fonte nenhuma; se o
    // texto tiver um caractere fora do alfabeto, ou não couber, usa a fonte
    // monoespaçada do sistema. Os avisos com botão ("Do Início", "Cancelar")
    // ficam mais tempo, para dar tempo de clicar; só o botão recebe cliques.
    // Tela cheia: se o próprio elemento em tela cheia for um vídeo ou um
    // iframe, o aviso entra na camada de cima da página (popover); nos outros
    // casos, vai para dentro do elemento em tela cheia (ou do shadow DOM dele,
    // quando houver). Altura fixa de 40px (48px com a moldura). Com a página
    // invertida (como pelo Modo Escuro), o aviso recebe o filtro inverso,
    // para manter as cores certas.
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

    /* Botão do aviso (como "Do Início" e "Cancelar"): rótulo em pixels e moldura em degraus de 2 px */
    /* f = 1: 24px de altura e moldura de 2 px; f = 1,5 (janela muito larga): 36px e 3 px */
    const estiloBotao = (f) => 'all:initial;box-sizing:border-box;display:block;flex:none;height:' + 24 * f + 'px;margin:0 ' + 2 * f + 'px;padding:0 ' + 8 * f + 'px;' +
        'background:transparent;color:inherit;font:600 ' + 14 * f + 'px/' + 24 * f + 'px ui-monospace,Menlo,monospace;white-space:nowrap;' +
        'box-shadow:0 -' + 2 * f + 'px 0 0 currentColor,0 ' + 2 * f + 'px 0 0 currentColor,-' + 2 * f + 'px 0 0 0 currentColor,' + 2 * f + 'px 0 0 0 currentColor;' +
        'cursor:pointer;pointer-events:auto;';
    let botao = null;

    function mostrarAviso (texto, rotuloBotao, acao, ms = DURACAO_AVISO) {
        if (!document.body) return;
        if (!aviso) criarAviso('mega-aviso');
        const cheia = document.fullscreenElement || document.webkitFullscreenElement;
        const cheiaEhMidia = !!cheia && (cheia.tagName === 'VIDEO' || cheia.tagName === 'IFRAME');
        const usarPopover = cheiaEhMidia && typeof aviso.showPopover === 'function';
        const pai = cheia && !cheiaEhMidia ? (cheia.shadowRoot || cheia) : document.body;

        fecharCamada(); // sai da camada de cima antes de mudar
        if (usarPopover) aviso.setAttribute('popover', 'manual');
        else aviso.removeAttribute('popover');
        if (aviso.parentNode !== pai) pai.appendChild(aviso);

        const cores = CORES_AVISO;
        const f = fatorAviso();
        aviso.style.cssText = estiloAviso(f) + 'background:' + cores.fundo + ';color:' + cores.texto + ';' + moldura(cores.moldura, 4 * f) + (!cheia && paginaInvertida() ? 'filter:hue-rotate(180deg) invert(1);' : '');

        if (botao) {
            botao.remove();
            botao = null;
        }
        let larguraBotao = 0;
        if (acao) {
            botao = document.createElement('button');
            botao.type = 'button';
            botao.setAttribute('aria-label', rotuloBotao);
            botao.style.cssText = estiloBotao(f);
            const desenho = document.createElement('canvas');
            desenho.setAttribute('aria-hidden', 'true');
            larguraBotao = desenharPixels(desenho, rotuloBotao, cores.texto, 240 * f);
            if (larguraBotao) {
                botao.append(desenho);
            } else {
                botao.textContent = rotuloBotao;
                larguraBotao = rotuloBotao.length * 9 * f;
            }
            botao.addEventListener('click', (ev) => {
                ev.stopPropagation();
                acao();
                esconderAviso();
            });
            aviso.append(botao);
        }

        const livre = W.innerWidth * 0.9 - 36 * f - (acao ? larguraBotao + 36 * f : 0);
        const emPixels = desenharAviso(textoDesenhado(texto), cores.texto, livre);
        legenda.style.cssText = emPixels ? LEGENDA_OCULTA : LEGENDA_VISIVEL;
        legenda.textContent = emPixels ? texto : SETINHA + texto;

        if (usarPopover) {
            try {
                aviso.showPopover();
            } catch (e) {
                log('falha ao abrir o popover', e);
            }
        }
        clearTimeout(timerAviso);
        timerAviso = setTimeout(esconderAviso, ms);
    }

    function savePosition(v) {
        const st = vstate.get(v);
        if (!OPCOES.lembrarPosicao || !st || !st.key) {
            return;
        }
        const t = v.currentTime;
        const d = v.duration;
        if (!(t > 0)) {
            return;
        }
        const s = getStore();
        if (isFinite(d) && d > 0 && t > d - 20) {
            delete s.pos[st.key]; // terminou: começa do zero na próxima vez
        }
        else if (t > 15) {
            s.pos[st.key] = {t: Math.floor(t), d: isFinite(d) ? Math.floor(d) : 0, ts: Date.now()};
        }
        else {
            return;
        }
        saveStore();
    }

    function onPlaying(ev) {
        const v = ev.target;
        if (!isMainVideo(v) || vstate.has(v)) {
            return;
        }
        const st = {key: mediaKey(), ready: false, last: Date.now()};
        vstate.set(v, st);
        const s = getStore();

        const saved = OPCOES.lembrarPosicao && st.key && s.pos[st.key];
        if (saved && saved.t > 15) {
            const d = v.duration;
            const sameFile = !saved.d || !isFinite(d) || Math.abs(saved.d - d) < 5;
            if (sameFile && (!isFinite(d) || saved.t < d - 20)) {
                v.currentTime = saved.t;
                mostrarAviso(`Retomado em ${fmtTime(saved.t)}`, 'Do Início', () => {
                    v.currentTime = 0;
                }, DURACAO_AVISO_COM_BOTAO);
            }
        }
        st.ready = true;
    }

    function onTimeUpdate(ev) {
        const v = ev.target;
        const st = vstate.get(v);
        if (!st) {
            return;
        }
        const now = Date.now();
        if (now - st.last >= 5000) {
            st.last = now;
            savePosition(v);
        }
    }

    function onEnded(ev) {
        const v = ev.target;
        const st = vstate.get(v);
        if (st && st.key && isMainVideo(v)) {
            delete getStore().pos[st.key];
            saveStore();
        }
    }

    if (OPCOES.lembrarPosicao) {
        // Eventos de mídia não sobem na árvore, mas passam pela fase de captura
        document.addEventListener('loadstart', (ev) => {
            if (ev.target instanceof HTMLVideoElement) {
                vstate.delete(ev.target); // novo vídeo no mesmo elemento
            }
        }, true);
        document.addEventListener('playing', onPlaying, true);
        document.addEventListener('timeupdate', onTimeUpdate, true);
        document.addEventListener('pause', (ev) => savePosition(ev.target), true);
        document.addEventListener('ended', onEnded, true);
    }

    // =====================================================================
    //  ATALHOS DO VISUALIZADOR (com Shift)
    //    ⇧P / ⇧N     mídia anterior / próxima da pasta (até a v1.24, ⇧← / ⇧→,
    //                que agora giram o vídeo em tela cheia no Controle de Vídeo)
    //    ⇧⌫          duas vezes em até 4 s: move a mídia para a Lixeira
    //  Os atalhos do player (A/S/D/G, J/L, K, F, ⇧F, M, P, 0 a 9)
    //  ficam no Controle de Vídeo.
    //  Só agem com o visualizador aberto e fora de campos de texto. Os
    //  atalhos sem Shift do próprio MEGA continuam funcionando.
    //  O ouvinte é registrado antes do player do MEGA, para que Shift + tecla
    //  não acione também a função que o MEGA dá à mesma tecla.
    // =====================================================================
    function estaDigitando(ev) {
        const alvo = ev.target;
        if (!alvo || alvo.nodeType !== 1) {
            return false;
        }
        if (alvo.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(alvo.nodeName)) {
            return true;
        }
        return alvo.getAttribute('role') === 'textbox';
    }

    function visualizadorAberto() {
        return document.querySelector('.media-viewer-container:not(.hidden)');
    }

    // Vídeo do visualizador, só quando é um vídeo que está na tela (não uma
    // imagem). O MEGA marca o visualizador com a classe "video" nesse caso.
    function videoNaTela(viewer) {
        if (!viewer.classList.contains('video')) {
            return null;
        }
        const v = [...viewer.querySelectorAll('video')].find(isMainVideo);
        return v && !v.classList.contains('hidden') ? v : null;
    }

    function clicar(viewer, seletor) {
        const btn = viewer.querySelector(seletor);
        if (btn && !btn.classList.contains('hidden') && !btn.hasAttribute('disabled')) {
            btn.click();
            return true;
        }
        return false;
    }

    let pendingDelete = null; // {handle, until}

    function currentRemovableHandle() {
        const M = W.M;
        const id = W.slideshowid;
        if (!M || !id || typeof id !== 'string' || W.pfid || M.chat || String(W.page).startsWith('download')) {
            return null;
        }
        const h = id.slice(-8);
        const n = M.getNodeByHandle(h);
        if (!n || !n.p) {
            return null;
        }
        const root = M.getNodeRoot(h);
        if (root === M.RubbishID || root === M.InboxID || root === 'contacts') {
            return null; // na Lixeira o site apagaria de vez: fica fora do atalho
        }
        if (M.getNodeRights(n.p) < 2) {
            return null; // sem permissão para apagar (pasta compartilhada só leitura)
        }
        return h;
    }

    function apagar(viewer) {
        const handle = currentRemovableHandle();
        if (!handle || typeof W.fmremove !== 'function') {
            mostrarAviso('Lixeira Indisponível');
            return;
        }
        const now = Date.now();
        if (!pendingDelete || pendingDelete.handle !== handle || now > pendingDelete.until) {
            pendingDelete = {handle, until: now + 4000};
            // Fica na tela os 4 s em que dá para confirmar
            mostrarAviso('Mover para a Lixeira? Aperte ⇧⌫ de Novo', 'Cancelar', () => {
                pendingDelete = null;
            }, 4000);
            return;
        }
        pendingDelete = null;
        esconderAviso(); // confirmado: o pedido de confirmação sai da tela

        const video = viewer.querySelector('video');
        if (video) {
            video.pause();
        }
        const doc = document;
        if (doc.fullscreenElement && doc.exitFullscreen) {
            doc.exitFullscreen().catch(() => {});
        }
        else if (doc.webkitFullscreenElement && doc.webkitExitFullscreen) {
            doc.webkitExitFullscreen();
        }
        // Mesma função do item "Mover para a Lixeira" do site; true = já confirmado aqui
        Promise.resolve(W.fmremove([handle], true)).catch((e) => log('fmremove falhou', e));
    }

    // Devolve true quando o atalho foi usado (e a tecla não deve seguir para o site)
    function tratarAtalho(ev, viewer) {
        const code = ev.code;
        const tecla = ev.key;

        // Valem para vídeos e imagens
        if (OPCOES.atalhoTrocarMidia && (code === 'KeyP' || code === 'KeyN')) {
            if (ev.repeat) {
                return true;
            }
            const v = videoNaTela(viewer);
            if (v) {
                savePosition(v); // guarda onde parou antes de trocar
            }
            clicar(viewer, code === 'KeyP' ? '.gallery-btn.previous' : '.gallery-btn.next');
            return true;
        }
        if (OPCOES.atalhoApagarMidia && (tecla === 'Backspace' || tecla === 'Delete')) {
            if (!ev.repeat) {
                apagar(viewer);
            }
            return true;
        }
        return false;
    }

    if (OPCOES.atalhoTrocarMidia || OPCOES.atalhoApagarMidia) {
        W.addEventListener('keydown', (ev) => {
            if (!ev.shiftKey || ev.ctrlKey || ev.altKey || ev.metaKey || estaDigitando(ev)) {
                return;
            }
            const viewer = visualizadorAberto();
            if (!viewer) {
                return;
            }
            let usado = false;
            try {
                usado = tratarAtalho(ev, viewer);
            }
            catch (e) {
                log('atalho falhou', e);
            }
            if (usado) {
                ev.preventDefault();
                ev.stopImmediatePropagation();
                log('atalho', ev.code);
            }
        }, true);
    }

    // =====================================================================
    //  INICIALIZAÇÃO
    //  O MEGA monta a página aos poucos. Enquanto falta algo (objetos do
    //  site, aviso de cookies), um MutationObserver confere de novo a cada
    //  mudança, no máximo uma vez por quadro. Cada passo pronto sai da
    //  lista. O aviso de cookies às vezes nunca aparece (já respondido), então
    //  ele só segura o vigia até 10 s depois do fim do carregamento. O vigia
    //  se desliga quando a lista esvazia ou, por segurança, em 2 minutos.
    //  Os pop-ups têm um vigia próprio, bem mais leve (veja vigiarJanelas).
    // =====================================================================
    function iniciar() {
        log('script carregado, versão', VERSAO);
        let passos = [vigiarJanelas, patchSheet, bindFolderEvents, ajustarMiniaturasLeves, watchCookies];
        let observador = null;
        let quadroPedido = false;

        function parar() {
            if (observador) {
                observador.disconnect();
                observador = null;
                log('vigia de inicialização desligado; pendentes:', passos.map((p) => p.name).join(', ') || 'nenhum');
            }
        }

        function conferir() {
            quadroPedido = false;
            passos = passos.filter((passo) => {
                try {
                    return !passo();
                }
                catch (e) {
                    log(passo.name, e);
                    return true;
                }
            });
            if (!passos.length) {
                parar();
                return true;
            }
            return false;
        }

        function pedirConferencia() {
            if (quadroPedido || !observador) {
                return;
            }
            quadroPedido = true;
            requestAnimationFrame(conferir);
        }

        function desistirDosCookies() {
            passos = passos.filter((p) => p !== watchCookies);
            pedirConferencia();
        }

        if (conferir()) {
            return;
        }
        observador = new MutationObserver(pedirConferencia);
        observador.observe(document.documentElement, {childList: true, subtree: true});
        document.addEventListener('DOMContentLoaded', pedirConferencia);
        W.addEventListener('load', () => {
            pedirConferencia();
            setTimeout(desistirDosCookies, 10000);
        });
        setTimeout(parar, 120000);
    }

    // Tudo declarado: aplica o CSS e começa
    quandoHouverRaiz(() => {
        const style = document.createElement('style');
        style.id = 'mega-limpo-css';
        style.textContent = css.join('\n');
        (document.head || document.documentElement).appendChild(style);
        iniciar();
    });
})();
