// ==UserScript==
// @name         Monkeytype
// @namespace    monkeytype
// @version      1.14
// @description  No Monkeytype, esconde os links do rodapé e, durante o teste, o logo. No teste, mostra logo abaixo da barra de opções, no visual do site e escondidos durante a digitação, os dados do último teste em inglês, como no site (wpm, acc, raw e consistency), com a diferença para o teste anterior do mesmo tipo. ⇧↑ e ⇧↓ sobem e descem o texto, de 5% em 5% da altura da tela; a altura escolhida fica salva.
// @author       vinivondegurechaff e Claude (Anthropic)
// @match        https://monkeytype.com/*
// @run-at       document-start
// @grant        GM_getValue
// @grant        GM_setValue
// @inject-into  auto
// @noframes
// @updateURL    https://raw.githubusercontent.com/vinivondegurechaff/userscripts/main/monkeytype.user.js
// @downloadURL  https://raw.githubusercontent.com/vinivondegurechaff/userscripts/main/monkeytype.user.js
// ==/UserScript==

/*
 * Página: os links do rodapé (contact, support, github…) ficam escondidos,
 * e o logo some enquanto você faz um teste.
 *
 * Último teste: logo abaixo da barra de opções, numa faixa no visual do site,
 * aparecem os dados do último teste terminado
 * (em inglês, com os mesmos nomes do site: last test, wpm, acc, raw, consistency),
 * com a diferença (↑ melhor, ↓ pior) para o teste anterior do mesmo tipo
 * (ex.: "words 10"). Testes inválidos ou reprovados não contam. A linha fica
 * centralizada e some enquanto você faz um teste.
 * A tela de resultado do site aparece normalmente depois de cada teste
 * (opção pularResultado, desligada).
 *
 * Atalhos (só na página do teste, também enquanto você digita):
 *   ⇧↑  sobe o texto 5% da altura da tela
 *   ⇧↓  desce o texto 5% da altura da tela
 * A altura escolhida fica salva. Antes do primeiro atalho, o texto fica onde
 * o site o coloca. O texto nunca sobe por cima da barra de opções.
 */
(function () {
    'use strict';

    // =====================================================================
    //  OPÇÕES
    //  true liga, false desliga. Depois de mudar, salve o script no AdGuard
    //  e recarregue o Monkeytype.
    // =====================================================================
    const OPCOES = {
        // ----- Página -----
        esconderLinksDoRodape: true,   // esconde os links do rodapé (contact, support, github, discord, twitter, terms, security, privacy); o tema e a versão continuam à direita
        esconderLogoDuranteTeste: true, // o logo some enquanto você faz um teste (volta ao terminar)

        // ----- Último teste -----
        mostrarUltimoTeste: true,      // mostra logo abaixo da barra de opções os dados do último teste e a diferença para o anterior
        compararComMesmoTipo: true,    // compara com o teste anterior do mesmo tipo (false = com o teste anterior, de qualquer tipo)
        esconderDuranteTeste: true,    // a linha do último teste some enquanto você faz um teste (volta ao terminar, ou se o site sair do modo de digitação)
        pularResultado: false,         // true = não mostra a tela de resultado do site: ao terminar um teste, começa outro

        // ----- Atalhos -----
        atalhosDeAltura: true,         // ⇧↑ sobe e ⇧↓ desce o texto, de 5% em 5% da tela (a altura fica salva)

        // ----- Avisos -----
        usarIcones: true,              // avisos de estado e de valor com ícones de pixels, como no Controle de Vídeo (false = todos em texto)
        avisoMaiorEmTelaGrande: true,  // em janelas com 2.500 px de largura ou mais, o aviso fica 1,5 vez maior (pixels de 3 px)

        // ----- Avançado -----
        diagnostico: false,            // mensagens no console
    };

    const VERSAO = '1.14';

    // Altura da borda de baixo da última linha, em % da altura da janela,
    // contada DE BAIXO PARA CIMA (75 = 75% da tela fica abaixo da linha;
    // 50 = meio da tela; números maiores sobem o texto).
    // A barra de opções do teste tem prioridade: o texto nunca sobe por cima dela.
    const PASSO_ALTURA = 5;   // quanto cada ⇧↑ ou ⇧↓ move, em %
    const ALTURA_MINIMA = 5;  // o texto não desce além disso (fica sempre na tela)
    const ALTURA_MAXIMA = 95;

    // Onde a altura escolhida fica guardada: no localStorage do Monkeytype,
    // com reserva no armazenamento do AdGuard (o Safari pode apagar o
    // localStorage de um site que você não visita há uns 7 dias).
    const CHAVE_LOCAL = 'monkeytype:altura';
    const CHAVE_ADGUARD = 'altura:monkeytype.com';

    let alturaEscolhida = null;    // null = nenhuma escolha ainda: o texto fica onde o site o coloca
    let mudouPeloAtalho = false;   // depois de um atalho, uma resposta atrasada do AdGuard não desfaz a escolha
    let alturaReal = 0;             // onde a última linha ficou de fato, em % contando de baixo
    let presoPelaBarra = false;     // true quando a barra de opções impediu o texto de subir mais

    // Distância mínima, em pixels, entre a barra de opções do teste e o texto.
    // Em janelas muito baixas, o texto para aqui para não cobrir a barra.
    const FOLGA_BARRA = 24;

    const log = (...a) => { if (OPCOES.diagnostico) { console.log('[Monkeytype]', ...a); } };

    // O deslocamento do texto vale só quando a página do teste (#pageTest) está aberta.
    const TESTE = 'body:has(#pageTest)';

    if (!OPCOES.atalhosDeAltura && !OPCOES.mostrarUltimoTeste && !OPCOES.pularResultado && !OPCOES.esconderLinksDoRodape && !OPCOES.esconderLogoDuranteTeste) {
        log('script carregado, versão', VERSAO, '(tudo desligado)');
        return;
    }

    // ===== Altura salva =====
    function alturaValida(v) {
        const n = Number(v);
        if (v === null || v === undefined || v === '' || !Number.isFinite(n)) return null;
        return Math.min(ALTURA_MAXIMA, Math.max(ALTURA_MINIMA, Math.round(n)));
    }

    function lerAdGuard(chave, quandoChegar) {
        try {
            let v;
            if (typeof GM_getValue === 'function') v = GM_getValue(chave, null);
            else if (typeof GM !== 'undefined' && GM && typeof GM.getValue === 'function') v = GM.getValue(chave, null);
            else return;
            // A resposta pode chegar com atraso (promessa)
            if (v && typeof v.then === 'function') v.then(quandoChegar, () => {});
            else quandoChegar(v);
        } catch (e) { log('armazenamento do AdGuard indisponível', e); }
    }

    function gravarAdGuard(chave, valor) {
        try {
            if (typeof GM_setValue === 'function') GM_setValue(chave, valor);
            else if (typeof GM !== 'undefined' && GM && typeof GM.setValue === 'function') GM.setValue(chave, valor);
        } catch (e) { log('não deu para gravar no AdGuard', e); }
    }

    function lerAltura() {
        let local = null;
        try { local = localStorage.getItem(CHAVE_LOCAL); } catch (e) { /* localStorage bloqueado */ }
        const n = alturaValida(local);
        if (n !== null) {
            alturaEscolhida = n;
            log('altura salva:', n + '%');
            ligarObservacao();
            return;
        }
        // Sem escolha no localStorage: consulta a reserva do AdGuard
        lerAdGuard(CHAVE_ADGUARD, (v) => {
            const m = alturaValida(v);
            if (m === null || mudouPeloAtalho) return;
            alturaEscolhida = m;
            try { localStorage.setItem(CHAVE_LOCAL, String(m)); } catch (e) { /* sem localStorage */ }
            log('altura do AdGuard:', m + '%');
            ligarObservacao();
            agendar();
        });
    }

    function salvarAltura(n) {
        try { localStorage.setItem(CHAVE_LOCAL, String(n)); } catch (e) { /* sem localStorage */ }
        gravarAdGuard(CHAVE_ADGUARD, n);
    }


    // ===== Posição do texto =====
    // O deslocamento fica num <style> próprio, que o site não mexe.
    let estiloPosicao = null;
    let deslocAtual = 0;
    let agendado = false;

    function aplicarDesloc(desloc) {
        if (!estiloPosicao || !estiloPosicao.isConnected) {
            estiloPosicao = document.createElement('style');
            estiloPosicao.id = 'monkeytype-posicao';
            (document.head || document.documentElement).appendChild(estiloPosicao);
        }
        estiloPosicao.textContent = desloc
            ? `${TESTE} #typingTest { transform: translateY(${desloc}px) !important; }`
            : '';
        deslocAtual = desloc;
    }

    // Deslocamento que está de fato aplicado no elemento agora
    function deslocAplicado(el) {
        const t = getComputedStyle(el).transform;
        if (!t || t === 'none') return 0;
        try { return new DOMMatrixReadOnly(t).m42; } catch (e) { return 0; }
    }

    // Borda de baixo da última linha visível do texto (na tela, com o deslocamento atual).
    // Procura a palavra mais baixa que ainda aparece dentro da área do texto.
    // Se não achar nenhuma palavra, usa a borda de baixo da área do texto.
    function baseUltimaLinha(rArea) {
        const palavras = document.querySelectorAll('#words .word');
        let base = null;
        for (const p of palavras) {
            const r = p.getBoundingClientRect();
            if (r.height === 0) continue;
            const meio = r.top + r.height / 2;
            if (meio > rArea.bottom) break; // daqui em diante as palavras estão escondidas
            if (meio >= rArea.top && (base === null || r.bottom > base)) base = r.bottom;
        }
        return base === null ? rArea.bottom : base;
    }

    function ajustarPosicao() {
        agendado = false;
        const teste = document.getElementById('typingTest');
        const area = document.getElementById('wordsWrapper');
        let barra = document.querySelector('[data-ui-element="testConfig"]');
        // Em janelas estreitas o site esconde a barra; aí o limite passa a ser o cabeçalho
        if (!barra || barra.getBoundingClientRect().height === 0) barra = document.querySelector('header');
        if (!teste || !area) return;

        const rArea = area.getBoundingClientRect();
        if (rArea.height === 0) return; // área do teste escondida (tela de resultado)

        // Posição natural, sem o deslocamento que já está aplicado
        const atual = deslocAplicado(teste);
        const baseNatural = baseUltimaLinha(rArea) - atual;
        const topoNatural = teste.getBoundingClientRect().top - atual;

        // Sem escolha ainda: o texto fica onde o site o coloca (só mede onde ele está)
        presoPelaBarra = false;
        if (alturaEscolhida === null) {
            alturaReal = 100 * (1 - baseNatural / window.innerHeight);
            if (deslocAtual !== 0) aplicarDesloc(0);
            return;
        }

        // Sobe ou desce o texto até a borda de baixo da última linha ficar na altura escolhida
        let desloc = window.innerHeight * (1 - alturaEscolhida / 100) - baseNatural;

        // Não deixa o texto passar por cima da barra de opções (ou do cabeçalho)
        if (barra) {
            // A faixa do último teste fica logo abaixo da barra e conta como parte dela
            let fundoBarra = barra.getBoundingClientRect().bottom;
            if (secao && secao.isConnected) {
                const rSecao = secao.getBoundingClientRect();
                if (rSecao.height > 0) fundoBarra = Math.max(fundoBarra, rSecao.bottom);
            }
            const limite = fundoBarra + FOLGA_BARRA - topoNatural;
            if (limite > desloc + 0.5) presoPelaBarra = true;
            desloc = Math.max(desloc, limite);
        }
        desloc = Math.round(desloc);
        alturaReal = 100 * (1 - (baseNatural + desloc) / window.innerHeight);

        if (desloc !== deslocAtual || Math.round(atual) !== desloc) {
            aplicarDesloc(desloc);
            log('texto deslocado em', desloc, 'px');
        }
    }

    function agendar() {
        if (agendado || alturaEscolhida === null) return;
        agendado = true;
        requestAnimationFrame(ajustarPosicao);
    }

    // Elementos cujo tamanho ou posição mudam a conta
    const SELETORES = [
        '#app',
        'header',
        '[data-ui-element="testConfig"]',
        '#pageTest',
        '#typingTest',
        '#wordsWrapper'
    ];
    const observadorTamanho = new ResizeObserver(agendar);
    let observados = [];

    // Confere se o site trocou algum desses elementos; se sim, passa a observar os novos
    function conferirElementos() {
        const atuais = SELETORES.map((s) => document.querySelector(s));
        if (atuais.every((el, i) => el === observados[i])) return;
        observados = atuais;
        observadorTamanho.disconnect();
        atuais.forEach((el) => { if (el) observadorTamanho.observe(el); });
        log('elementos observados:', atuais.filter(Boolean).length, 'de', SELETORES.length);
        agendar();
    }

    let conferirAgendado = false;
    function agendarConferencia() {
        if (conferirAgendado) return;
        conferirAgendado = true;
        requestAnimationFrame(() => {
            conferirAgendado = false;
            conferirElementos();
        });
    }

    // ===== Página =====
    // Só CSS. visibility (e não display) mantém o espaço: o logo some sem
    // puxar os ícones para a esquerda, e o tema e a versão continuam à direita do rodapé.
    function injetarEstiloPagina() {
        const regras = [];
        if (OPCOES.esconderLinksDoRodape) {
            // O grupo de links do rodapé é o que tem o link do GitHub (conferido em 13/12/2026)
            regras.push('footer div:has(> a[href*="github.com"]) { visibility: hidden !important; }');
        }
        if (OPCOES.esconderLogoDuranteTeste) {
            // O site marca o <html> com data-focused do primeiro toque até o fim do teste
            regras.push('html[data-focused] header [data-ui-element="logo"] { visibility: hidden !important; }');
        }
        if (!regras.length) return;
        const pai = document.head || document.documentElement;
        if (!pai || document.getElementById('monkeytype-pagina-css')) return; // sem página ainda: tenta de novo depois
        const estilo = document.createElement('style');
        estilo.id = 'monkeytype-pagina-css';
        estilo.textContent = regras.join('\n');
        pai.appendChild(estilo);
    }
    injetarEstiloPagina();

    // ===== Último teste =====
    // Quando um teste termina, o Monkeytype monta a tela de resultado (#result).
    // O script lê dela os números, guarda o teste e mostra uma linha acima do
    // texto, como a linha "Metrics" do keybr.
    const CHAVE_LOCAL_RES = 'monkeytype:resultados';
    const CHAVE_ADGUARD_RES = 'resultados:monkeytype.com';
    const MAX_TIPOS = 30;          // quantos tipos de teste ficam guardados
    let dados = null;              // { ultimo, geral: {atual, anterior}, porTipo: { tipo: {atual, anterior} } }
    let mudouPorTeste = false;     // depois de um teste novo, uma resposta atrasada do AdGuard não desfaz os dados
    let secao = null;
    const resultadosVistos = new WeakSet();

    function dadosValidos(d) {
        return d && typeof d === 'object' && d.porTipo && typeof d.porTipo === 'object' && d.geral ? d : null;
    }

    function lerDados() {
        try {
            const v = dadosValidos(JSON.parse(localStorage.getItem(CHAVE_LOCAL_RES) || 'null'));
            if (v) { dados = v; return; }
        } catch (e) { /* localStorage bloqueado ou dado estragado */ }
        // Sem dados no localStorage: consulta a reserva do AdGuard
        lerAdGuard(CHAVE_ADGUARD_RES, (txt) => {
            if (mudouPorTeste || typeof txt !== 'string') return;
            let v = null;
            try { v = dadosValidos(JSON.parse(txt)); } catch (e) { return; }
            if (!v) return;
            dados = v;
            try { localStorage.setItem(CHAVE_LOCAL_RES, txt); } catch (e) { /* sem localStorage */ }
            log('resultados do AdGuard carregados');
            mostrarSecao();
        });
    }

    function salvarDados() {
        const txt = JSON.stringify(dados);
        try { localStorage.setItem(CHAVE_LOCAL_RES, txt); } catch (e) { /* sem localStorage */ }
        gravarAdGuard(CHAVE_ADGUARD_RES, txt);
    }

    // Número de um valor do resultado: o rótulo de ajuda (aria-label) tem as casas decimais
    function numeroDe(el) {
        if (!el) return null;
        const n = parseFloat((el.getAttribute('aria-label') || el.textContent || '').replace(',', '.'));
        return Number.isFinite(n) ? n : null;
    }

    // Linhas de um valor, separadas por <br> ("words 10<br>portuguese").
    // Não usa innerText, que fica vazio com a tela de resultado invisível.
    function linhasDe(el) {
        const linhas = [''];
        el.childNodes.forEach((n) => {
            if (n.nodeName === 'BR') linhas.push('');
            else linhas[linhas.length - 1] += ' ' + n.textContent;
        });
        return linhas.map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
    }

    // Lê a tela de resultado: cada valor (data-ui-element="resultStatValue")
    // vem logo depois do nome dele ("wpm", "acc", "raw", "consistency"...).
    function lerResultado(res) {
        const valores = {};
        res.querySelectorAll('[data-ui-element="resultStatValue"]').forEach((v) => {
            const nome = v.previousElementSibling && v.previousElementSibling.textContent.trim().toLowerCase();
            if (nome && !(nome in valores)) valores[nome] = v;
        });
        const nomeVel = valores.wpm ? 'wpm' : valores.cpm ? 'cpm' : null;
        const vel = numeroDe(nomeVel && valores[nomeVel]);
        const acc = numeroDe(valores.acc);
        if (vel === null || acc === null) { log('resultado sem velocidade ou precisão'); return null; }
        const outros = valores.other ? valores.other.textContent : '';
        if (/invalid|failed/i.test(outros)) { log('teste não conta:', outros.trim()); return null; }
        const linhasTipo = valores['test type'] ? linhasDe(valores['test type']) : [];
        return {
            vel,
            acc,
            bruta: numeroDe(valores.raw),
            cons: numeroDe(valores.consistency),
            unidade: nomeVel === 'cpm' ? 'cpm' : 'ppm',
            tipo: linhasTipo[0] || '',
            chave: linhasTipo.join(' · ') || '?',
            assinatura: [nomeVel, valores[nomeVel].getAttribute('aria-label'), valores.acc.getAttribute('aria-label'), valores.time ? valores.time.getAttribute('aria-label') : ''].join('|'),
            quando: Date.now()
        };
    }

    function registrar(r) {
        if (!dados) dados = { ultimo: null, geral: { atual: null, anterior: null }, porTipo: {} };
        if (dados.geral.atual && dados.geral.atual.assinatura === r.assinatura) return; // o mesmo teste, lido de novo
        mudouPorTeste = true;
        dados.geral = { atual: r, anterior: dados.geral.atual };
        const antes = dados.porTipo[r.chave];
        dados.porTipo[r.chave] = { atual: r, anterior: antes ? antes.atual : null };
        dados.ultimo = r.chave;
        // Guarda só os tipos usados mais recentemente
        const tipos = Object.keys(dados.porTipo);
        if (tipos.length > MAX_TIPOS) {
            tipos.sort((a, b) => dados.porTipo[a].atual.quando - dados.porTipo[b].atual.quando)
                .slice(0, tipos.length - MAX_TIPOS)
                .forEach((t) => { delete dados.porTipo[t]; });
        }
        salvarDados();
        log('teste registrado:', r.chave, r.vel, r.unidade, r.acc + '%');
        mostrarSecao();
    }

    // Os números já chegam prontos com a tela de resultado (conferido em 12/12/2026)?
    function resultadoPronto(res) {
        let vel = false;
        let acc = false;
        res.querySelectorAll('[data-ui-element="resultStatValue"]').forEach((v) => {
            const nome = v.previousElementSibling && v.previousElementSibling.textContent.trim().toLowerCase();
            if ((nome === 'wpm' || nome === 'cpm') && numeroDe(v) !== null) vel = true;
            if (nome === 'acc' && numeroDe(v) !== null) acc = true;
        });
        return vel && acc;
    }

    // Lê a tela de resultado na hora, se os números já estiverem lá. Se não,
    // espera ela parar de mudar (no máximo 2 s). Depois, pula para o próximo teste.
    function acompanharResultado(res) {
        document.documentElement.removeAttribute(ATRIBUTO_MOSTRAR);
        let pronto = false;
        let espera = 0;
        let limite = 0;
        let obs = null;
        const ler = () => {
            if (pronto) return;
            pronto = true;
            if (obs) obs.disconnect();
            clearTimeout(espera);
            clearTimeout(limite);
            if (!res.isConnected) return;
            if (OPCOES.mostrarUltimoTeste) {
                const r = lerResultado(res);
                if (r) registrar(r);
            }
            if (OPCOES.pularResultado) proximoTeste(res);
        };
        if (resultadoPronto(res)) { ler(); return; }
        obs = new MutationObserver(() => { clearTimeout(espera); espera = setTimeout(ler, 350); });
        obs.observe(res, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['aria-label'] });
        espera = setTimeout(ler, 350);
        limite = setTimeout(ler, 2000);
    }

    // ----- Pular a tela de resultado -----
    // A tela de resultado fica invisível desde o primeiro instante (CSS), e o
    // script aperta o botão "Next test" dela. Se o botão não for encontrado,
    // a tela volta a aparecer, para você não ficar preso numa página vazia.
    const ATRIBUTO_MOSTRAR = 'data-monkeytype-mostrar-resultado';

    function injetarEstiloResultado() {
        if (!OPCOES.pularResultado) return;
        const pai = document.head || document.documentElement;
        if (!pai || document.getElementById('monkeytype-resultado-css')) return; // sem página ainda: tenta de novo depois
        const estilo = document.createElement('style');
        estilo.id = 'monkeytype-resultado-css';
        estilo.textContent = `html:not([${ATRIBUTO_MOSTRAR}]) #pageTest #result { visibility: hidden !important; }`;
        pai.appendChild(estilo);
    }
    injetarEstiloResultado();

    function proximoTeste(res) {
        const botao = Array.from(res.querySelectorAll('button'))
            .find((b) => /^next test$/i.test((b.getAttribute('aria-label') || '').trim()));
        if (botao) {
            botao.click();
            log('tela de resultado pulada');
        } else {
            document.documentElement.setAttribute(ATRIBUTO_MOSTRAR, '');
            log('botão "Next test" não encontrado: a tela de resultado fica à vista');
        }
    }

    // ----- Seção na tela -----
    // Em inglês, como o site: ponto nas casas decimais (60.0)
    const fmt = (n, casas) => n.toLocaleString('en-US', { minimumFractionDigits: casas, maximumFractionDigits: casas, useGrouping: false });

    function injetarEstiloSecao() {
        const pai = document.head || document.documentElement;
        if (!pai || document.getElementById('monkeytype-ultimo-teste-css')) return; // sem página ainda: tenta de novo depois
        const estilo = document.createElement('style');
        estilo.id = 'monkeytype-ultimo-teste-css';
        // Faixa com o mesmo visual dos grupos da barra de opções (conferido em 12/12/2026):
        // fundo --sub-alt-color, cantos --roundness, letra e tamanho herdados da barra,
        // nomes em --sub-color e números em --text-color.
        const regras = [
            // Centralizada sob a barra; grid-column: a barra é uma grade, e sem isso a faixa ficaria presa numa coluna
            '#monkeytype-ultimo-teste { position: absolute; grid-column: 1 / -1; top: 100%; left: 50%; transform: translateX(-50%); width: max-content; max-width: 95vw; box-sizing: border-box; margin: 0.75rem 0 0; padding: 0 0.45em; display: flex; flex-wrap: wrap; justify-content: center; background: var(--sub-alt-color, #2c2e31); border-radius: var(--roundness, 0.5rem); font: inherit; line-height: 1.25em; text-align: center; pointer-events: none; color: var(--sub-color, #646669); }',
            // A barra já é position: relative no site; a regra garante que a faixa se posicione por ela
            '[data-ui-element="testConfig"]:has(> #monkeytype-ultimo-teste) { position: relative; }',
            '#monkeytype-ultimo-teste .mt-valor { color: var(--text-color, #d1d0c5); }',
            '#monkeytype-ultimo-teste .mt-melhor { color: var(--main-color, #e2b714); }',
            '#monkeytype-ultimo-teste .mt-pior { color: var(--error-color, #ca4754); }',
            // Cada parte fica inteira numa linha, com o mesmo espaço interno dos botões da barra
            '#monkeytype-ultimo-teste .mt-titulo, #monkeytype-ultimo-teste .mt-item { padding: 1.25em 0.9em; white-space: nowrap; }'
        ];
        if (OPCOES.esconderDuranteTeste) {
            // O site marca o <html> com data-focused do primeiro toque até o fim do teste
            // (conferido em 12/12/2026). visibility mantém o espaço: o texto não pula.
            regras.push('html[data-focused] #monkeytype-ultimo-teste { visibility: hidden !important; }');
        }
        estilo.textContent = regras.join('\n');
        pai.appendChild(estilo);
    }

    function pedaco(pai, texto, classe) {
        const s = document.createElement('span');
        if (classe) s.className = classe;
        s.textContent = texto;
        pai.appendChild(s);
        return s;
    }

    function mostrarSecao() {
        if (!OPCOES.mostrarUltimoTeste || !dados || !dados.ultimo) return;
        const grupo = OPCOES.compararComMesmoTipo ? dados.porTipo[dados.ultimo] : dados.geral;
        if (!grupo || !grupo.atual) return;
        const a = grupo.atual;
        const b = grupo.anterior && grupo.anterior.unidade === a.unidade ? grupo.anterior : null;
        injetarEstiloSecao();
        if (!secao) {
            secao = document.createElement('div');
            secao.id = 'monkeytype-ultimo-teste';
        }
        secao.textContent = '';
        // Textos em inglês, com os mesmos nomes da tela de resultado do site
        pedaco(secao, 'last test' + (a.tipo ? ' (' + a.tipo + ')' : '') + ':', 'mt-titulo');
        const nomeVel = a.unidade === 'cpm' ? 'cpm' : 'wpm';
        const itens = [
            [nomeVel, a.vel, b && b.vel, 1, '', ''],
            ['acc', a.acc, b && b.acc, 2, '%', '%'],
            ['raw', a.bruta, b && b.bruta, 1, '', ''],
            ['consistency', a.cons, b && b.cons, 0, '%', '%']
        ];
        for (const [nome, valor, antes, casas, unidade, unidadeDif] of itens) {
            if (valor === null || valor === undefined) continue;
            const item = pedaco(secao, '', 'mt-item');
            pedaco(item, nome + ': ');
            pedaco(item, fmt(valor, casas) + unidade, 'mt-valor');
            if (typeof antes === 'number') {
                // Diferença entre os números como aparecem na tela (já arredondados)
                const dif = Number((Number(valor.toFixed(casas)) - Number(antes.toFixed(casas))).toFixed(casas));
                if (dif === 0) pedaco(item, ' (=)');
                else pedaco(item, ' (' + (dif > 0 ? '↑+' : '↓-') + fmt(Math.abs(dif), casas) + unidadeDif + ')', dif > 0 ? 'mt-melhor' : 'mt-pior');
            }
        }
        secao.setAttribute('aria-label', secao.textContent);
        encaixarSecao();
    }

    // Põe a faixa dentro da barra de opções, logo abaixo dela (posição absoluta:
    // não muda o tamanho da barra nem empurra o texto). Se o site trocar ou
    // limpar a barra, a faixa é colocada de novo.
    function encaixarSecao() {
        if (!secao) return;
        const barra = document.querySelector('[data-ui-element="testConfig"]');
        if (!barra || secao.parentNode === barra) return;
        barra.appendChild(secao);
        log('seção do último teste colocada');
        agendar();
    }

    let testeAgendado = false;
    function conferirTeste() {
        testeAgendado = false;
        const res = document.getElementById('result');
        if (res && !resultadosVistos.has(res)) {
            resultadosVistos.add(res);
            acompanharResultado(res);
        }
        encaixarSecao();
    }

    function vigiarTestes() {
        if (!OPCOES.mostrarUltimoTeste && !OPCOES.pularResultado) return;
        // A tela de resultado é criada a cada teste terminado: no máximo uma conferência por quadro
        new MutationObserver(() => {
            if (testeAgendado) return;
            testeAgendado = true;
            requestAnimationFrame(conferirTeste);
        }).observe(document.body || document.documentElement, { childList: true, subtree: true });
        conferirTeste();
    }

    if (OPCOES.mostrarUltimoTeste) lerDados();

    // ===== Aviso na tela =====
    const telaCheia = () => document.fullscreenElement || document.webkitFullscreenElement || null;

    // Aviso com estilo próprio (inline), para aparecer também dentro do que
    // estiver em tela cheia. Fica a 10% da altura e a 5% da largura da tela,
    // contando do canto superior esquerdo da moldura. Um só elemento, criado uma
    // vez e reaproveitado; as cores seguem o tema do sistema na hora do aviso.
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
    const estiloAviso = (f) => 'all:initial;position:fixed;top:10vh;left:5vw;margin:' + 4 * f + 'px;' +
      'z-index:2147483647;display:flex;align-items:center;gap:16px;box-sizing:border-box;height:' + 40 * f + 'px;max-width:calc(90vw - ' + 8 * f + 'px);' +
      'padding:' + 7 * f + 'px ' + 14 * f + 'px ' + 9 * f + 'px;border-radius:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;' +
      'font:600 ' + 14 * f + 'px/' + 24 * f + 'px ui-monospace,Menlo,monospace;pointer-events:none;';
    /* Moldura em degraus: quatro sombras sem desfoque, uma de cada lado, deixam os cantos recortados */
    const moldura = (cor, l) => 'box-shadow:0 -' + l + 'px 0 0 ' + cor + ',0 ' + l + 'px 0 0 ' + cor + ',-' + l + 'px 0 0 0 ' + cor + ',' + l + 'px 0 0 0 ' + cor + ';';
    const CORES_ESCURO = { fundo: '#28282c', texto: '#ffffff', moldura: '#555555' };
    const CORES_CLARO = { fundo: '#f5f5f7', texto: '#1d1d1f', moldura: '#bbbbbb' };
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
      if (!aviso) criarAviso('monkeytype-aviso');
      const cheia = telaCheia();
      const camadaDeCima = !!cheia && (cheia.tagName === 'VIDEO' || cheia.tagName === 'IFRAME');
      const pai = cheia && !camadaDeCima ? (cheia.shadowRoot || cheia) : document.body;
      fecharCamada();
      if (aviso.parentNode !== pai) pai.appendChild(aviso);
      const cores = !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? CORES_ESCURO : CORES_CLARO;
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

    // ===== Atalhos ⇧↑ e ⇧↓ =====
    // Página do teste aberta, com o texto à vista (fora da tela de resultado)
    function testeAVista() {
        const area = document.getElementById('wordsWrapper');
        return !!(document.getElementById('typingTest') && area && area.getBoundingClientRect().height > 0);
    }

    // Digitando num campo que não é o do teste (busca, configurações, texto personalizado)
    function digitandoForaDoTeste(e) {
        const alvo = (e.composedPath && e.composedPath()[0]) || e.target;
        if (!alvo || alvo.nodeType !== 1) return false;
        const campo = alvo.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(alvo.tagName) || alvo.getAttribute('role') === 'textbox';
        if (!campo) return false;
        // O campo escondido onde o Monkeytype recebe a digitação do teste não conta
        return !(alvo.id === 'wordsInput' || (alvo.closest && alvo.closest('#typingTest')));
    }

    const porcento = (n) => Math.round(n) + '%';

    function mudarAltura(direcao) {
        ajustarPosicao(); // garante que alturaReal e presoPelaBarra estão em dia
        if (direcao > 0 && presoPelaBarra) {
            mostrarAviso('Altura: ' + porcento(alturaReal) + ' · Máxima');
            return;
        }
        // Parte de onde o texto está de fato (se a barra o segura, de lá) e vai para o próximo múltiplo de 5
        const atual = presoPelaBarra || alturaEscolhida === null ? alturaReal : alturaEscolhida;
        let nova = direcao > 0
            ? Math.ceil((atual + 0.5) / PASSO_ALTURA) * PASSO_ALTURA
            : Math.floor((atual - 0.5) / PASSO_ALTURA) * PASSO_ALTURA;
        nova = Math.min(ALTURA_MAXIMA, Math.max(ALTURA_MINIMA, nova));
        mudouPeloAtalho = true;
        alturaEscolhida = nova;
        salvarAltura(nova);
        ligarObservacao();
        ajustarPosicao();
        log('altura escolhida:', nova + '%', presoPelaBarra ? '(segurada pela barra em ' + porcento(alturaReal) + ')' : '');
        if (presoPelaBarra) mostrarAviso('Altura: ' + porcento(alturaReal) + ' · Máxima');
        else if (nova === ALTURA_MINIMA) mostrarAviso('Altura: ' + porcento(nova) + ' · Mínima');
        else mostrarAviso('Altura: ' + porcento(nova));
    }

    if (OPCOES.atalhosDeAltura) {
        window.addEventListener('keydown', (e) => {
            if (!e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) return;
            if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
            if (digitandoForaDoTeste(e) || !testeAVista()) return; // fora do teste, a tecla segue para o site
            e.preventDefault();
            e.stopImmediatePropagation();
            mudarAltura(e.key === 'ArrowUp' ? 1 : -1);
        }, true);
    }

    // Só depois que existe uma altura escolhida (salva ou por um atalho) o script
    // passa a acompanhar a página. Sem escolha, ele só espera os atalhos.
    let observando = false;
    let paginaPronta = document.readyState !== 'loading';

    function ligarObservacao() {
        if (observando || !paginaPronta) return;
        observando = true;
        // O site monta a página toda por JavaScript e troca de página sem recarregar.
        // A cada leva de mudanças, no máximo uma conferência por quadro (só compara referências).
        new MutationObserver(agendarConferencia).observe(document.body || document.documentElement, { childList: true, subtree: true });
        // Trocar de monitor ou redimensionar a janela dispara o resize, e a conta é refeita
        window.addEventListener('resize', agendar, { passive: true });
        if (document.readyState !== 'complete') window.addEventListener('load', agendar, { once: true });
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(agendar);
        conferirElementos();
        log('acompanhando a página');
    }

    function iniciar() {
        paginaPronta = true;
        if (alturaEscolhida !== null) ligarObservacao();
        injetarEstiloPagina();
        injetarEstiloResultado();
        mostrarSecao();
        vigiarTestes();
        log('script carregado, versão', VERSAO);
    }

    if (OPCOES.atalhosDeAltura) lerAltura();

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', iniciar, { once: true });
    } else {
        iniciar();
    }
})();
