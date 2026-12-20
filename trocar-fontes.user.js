// ==UserScript==
// @name         Trocar Fontes
// @namespace    trocar-fontes
// @version      0.8
// @description  Troca as fontes das páginas pela Lexend, que vem embutida no script (nada é baixado). Código, ícones (também os que o site desenha com uma fonte de ícones sem dizer "icon" no nome), fórmulas e campos de senha mantêm a fonte do site. ⌥⇧L desliga e religa a troca no site atual (a escolha fica lembrada em cada site). Funciona também dentro dos quadros de outros sites (iframes). Fica parado na verificação "você é humano" da Cloudflare.
// @author       vinivondegurechaff e Claude (Anthropic)
// @match        *://*/*
// @run-at       document-start
// @grant        GM_getValue
// @grant        GM_setValue
// @inject-into  auto
// @updateURL    https://raw.githubusercontent.com/vinivondegurechaff/userscripts/main/trocar-fontes.user.js
// @downloadURL  https://raw.githubusercontent.com/vinivondegurechaff/userscripts/main/trocar-fontes.user.js
// ==/UserScript==

/*
 * Trocar Fontes, versão 0.8
 *
 * O que faz: o texto das páginas passa a usar a Lexend, uma fonte feita para
 * facilitar a leitura. A fonte vem guardada dentro do próprio script (só as
 * letras do português, do inglês e de outras línguas latinas, uns 50 KB), e
 * por isso funciona também no Safari, que pode esconder das páginas as fontes
 * instaladas no Mac. Nada é baixado da internet. Letras que a Lexend não tem
 * (japonês, emojis…) aparecem na fonte de sempre.
 *
 * O que fica como estava (mantém a fonte do site):
 *   - código e texto monoespaçado (code, pre, kbd, editores de código e
 *     elementos com "mono" ou "code" no nome da classe);
 *   - ícones feitos com fontes (Font Awesome, Material Icons e parecidos:
 *     elementos com "icon", "symbol" ou "glyph" no nome da classe, e
 *     elementos vazios, que só mostram um desenho; desde a v0.7, também
 *     os que o CSS do site manda usar uma fonte de ícones, como os botões
 *     da paginação do PJe, que não têm "icon" no nome);
 *   - fórmulas (MathJax, KaTeX), desenhos SVG e campos de senha;
 *   - os avisos e painéis dos outros scripts.
 *
 * Cor do texto: o script não mexe nas cores. A cor do texto no tema escuro
 * (#EDE7D6) passou para o script Modo Escuro (desde a v0.6).
 *
 * Verificação "você é humano" da Cloudflare: o script não mexe nela. Ele
 * não roda no quadro da verificação (challenges.cloudflare.com) e, na página
 * de espera ("Um momento…"), devolve a fonte do site antes de a verificação
 * começar. A verificação mede as fontes do navegador para saber se ele é
 * de verdade, e a troca forçada fazia todas as fontes parecerem iguais.
 *
 * Atalho:
 *   ⌥⇧L  desliga a troca no site atual; apertar de novo religa (aparece
 *        "Script Ativado"). A escolha fica lembrada em cada site, em todas as
 *        abas dele, e vale também nos quadros de outros sites dentro dele.
 *        Não age enquanto você digita.
 *
 * Sites sempre desligados: a lista SITES_DESLIGADOS, logo abaixo das opções.
 *
 * Como funciona, por dentro: a regra da fonte fica numa camada própria do CSS
 * (@layer) e vence as regras do site. Ela pula as exceções (:not), que ficam
 * com a fonte que o site tinha escolhido. A folha de estilo é "construída"
 * pelo script (adoptedStyleSheets), o que escapa da proteção de alguns sites
 * contra estilos inseridos (CSP). Se um site bloquear a fonte embutida, o
 * script tenta a Lexend instalada no Mac e, sem ela, a fonte sem serifa do
 * sistema.
 *
 * Fonte: Lexend, Copyright 2019 The Lexend Project Authors
 * (https://github.com/googlefonts/lexend), sob a SIL Open Font License 1.1,
 * que permite embuti-la. Cópia reduzida (só as letras latinas), feita a
 * partir da Lexend instalada no Mac.
 */
(function () {
  'use strict';

  /* ------------------------------------------------------------ opções */

  const OPCOES = {
    /* ----- Fonte ----- */
    manterCodigo: true,          // código e texto monoespaçado mantêm a fonte do site
    manterIcones: true,          // ícones feitos com fontes (Font Awesome, Material Icons…) mantêm a fonte do site
    lerIconesDoSite: true,       // procura no CSS do site os elementos que usam uma fonte de ícones (mesmo sem "icon" no nome) e os deixa como estão
    manterFormulas: true,        // fórmulas (MathJax, KaTeX) e desenhos SVG mantêm a fonte do site
    usarLexendInstalada: true,   // se o site bloquear a fonte embutida, usa a Lexend instalada no Mac (se houver)

    /* ----- Sites ----- */
    lembrarPorSite: true,        // ⌥⇧L desliga e religa a troca no site atual, e a escolha fica lembrada
    rodarEmIframes: true,        // troca a fonte também dentro dos quadros de outros sites (comentários, posts incorporados…)
    pausarNaCloudflare: true,    // não mexe na verificação "você é humano" da Cloudflare (o quadro dela e a página de espera)

    /* ----- Avisos ----- */
    usarIcones: true,            // avisos de estado e de valor com ícones de pixels, como no Controle de Vídeo (false = todos em texto)
    avisoMaiorEmTelaGrande: true, // em janelas com 2.500 px de largura ou mais, o aviso fica 1,5 vez maior (pixels de 3 px)

    /* ----- Avançado ----- */
    diagnostico: false           // true = mostra mensagens no console
  };

  /* Sites em que a fonte nunca é trocada (vale também para os subdomínios). Exemplo: ['monkeytype.com', 'docs.google.com'] */
  const SITES_DESLIGADOS = [];

  const VERSAO = '0.8';
  const NOME_DA_FONTE = 'Lexend Trocar Fontes'; /* nome interno, para não brigar com uma "Lexend" do site */

  const log = (...a) => { if (OPCOES.diagnostico) console.log('[Trocar Fontes]', ...a); };

  const EM_IFRAME = window.top !== window.self;
  if (EM_IFRAME && !OPCOES.rodarEmIframes) return;

  /*
   * Verificação "você é humano" da Cloudflare (Turnstile). Ela fica num quadro
   * do challenges.cloudflare.com e mede as fontes do navegador para conferir
   * que ele é de verdade. Pense num fiscal que confere a camisa de cada
   * jogador: se todo mundo aparece com o mesmo uniforme, ele desconfia. Na
   * prática, com a Lexend forçada em tudo, todas as fontes medem igual e a
   * verificação não passa. Por isso o script não roda nesse quadro nem nas
   * páginas internas da verificação (/cdn-cgi/challenge-platform/).
   */
  if (OPCOES.pausarNaCloudflare &&
      (/(^|\.)challenges\.cloudflare\.com$/.test(location.hostname) ||
       location.pathname.startsWith('/cdn-cgi/challenge-platform/'))) {
    log('verificação da Cloudflare: fica parado');
    return;
  }

  /* Marca das mensagens entre a página principal e os quadros */
  const MENSAGEM = 'trocar-fontes';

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
  const naLista = SITES_DESLIGADOS.some((s) => SITE === s || SITE.endsWith('.' + s));
  if (naLista) {
    log('site na lista SITES_DESLIGADOS:', SITE);
    return;
  }

  /* ------------------------------------------------------------ escolha lembrada */

  /*
   * A escolha (desligado neste site) fica no localStorage do próprio site,
   * que responde na hora, e tem uma reserva no armazenamento do AdGuard,
   * separada por site. A reserva só é consultada quando o site não tem a
   * escolha guardada (o Safari pode apagar os dados de um site depois de
   * uns 7 dias sem visita), e pode chegar com atraso. Dentro dos quadros,
   * o localStorage é de outro site: lá vale só a reserva do AdGuard.
   */
  const temGM = typeof GM_getValue === 'function' && typeof GM_setValue === 'function';
  const CHAVE_LOCAL = 'trocar-fontes:desligado-neste-site';
  const CHAVE_GM = 'desligado:' + SITE;
  const paraSimNao = (bruto) => bruto === true || bruto === 'true';

  function lerDoSite () {
    if (EM_IFRAME) return null;
    try {
      const v = localStorage.getItem(CHAVE_LOCAL);
      return v === null ? null : paraSimNao(v);
    } catch (err) {
      log('não consegui ler a escolha deste site', err);
      return null;
    }
  }

  function guardarNoSite (desligado) {
    if (EM_IFRAME) return;
    try {
      localStorage.setItem(CHAVE_LOCAL, desligado ? 'true' : 'false');
    } catch (err) {
      log('não consegui guardar a escolha neste site', err);
    }
  }

  /* Consulta a reserva do AdGuard; aoChegar recebe true ou false (nada, se não houver escolha guardada) */
  function lerReserva (aoChegar) {
    if (!temGM || !SITE) return;
    try {
      const bruto = GM_getValue(CHAVE_GM, null);
      const usar = (valor) => {
        if (valor === null || valor === undefined) return;
        const sim = paraSimNao(valor);
        guardarNoSite(sim);
        aoChegar(sim);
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

  function gravarEscolha (desligado) {
    guardarNoSite(desligado);
    if (!temGM || !SITE) return;
    try {
      const r = GM_setValue(CHAVE_GM, desligado ? 'true' : 'false');
      if (r && typeof r.then === 'function') r.then(null, (err) => log('não consegui gravar a reserva no AdGuard', err));
    } catch (err) {
      log('não consegui gravar a reserva no AdGuard', err);
    }
  }

  /* ------------------------------------------------------------ a fonte */

  /*
   * A fonte embutida, no formato WOFF2 (comprimido), escrita como texto
   * (base64). Fica dentro de uma função e só vira CSS quando a troca liga.
   */
  function fonteEmbutida () {
    return 'd09GMgABAAAAAMZIABQAAAABsOgAAMXWAAEBywAAAAAAAAAAAAAAAAAAAAAAAAAAGolDG4GXEByXIj9IVkFSjVAGYD9TVEFUgR4nLgCHRC9+EQgKgcg0gaF7MIOlBAE2AiQDkCALiBIABCAFh0YHIAwHW0CYcYKueaTlTU8xyeOGjVvx1GrYxkC7321jTu05kAuecMe7HZCq4d9TzP7//7SkMmSmRZMWGBvgrnrQk4SgCZMREayMJKIxa602W0Y3zUQcaBm2kirQ4MGkOQkhTFyYaWOt3rep2bFoYmC8isY+V2Aljeichl3Y0dGqqZgkiB1u0lw9EORtAn9+LXg/0QcN8ubzyi7hO4c5sry7fOQ57t/C7d5L3pQ8SS7pEHTID0VDXB/s/L4CX7zxv0zTPK7WOppLlr2NZA4bKj4Gx0BwC0JCISOaXzWboKqXmu40wU7LDpatp/2WbxZsOrfV5fwiHrMIjFvjE+3ExAv/z39n/drnFpIGPMlAYs+j9Amjfp7XzT/3vZf1MgkhgxECBIywIyAgKltciO5aRUVq1eJYOHCAyHDWNXDUz0dxIKKtK1JUZKwioEYEHKyhYURJgMfT0349eapuvz+zCGo3hKyQFADaKCBSsStkSMdFESrqIZhbBxaxketilcUGDAabiICIQagIvljxYX202fhRvn6Un2H0t/mvw9PU8p9gZjRAoAEh2zIHlqAEFGdybT8gFoj2ruXscnKXOMSmGCWef34Md+77M8EkJEojiSdCYpESxFIRa2u41WW0rSL6fr42q/frl2BFQRIgNI3HtMeMXrXjnsSPu4fTf1VMMt6ucTxBo9Kmkp7M8O/U/jsONmmwRAPtIDwCWqI/oK/dm1GX+SLNcCFtg3bsmGRbsi1ANP98bvZ/bhKgpfWZPnPdfTFdbCeEr7YS8T5R+2MtNSBC4lf8p/+r6k+AN67SVW5hiN3tmRX09YjMrN43T9Ia3YsZ17RcTl4oVFvMXLvutu7zCUIqjEUJHAKhgIQEiamqLQebkSiJbkwrfRizzI9fnCvnXjhxr0d4AJB1zOkgsDVsdovskG1dk3MFNLpG3ZSUBFSAT8CKYTK3SuZ+yYkBq2ZpZzi3r+jnsW4UEyvQ5+jY3nk+Pa1J4xUuuI9Pvhw/nhQny7KReXvoEd6gkSlDCPVI6XbPIMGAlRisGcIoQsgERiHb4ufjpPfN9WYlk3bXisuTIpElZeJPA5/f3ojia3ItAZyW4Lp1ro8MNmREf4hV/2taRvX6jaq3nXUhJoDGgBkegAfgultbvdKf3m+PnEZySuOQLic5Fb/IY4IhM8O7TAg9QO7K1DKd5mL+B3dAPfbsUpaQBd9DNuWRsjbyoQvtYBd7WMMVsQB5giGLAMiTAPDva0GQepD3pyJ4fArkO+8WxBvwTBX4xptcztlIQaLwS2lonA+CXEGkUqRI/39v09q+V/VvU6CyT9V3Y7/SpN/54klPc9p7IcOEGJZ5VapC4lMICwrJ8ykk91fh8AGHRyn0F8ga0/rIIGE6yR3lRQqoI+qomXOrZPd5QvaZB3KfUy1NQBPDOqWw6u1sU9BuOYv1LFa7IXia67W3mRKlCMoRSHU/e/wupZT3WnZfFR2DsLa20tb/XKZ0NetWIF2XVIhuThu/uWw0SoUZ0+AAtF//y1Kkqw1AEAoNjcOSEigwgf/vXmfzcxtGWsZ8DFXl3kcVl4NCYmTHTsJYW4OtfHWMJRESYSQIwwOKrGEAlHW6Wi5nODzmqxYeoOI+shkt5DA0RUsM93OvtPk/v4lveW/EXfrZgJcQjDHCTIVQBzGIqRBCqCb36dJs+4cKGM5m9kTaNtqzJGKkvBLC52fMfT5ad9sbsxuLjLMXX5HMiE8vIkLzGJuNfUSwMkClFOTmgf2/g8ARArYCtQbaDMMEIgQizCWIy55D/KsKojpiSJJYwZSVLEj5qgBXlarAVa1qcNXqI7ga1Qiudn0Dly4DcOkzBJexGOBGYATgCDGw5Gya1VKclQkT3gGIzV/VPnRoTD0NwKAjRBYeYNo5y977RID3DOnc0lXpIC4WQRofACuz8LHSfIZbEwaR+0QMIA0gb3+SGo0ADKYJBPLIF0H5lFJBpfR1p4IAmmIB9AYMBYwDzAZsB9QD+x5wBcA1h8CfoHYNwBNWuedd0IAUiNAdiEZwfL8gJp7oDhPAIny63rmjww6GAfmxPqMSjuEKBjB4c/vjxgPpGDJeOhpKLD2gAOB+hr9Wuu7L2k8vTX4sAyftLn4hY17l1fPj7YOKt/XpX+Z3dtKQNkxv5vOwah0HPj6BEff/KdeiB/j0HM0+dXbm9IXBHl1nEWa/6yyFuc8qX7H8SY+/UOD/BeEFC29Y+HniSV21LdVuS7Ufl5B3JfRdqfsLsnxL6Y6u0j+nGIOrztq17uga+fuqMbhmvK6ar2vk7GjrN8gXdepFnX3a6L1g0D9isE+b6MY6e9XkVtbtZy3iZWsueNi6YuO/beN/ahMv2+xtm9u29Su2se00bju91S3+OUe57Sg/6qi3nQHb7r3oYne8SVqsB4N8ZRCd9Ex8OxB/MZDmh3IyHK0MtZWh/XZg/3jIXg3Vy6F+PdTfCI1rofnnYXjcjno58g/d9dYn/twkWN5zXk68q0l4+F60sg//Ztp6LeVvp+ad1H4xtd9Og6X9dPd+esl+Rgk9fH9wxXPsQmZez4LF58Fhz6Ozn6eHPb+Sia8QSTSfrAaHyiuD6TlHwlomrmXxbFZg2Rwr9M0iPPIkWjwZHnoyWjnNz5gVvGrOq9aC+WTGWmtROaP7MtkmwguZhpRFCOOFrNqbk7P5c2O6MceLbRi3YGcfgluIQGKZKfhU6WhFG+WsrXjLaINSh7+9goxWdbyqO7hTnm2ZeHt3ra4R7b31GkOFpxsH/q/yDLOl/eiWeLpNmMbDCxegGVFsKR/hV2YXHe8W62Hrlv1B+H8AAwQOArDI6lMr1PR2ObUvwqfW9dGoHQMsKtALmwd6kQAHgYMBiCOfSsDw909g/y8CBwMHgQHRUnhwncLtBwAIIAWVObC+T/FGAW/pq/q7AQ8CgIgyAAIDX/K6vm4gGo0xYP7GP+4twDYxDOYM9vkJh4AGp9U9VuPsNPtJgMEEg8y/HiDFCQHcVzPoXvO7dHKX68Up2Ye7dfxmRsxIQ7n3X+26vaBVXKPLprOaA6ZLTwRLi/uj4fnnC2cxjevaryEtYh0ex6PBWZFpy0EpnDi3GD49w2G8rqHz7nXXwoFP+ZJt4lTpJisQrnEg6kLUT2qOOtSt4xXuhd505JzH1mHqzvT8KMy9+eK8rsQFD2IBww6CBEiDC4kpMQ62HAg4cmLGyyQSYWaxMdtCTpZZSW2DOOPFizfZHlkzQKqTAp1Oz5Q+HOGq+y3VX3glWqkmv+lEt48xdEgIE5k4EokQzkYRe+cyRoTLGWvoSpalxdX8lk5/JTYz3Ui8CFnZZ+hWEpPkdo7luOyk57L7uSeEB3mUxx5iXMT+G6Bvp89q9dpdab0N9Yldqk4+gSl2a5N657aPOCUQ3T5OFWzoFRyOWw9i6mW78nAhbqTryIBMWbLlqFGrTgMJ/Q0w0CCDDTHUMMONMNKYZaetO7M4mUvsJoZkX/tXg0015n12KFBQgCJGT4LJ8NDcb08+jltniWAgEkto99YAnpYlqTPvtALnUK3JwAjn+H9P8sHORarz7GcX7O7wQrILuwixxcXbmAu62S27lL1q+7vMBVo6W2m9omYdXKUw7DU4bm/7il37ZGd9bLj/3aW7CkjVb9sANB9D87o9cG3/LDtHZzWpKS55iUv1bbkK/QYuIp6yPfEyStqcqzRpCZ56eTZ7HVW+b9lL3pFiwdDYsYFBWkenaWXle6xZNi3fI/jqa4ZxZY/SHrGh9ezMILEO6siTy1qiHL3ul4hj3BMlYw26DTBqXK0djpPe4yVCaypiNpC4Hl036mKXXeGic2h8XPikZ+62gb1Iae5vzSfx5wNzNcINZMK9teTh2LmXvVQv8TiqmJR82Y1k2lgrwxY7krs7aW/HZVOHIR91JUdiLw13dz+szhnUPR6o+AoVMugYdMy6m22OFbGycWIV6jWdZq111i/+2Xj2Txc83WlTtSTDIhNkUb5zPL5AKGJMLGTtZe/xliptnj7+HsGX+/HiztzGx+rtANl6baYj/Ylj1apVq1atWrVqdZAvnTD2bFkntgR2hyPQ0DEwsZDBLSt4wCdgQsiWHSX71sEScMDTBAAACNbqxpEkCAJDoDA4AolCY7A4PIFYS/jBUAsZFCqNzmCy2BwuXyAUiWVyhVKl1mh1eoM5jjaLEy63xxtf8+386QAaolEihsUcLxCJTukyNGBWQVSOiF5GYbp0AOjIcWrUqtNAQn8DDDTIYEMMNcxwI4w0pszogkGiQIECBbS0tHLkyJnltN+Ne2wAAAAAAMBkAgCAyUx0aIb/y3TDzTrPxL/y62qgRq233nlP64M6H9WnT007iVd2HRkMizleIJI7/zbJ4+Wnl0ZSPCXlF6aJg3fHJ2BCyJYdJfvk0IwnAAAAMAMAAAAAAAAASYoah8WKxYEFAACNiwaJupFffeoQQYlhMccLpEoewSLQ3zkCALACQkhs2VGy5/Ce6SVJkiSpwbfLTkApyV9Hbx7Ptv9u23zhNvjCtc8TCJ4fqGewBKsZPt72D6fgNi2g9Kul2qkfl9QfmnKuywp8Pn1eakprWgQAAAAAAACAX3UGAgAA+vM2QJKiOQyXxxdU4WPgAfoCTAYcgYaOgYmVyKZO/k0DqdJa7GEjP24+A2bQ3DmDiIgcv7TWgxNq+mqjvRTDdyMVtR4BBLe/+KWZe8tz/MyW9jbH2HWN3YgDwlOE9gv77wHrXIAQpI9f+1fgChRYdKgn8ia9ud0Pqk6HcXmg4YydRQ1Tc/KxElOUtoC/hbmgxFMqKEYXFDoPNYMR05EH+p9u+U4RaUg9bD/osKkkwtQpI/IJKYc2Vh8J85EGo5Uew3lTeNwjeuebe+8Rzb0bI2fhGA0sXhbRENoojFsKFbQGsZrAX7N/3DKpEaUYTRZNx1Geqw87ZoXUxL6FKNEmP13hl/+PEsGHH5S2Ho5ekKh5nIItju/5Fgf2awpuUQ5ugapd+J9AJO1hi8uE7q9nnr4KKrV41DSdrzB6H2UPF5Xm5dFq0UejAWNbpcbglJajbTJkbObf2Khv+c9Dux+UtWbSWQcfeqWzVU1yWpoNw/417LQT7SzHlscd/wh8eQ0p8XNR2Xr1Sbf/JlW7t6nvV+99EoVoDfr5/KzN6mcRgK0LPyIwckY9G2HDNse0FdVE0OsptUysbivzyHr1n4apnrk5Uev4p7EUagb6zfXwi7/s3JTeb4HH+Tj1+VaLYT9VCqfIVjXyc5D6KEXOMPNof/xv+jVEpMw3yl5pe81BjfAMl9CtZRg6DIYl1uRAjpz3o8GeqVSuF7wnBiTdgtT0jDVO4aNskEmZhqxx/iOH9uAfgTKTlMWooFawA8ipZ8urjm7zSpVg+bcJ4AN/FuoPDvvL4Nwbmy0Aa5k+9pjhgft9GoWuUdwz6KF4PF8K/G1qkhPb4i68OrJ5jOAMNMhBOYqpyJivT91LMXu6yk/JZ20sYVRkPV8AHuZj5vCfU7DH4t3bbh6LBOFbX25HrIbCU/78oVoRVUzJlUqNH4J69C6RumexRvlvgi7ycyXtiZzxZa3D0aDDHL2cPmN5zM4mO28Qnx/nWBo+57LCeU6fqle8ni1lpn3kSpWkuPqHWmkLzawlbRkewxn1+dkGdeVyUZFDLcu4S5w9PqhuvhtPVr98xZRKF/Dtql9R0WEPuhu5GyM3b+FpkWVSmu1RTV/Vvk3NqGUmptZtsjQ8pQswLByaWNtwMbggOKVyOeDgxIkiBBhsovGcQn2ZFSi6IybWX1Oidofrqv1huaHBHH2bkJ/5M8cNwQiHIMFhC0vAUR3CjPsiJBQIbFDHhByr4rKAXJw3kvF8KPiaxCT8OIyINHeC2eawMbc0Yp6FhBaJwg5L7isRYz0aG3BX2WgTC5vHG2uLODy220UqXlRSCiAdaUgP7hhnXCRzibWSziIus3auuFu56iY6WRNTuiWbuXvuY5HrCSZPJcXhmeeRzZNf/IVXrBV4jU8hKTtFSihe6g0W1T7CqMedToNGGJ/Gc/RZE1PNOnDplPEwunwj8p0BA6O4Oxs2wtJoORcUKgiCIzqYhQEHHEkyKCONTDOSORy+LDgcWXKYsgriV4qxZeTInsKxz/EsTjD86pVEEpT6ppgK4ZgasQnOGCswxgrmYDIJhWkXCa8RMeLApkuxiIIc8kmnBYW0JPvBpnZLgeHBJg46CQHM7iZUC3IoKI2H6M+XYFKqHINKbzCoVg/RoIFco0ZMs4nIIEkOeaRRQTFtcq5/CzvQfiscLbtfwjrLG1amUrJJlmM0zK2l7HhzNF6ehpk82HYGsYsGeCHemxV938kE5bywBsv5JphxM4EE4QhoKoSjMLsE2223Hfa6ZKfLnjvnX1Ueqw4dSsNEYhT6QbLCQ0rRp+9ao2tSqLtDi3AQhVcXP7mur9ylWfVYot8FosiZpa487syW4aiJkYpBP9Q0lNbcgPyCS3AMV1CMh6CRuWmCc4ldgo0xp9TdnEaE1mfUGKTJ11Sa/cwru4YHal9hJVl+wMDqPoq7nAZPdM5Gqy69CPplGgPSD1NIiqMsz7G66RCtbXbR/XGExsqMnMiPWpAhx2fIRyrxDOTUMiO0SWmKAvZStPXr/Df1WC81Vj2pCKRu3JKjXpfDSanbB2LNvEMYZ/quyrOZmU8zB/fS7Ka8z6htS1VLd7b/tsVqZ+we2TPqi9OWQItdU8f3rX1RnY11Rn8WJ3BCe5LgnOXGOE6nVOVTQdVaj9ccYDdF7VrlFNozK8c58/tWldYdhTpobuz1SfNO5LI53838XtJKgBm8U7uGBXHuDzuvE/pr/zuMw/8DGL7Oh0CL4WRojimodvfbspi3wxz0iA95uTAJ6kZX/KIz/NB5Hh2VK0k12p0rTlVhImOiZ+4oDXeBszBMWitVtnTS5878M4XTHn60fn1zL92gMrXS2n0vfSf98/56PwRiaNTm0REfo/+C/id6dfPTBN92vbH1LLNRPWqvmQBVqPjg4Urft2u+vObbay5Zfhr337P8heU/LDe2HsIp4M7cAdmQzQIHhvMLTZaw3ngXhGmRgMVazD7vNFvJfpvgp+g2vnfGBbhWTxiZ/yygMec0MAYE5+FRFD4oqqe4yjZsayZTdD4xGLu6qhXdwGEGOMC4rLXkepBdCEbaEjLRTvPHIs7O55b6eGaXdxsfIIXKFTs2x2XdjWclxeHTTNcdIryOuFZ+/XdvMZON4zHOxvN4TSb6eByXY0orur5Bc8XMGg/bcVymLrAuTNRT6lfs21zntvKEOeVyf8Nzdh+PV3ua6KN3Ye+SgT2t6Lp/vEXWxDcMCeMd4uOzBa8lu/pGI7eF9Po8Iox5o1s5A4VE3EUekwZGcWexHgQXTaJ1vb5gZ3uNYhH/czm/5S5xDiGKcr2QOpqGmEWsYPNJt3MNvlE5ejWHZaqcy4pX86o56tQsKS47uuPSndcGqZyIwsP4t+zxcTceoAY387km5rOJvIXUR8ZuvAlww8LLDeMenZhoJ57ZWpYTbKpN5eU6XJerH5Nhrqr06YRm0oXNECl6E1GDXCrr0yLzEIqPiJa4FLhM1t4edJxnqBWvNCDWyxS9ACOxH0TRr+nWBux5bWvGHCK1UsHxLbIDRMgMCiFKkieTJNQA1U2BY0w9rN8JipyQoo8k1/JlOPn6g/pKTwEpbOsnZaT4LE+gr4UJUIja+Lx2lGM7CJO/ei04jzH/W0SwmomAyBILN/lhNDv+ttEKBCGssu7TZ+NRHN64ctJ0NfBCFPSyz+c68DlHtwwMs8XxYfmW80thkt1n9jneH3zNUvnUJl3paRxrk109YdEfcIuG0tOAwPLHg1BAo7++zd+qdPRV/aZEpAf5KMz2FW+WQh19KUf0zRAXbdGUnteoGpYzhCkKkF70p1DAp2u1YD00eE4NUVthzC/jHd3MDcqS46jqMlkdiydSiTzLhfDJHzef7mJpnO39LfKjlwrl0SyKMGJyJ0+YR7favuBP5R+HgwyhM0I71bFxu/E08rP5haIjbkz6g4OhW0K3eSKnPMixzSqEbjG7cuoK0X3YUVCInSR4uLAYa7zvJTPXhhgW2ZxkDo9PV7aoTSPjW/kyUAhjl93B4BMPFRdE6w6CJBZwvR7QyllqMZMutGgz7QuLzcNL49BIJOf7wYrouCJt7HJpjpwne5OQNvLwQ1XDFiHurN1td8sd1BWZ3HTaCtlIEt5COMAN4009MSD/VAGzjmF1eG+4uVY7anL63p8pAj+GqyNxuniGYK4X/K2iSWivOwUAHnCEC/LxD7ujdYUnMBBhxA/Jgg59tjDAHAAIza/9S3bts/793ezKWu7lBOTZCWZ7Q1+jYpGGuNcqj3Crk6fzJwzsol2xu3koMF4N30XA4+3J0F5L8ZQR9XdRt3rtENP4/XoFDMQhrJWDTmYoB9gZXKj5brAq5ENYGnfKyWNGcymIQoDfO59X0rWbaufN05WuVeVpc4cuEr/jQS64Zvc2r1encPWOnKUWu6jE+I5lrdkl3FqLGYvjrTyuLjRLrUUMUyWyRJBWxvGwa5W+k1ft3EVOLH0cGrJxfKelakUU1bP1kbkFQiR2lP4W+QTQeSJ3YqKZ0YgdD0u97yYq+5EfTrDjQS54CtmS3naepyvYZbtaNi+BKyFfaEu4f7gQz2ZvlWNxGK/M9QIaS+LwYp4enaR6VB7JC/6XkS6Bw4zLWBDSS3qqTni+EKWU0Yb2HNv3eJrQodbAm3pz7iW8g0+r73MMHf3JR0IMRf2GhI6p9Zp6Q4eGCmQ7+rNveAsvYCm24ihuQn26Yj/VW8A9w4+d/IL77cjSMBAwF+SKz5EnHKageKXLhMtHnZMn8pDC3eVKjkNuczgvAA+hn1NRCzIDzvuBbt8bv8ZS2LDFZEM0nhcFijCwj4fypLfhFpGcR5zngCXuuHcRwH7eIBFRcoVTr8rWU2nP5Ge6GJB4S0+TkJhvNFETml97NgNPxcphX+evz3dglqEMB+Y0QAAh0KofzwEhMulpUCHOK9iIUcwwN2IAM1o64gi3124wh4Bde20e6+7/k8mitz+gap45lbmv09ib4ym8gnezz2fUdx0/8hEAWf2qI1qmxmvqjH7fUH/yDS/hCczFWuzFVTieLthP9RJwy/B9Jz/hboljKBdLfxiOZ8W1EQ8f7GgpLjrAZsYGD9jSUDi5R+vE888DLcVwvoPIOh22o1b6amDE9TIn63ODeHIi8kyhKbHNiXiAM1nraaPzPWhZ56itVjU+qcRzOsJo3bkWBl1+xCqjHdxF37tYcc9P+6ZrbslXqi5+NDrvxxtCIPM4xklIonqu+XRnSZnodK4kO3mplFbt+pk1mBBT2/rXeTxxRlvb1eG8DxkxYOJ2aWxFZJqnIAlBI9f04MOTOZlxV/JRqr62kF6eMhSGABc7A4u62TD7slSg3Rc2s3M+g6rOLTYybt7ILjEhJkpWiCbimxML6/I32mMVsgjOZ2CZS+qomGmaMtuh0wBw0y0NM4ejn2tEPOf0I/vCEPTwdkgxAaPKmNYvYxdjQJ6ccaIjZPMmO6srCAMwFp6OSSPrzWWmPCeP/KkHlDwNw2Zg7DannPNhPF/JD+1Y3ruh+WoiQVnYCGkc2mU+CwaAxtr9PbZLAdvaKcUF3XeN4KAIIEU60/K9uBo8rSs3Pne0HkwImRIxIybhh6XlgWkbCWSCTdE5PRIcFi9MN6XFGV/AS1z3e62kkppwwCdCGjVFRTIa9kwflm3DpHwwrjSU3tGyS3vL21vR3sr2QtoLbW9Ve6vXVVOJWpHr6gcbnjU5Af/g4smVM3vBNffTz16JnV4A+Svre2aCwv+Nkz5Q/jIxB96d2tDWBeoh6at2vQYqw/oSYOq/h6x/58y+kro3b853l6Devqa7o4T09i1CUcbhn7m0poTb652JnwF6r0TpKYg9kt1tH2w+X4P1xfqxNzwUobwn82cdFixZ+WEPbKY4uEwICfDwQ6Zgm4JtSGAMMWllMwcqc7K9q3r1zrkls/vBFo84tvIODijcg47e46Xj4VFsfBfQac1+H3G66GIOS+u8OHhRG+hP2afqmPjsWPIvNkwwHloYgt322GufBIn2S3JAshSp0mJtqZW3Z8oN07Id18Pi8AQiKQ9Zx5DnFRVVNXUNTS1tHd9mltmGLbDQI1KkSnPQIeecd8FFt/xEcbVKI2QwWWwOlydASIpmWGCOwYRhGAEYMggE0Jg3RJgwPH71Kz7RogkccpLJWxjkXGWtVbMKbayN3lXbZnLC2WUNxyXrOK7ZzHHL1gq5Jy7zeGRflhiXEznNN+kSNPHMxExiZjAz1YgHivYF8MeQUhdxUXCg5v9mAXXxGwGujR32O+I0TEwkR5NjnOKVyZmKkHO8ExA3Qi4Zn8B4EHKNzwmdPmu7xTfB8anu01j2U9sjExKaQG11/BOWYO1xmZgpCXX3zKSEJ/xNh3HTl9kwzU0vDIKD91WDqjIW0moOW7FLxYEO4MFDYYHVZYCD6mmz5g7ZIhiWbC+q1++XRq48CKRGEEwVqkRlKleVqlUrLThI7rcmkAgjhFkK5nJfTSCkPaclv/z+LDzwb2sIo+It8JiqUC9iFNCEwsIcfWqQWALIUhqUnxYClUvZilBo52MCmeSI4LGxL1X/9vuQKT8L2mPrc944Eb6w8u8FbDnzFgmDDkdFYCpXMZi0IAiVbqj4vhJwmPAQ5V0M3raFeh+OLD/yA+oOloGg1VTKq9nHHra34Igb4btwJsYyVjB8G20XWXLv/QKtMslkVWbhKxQUZXqttSzz+YIvBdVvWzVIqKLfgfq5drc8iFHlR5Ev92v5VbQ2vfkpF1Ggio/iZUvGGJMnfzecPUSXaWv5oHUYUQC9CCSLr0/ffr6q14qQGg17uVa/FlEVu+pLY/kwJi6O2oZjt51k3bJq26B5kFQ4ncvljkUl7J1O8QTS0g0/ChUEqYRzLkR1hZkevOaWrD5fkbHvghGmuho7JY/1LeCBEWEOqk6idT+hLHjx0iyD+gHp/31RnLM+PemdJNdwtTrTwztxCjYBSJBGOpnkUUhT2tCWdjc6IWDq4sb5Zp5kcLI8jQVsfm6Y3gdpcBB1UaeKNKrLjfl6TUEksHEsh2zordCAszy/uUhaxfvFmMRyop85c5p3GPhcFXg7mnCn6FYJ9IbY5fYIVLTFzgY7RmIStqIeN1gZ3UP0j26VAZask5PPpAYJFyD6P4vvLyAWMk2u5RXdcKrNVm80WQmxO1zBaFO+2NUHmOe3y+G5+mpMqg9pEFt8ufBKMwSAgcD+efq/tU1eRE6XbIxER615UcA/C5L685ovjneex/+4bF1irTA+2fR5ssx5caMcbZ9zHrXFhDVepA//q25PkvHpt8n0gK933Go+6ptHvrgdnkW2vsESoYNG5NrxPM4f7veXPtV/+A1y++Pmj33yP/771n7x+w9+Mb7351Gbv9qY+2zz9vXv//8rL10v5/xzQmVberLkcvsHFfz3VeF1jfoLjb2qibd1+g2Dfcvsv2nKb5nay3b3l23pWdt5y3m/aot+25XedLU/dZ03PelpT7nhZbUnb84NhJeCuYPb1T+MHpQnx1di7Urs/k6WnHGYnn30pa8V2ZHHZ2dPCnOno6tPx0uzyfJscnYmfzODdmfQayh+X55ni0EHOnRnST3MWe8TmoP48xPF2qhbQ90f17x3ad5PaVeD6qVXTHa+WvlaE9yS8No5ES5wGlGp9NVAf19mszWrMtTmbSkqZKdTXuPkPftHGSq1c9gJgvdk/spvv30Ojt++AykPMuDQ829DzqsPIenNQ7j4hgJPvvZA8joDTn8rnf/HIr5k2Je5nxIWhLTLY7QcnwVo7+N8qumuXaJ+zLXL1N+ErCvU70D2LepP4dbqT4t1jUVrF96c3g7tA5oRlwngsl6f42LgXjMdOxpqmDlxZoS0AyO3MCJpUBBY8fHAXJb17AgPHWt9cTlPSj3uY+baVKo7ZkbQmvTo8Wh2Mp40nYGrLOMMKymC+VUHhXUWN8R59smjnkkvmOsErsm4axJn7h8LRv5E1iNtWYlbmIcrQByOoOFCfYF17V883DNBtkRwj+ZAJ4AvHNVMGO9hf3gExLg7bj8uDYtZGs6dLhrSYv601oGZt0wxNyOz/wB85/Kzkjw4YmE4HjWlACqOaUj896mdORPMT3NgE5EyRENMfFaqEKA0xEOiYB8eY4Q/GnzuggBu3ohmqsWvbBNcOBW3uyZ9Fp/gKsGDTVOJDsyKSU1yBLFCAHkALheoINImxnyWT7P4Z77yL/oYDdyomgCIjrJquzkwkrGamSe5yrCEAsoZ5YTh36kIH6WObBInPCUoZdEBPBEkwYKEsaolKHVmT3YY4SISV4WOYSh5HJMUydiM7awMHLipw10cgg3LaXT9x4ewGVmHBtjhLgIMWQ9Y06kzAaQrgBUtg4Gn1n8hSn+Qj1tzQ649MqP0HUkBnAFg6ZPRWQUHacxzoszCvQy24Q3F/hIQzSGfrvOHmSPKWnExvZFBDNhnOihmPeQMLm2ioePz10czAzTQHmKLqDAWnhnHFTNS8AMJBGsC+9+eGGvM73W8D4sn7dV0luyLSnP4euWr7XHdtyYzCwauLQ9ezu2bcDmA7hQI5Li48bU3C7OhFtW00Oqs3hE4Ex9zy3922IqrHdHRHMvxnNBpOG1n5Kwpdru2HueJcwrSUXDn51pOVtpnqVMBD4CxUs5RHMNxZhkqqUvVj4LJWURWezRttwVnd186BHB9Eiyn63rf9f986e//8qe/bF6fu/a5C1+5cGL7/F45xwvx1d3tNZlO2W8Gfz96ZZrTh30c9w8ZeSTvMX/YI89lZ+0zYq2DluvXrEtOq+P+8cgq28JmcOBiSsKGrTEceRnP12QBwsw21zyLLBNjg40222J7xrIuS6JJfH7hoNPOuOSqLLfckyvPCwVKlanW4JPPmnVBpSAphjW+/9vvqSXa7XLPHTkyXfXZl8n9M89s86xWX/PEdF6/2nPFapf8KqJ/br6ouAKgQQeDgIQGCzYCclIWLHlw5sqNSIjppphqlmk5LMIav/ndalvN0emYQ4446agTTjkv0zX/k+GJh/7xSLoq79V466N3+VudQTr9BgLwfjBg8Cecw5gcx+MsExcIXcTnHDOXiV1h7QaZv1j5P4WbzF2ndIed2xxks3fXWPep5PD0nNozLv42joa7B5w85S2fj5de8fOavyITFJqo2CQlApUL9p8glSqEemOmD8LVmkErUr35vlioyQJf/aLFEu1+1WaxVtF6rdBjuW7rGfzhh1X6rDNkLb1YP20yYltKIM6OTIZdmQo7MwWW6rDSt2Jg9C+ueIZToGqVqFCLkk42qTRl/gNLIAO/O2ncHM7RHMuR3MjNrIGUzYKlRViQY4iAGH6QRN1eHzuQARxrpyIcgBccaYiwqmlrOqJFVisD0eVfcWQihjAww1lhPuGR2tlhAbiq1pyQsgHlfhS/RHwesRgAeFlAu0HBCwDKfw8gvR7E11r2zvstqn+t2faL6pWN05+wF4T2ObluiHzS1kSInMI6sulrgT9EEDHEu/NdaH35AESI9fHlbS+YFVqSj0pg5SDNHQc7MnPxvnQdB22WvESehNVl00n++lVvH/FkHGP8EmqBRie2CKTjPKIMwdLkdiRWvEotqolUECV3m9LQyjVp0oYI/aSDv1oUZTE7auo0FQyKCFcpMdUks0Qxn44KiRqmJcMcM/muU+S5NSMX8NAJE9lA4RuqGxEh0kpv03PMKJyzwf5oLGUc7PlBIK1o0o/IYY61Kt8iSJ0u1haC5U50UmAqTZwQ02kZGHbNjgis5E3KUpGq6O0AotfoW2ZIOGldvGgQjEzoT3lcS2g00YaIs60BIuo3udRmbjFYGbnZt0sFpL/3o5ExqmRI+SZ+abeezyd5O88EbAOBiFu61Eilw+K5oj0atk/q0FPIJVQQ78TUTHilhVfdo2frBL3OCOyIM5TIC7821+uFE6pFNU3jm0Zi1+jCU0e1bFGxf+oisV9nZ25phX3uuctkyEppMVSYa1SsPk4NxILh7D4cmRJTIB/H4PVPuRiLGMtCSrwdQBqOAIYa6XpBJwf0k4x359Rbpg6gYsQBcvQQi9bSdSKUJVzRKYQ4Kb3DTskM9DSRRnqsg0alWZ62kIqDQHqAxrtgJYOFSJ0lXXKKKglUNZjTws61fKdNG1b0NXeAq81aVHpOvKo7CSEXajCnJ0BFRR6xLBIBEVzgslGSK74ZUjT34uf706ZHuvFHUtmUJqWyGkK1Pb3XcXToJ3pyirKp/5cgGBP9Yy6Y2spQLjcw9jqebNkBQZ3Lt/DIJBrQZdpHQaCZxMst5iNroq95JOpQlSlM13a/ICe+oj62glssTcPdLn1bTMVTGMM9asxZ3ksO6SA8eVBCfzMgjREqvHgEBfvFZz3S3ZCdX/FqJpNaTxXNfsCbgg0Cm9fGSrzIGAIdf1QJJysS/zrh1AS5ove3/17G5dBE8UiNCL5TvoH+FJn50CuIv0cznYcvL1VvWlPt+OPT9NvY2HnUt/+tQBBHblUrIBQpr0IXDDHIYaRm/gUJZaC/W6O9m299rrdBvi0f7DXv8HZJMVZ4awBr568HB9mzLs6VhQ73YQfWTqeOA86c8B7PbQiX/KuUm0ywTWfV9E7Wg7XuYb2UOnZowum9NGcp3ZIAYXB8DEb1TfAwf/nfif4ZFRP1pSBRjYElCP11ImzPngO1Lph7zg25IQj9tXCpkFx8A2VjMw6u+IEkr/rKYIel6eyW5C+7TbqyeOi2bcafWaFcEmnGI/A7RvOd1jqWyorIQbXCiVsWzVU6wiC56ESDUBlc9EAdX9Fsd2vCt/pW1JKoDlPArHkymB+YFyI0TIoPHFJHJD0hv8chyOzPZzkoZNcNNuTwV78PUkWTYrYXrXnVHvohM7v4v8Q3dov1j44qGMSRHsms2m6uyrHFNqjMzTM+0nX1yEXmBtYaoHquZZHW2ZE+L+bMAn/bKJb/mI0jDGZdHS7LgECH/hZoK1JTBAR2CM+egVFtqZ5GY6WjsKF3xgQBubWfTVwWShIhU+Gv5LykFM2CfZ8SutQdLS6SSa2o5HIBJz3WomZBI2bPTyaeUNCngM2AxIuqj8A8JDX39ILLofSQ0qYeNmwUH5DygGgruUmKr+0bwoOUZucV30K9furK7mI2gffT+g7eebauYe4jSb0iVMmXBilCrr1K5MwNXMsRMlR8HPpV8EXosaMgIKOsTY8vTFZTgksOvAypKQECaokNiBi7RayFe9D/nfl1/FHVXFDDglBNstoyP811iY/zbXBa4Jz+tv9eVt83gEUjDScFwaA/9DdHugPuAr9cK986PjtmX0xlyevKvm1/CxjFQTRLmwhBUTgEVilC0IpcatmQGZvlcJsrgoQCXaTOZqe3eEKGaX7ttiPrb3ESGvjPlQ+ninabtgi9KlySVtJhQt/jlOb0iCaLfVuFVoe1xhbnM87Wyuob33sYO8d98A/tWmp5Ub4GlZ54/7jjDoqyOc9p74WL0Gfx910gJ/5HYyTlBF5FVHbkUVG3DkRLghnBQMPU/BKiGCS/gw1RBIP6oLIvATFVm7UT+PFsaWWQjtZbSrBiwShcOh86TqXs1UtbHivZs2WZzVZna+xNd4QeV/6bv3HWkFsg9FCVZcn5MZjFW/rZ9141Xv1Yt6LZKdeomHuxX4yMyM8e7qm3+pG4rosfvZEXnnTwqpf4RgKGRsFVK+sOII+FTtCrstJcKRG9FOBwoW8LUJ9pQg+b6hx35yf5hfs0PgKRrmzC7cqctDGPn82p7amq4Pd5csR+nDhyzwr5ugNfXNKbok2WX1PNl7o1Xpg0tqpsCz4jm4Tj91GCWEhdOesGT2f4VB3Zc4K7g5nYswOWN1g0vDTcnRfPgwrp5ouHK6RcA5JNznIrE+pA7vpeodI8BefB7BqC8fqvK23YQV6xc+PSX7Yld1V6oa25CHomR2Lfi5qls/Jtmy+NWrfdHMR2uaGRcs8lwC8H3HgNuDyt7pc7oHc6x9wJzbyKnmsGf12WvPbqkQ8B89vgly46QI+kFO681o6vlEuID6KgzpOyo0HsI+QPbfkYYBRzHojQw2vgK7dI1ETfGMKC2mCRZdQfXb8GlDYoWCpHKsroSfPbwhg/cmH72MSBIx1j2+xaQZEt+x29SnWR/TZ+eTm10jil2z2Z6RQ6XRTUSRe1Q32lqrV56JGgZRnDo5TwcyKJEAu0jat0qxPbGjBcdTlk/eg7/Lr+LX4Tmrwf7HBFat1LgvTxQBoldCKwBqmTPmN88Qe1pKCkfTo04NsB8i4DvUplQOVFjSV/l8DmV387UW9BuYlPVv+pKvvcLB3iRnPy2h3bUelX7dOiyFCj9NhKgooAx0RzmK4hrvgpusR7t3LzuxLkW859AeSfR1s+NtDvuFafYIhmkMN2LNFHZAwvknIO0zh4nPeMGFc2lnUde2mu8ym2etmdo2vlpezIh7qabnhhsEMtd/ylMSHvnd3dywSn54T5kdAQg0zAYsFe8iUyv9xaeFFCIbk9L+jd4QnM+A5Fh1stnm8ldXhc89VudlI1PS+sbKXfhDCTkcyU4rVxasfh4jN6TFPR0XS9s9Kc8RaAeRA7ePNnUUQt3lL99eWUwqJrIxvhW2vEPEug71oquJw3LLr1uQY5aSc12sGkawBKzKu2l7tL9JD8qQJz3LVbm+c0vsuvJk30zqJHG4nIvWjeSxo8O6nnKkhi9Rr6Vbr3BpJGHuoOqxnFStBPjtobrAbrY1JkKA6hOrkjaMKekggr7HJDR/uuKB8rBi2+Tr7PV9dNc8z+ul2DqeEUQDWpk1VTRpyFOIxKuopJSr0vyp/4DXTAzgzbF/T5SNZCChyH2FZ7jvzlllmEGOutraTz1PUS6urDTPjs+Qx68fAwp5sdX6L1dhMosqw+kH0+5HS3kYJWnHlNb8JtbOwCz/bQrhSO5tcf8uZmGpfL4waPF4muEAPSr9lzsruLe4/Tt50tdgz0eyEutwKQb675+8qjIiosJYytGlJXzQY0qQvqSdBKN0IMmjEmcuZ1icJB7cciiQvO6WdXPic59P/i+wazYxgeOIc1nc1NSYRBftVbs7F3NBWrXnJ9ln4xOWMVhq99FvmUG8r7ZaBp0wjeZL3ai6+bFwQ9i5XIDuliTi4dd+EjQtkUSi47Comtl9N08as4Yx8ui4+G4Lcc7Whj0e2D7tkWwbSJsfwMH63DQ+Ur/BTBCtG27rO6mNcyL1n59CjtCPJgaZYutAO6Im7J2aFzhOXeCeRC8ssO18oehU7eSkg221qqz4Kydh6HbPHga4nRq30qVtwHZqhn433tNnlKLqZf65DkH2pFgpERMMo4Pozw1Gu4Uo+cE0be4lNrJUeT4ZxegvxDTKQFbkaZGJf00qBEsP29ArnlY0nN1mgNdm6+lYqm0+ts44Z98muFEOuKwUkDK8izLRugLUBYODhGHAHKE7wq7jBPRhrYVnP608+bct+Nbnv9cyCLz/iZ/COsJ5tPWCewQxYwdNcLPF6U8BE/ovK23x8fKoECF9Q1/V8Smz5AV010QyZmP/0iYwrchGC2BCc11AWferZ8D7Og5xXAlLaJ9Vnnh9gm7FfO7J7NU/WN76rG59FBq4ZmaWTy/SqVPrAQdsUmZnhEYoL3rRhG8UbhVMP4TTKx8mjDseJBwqUdWN5rypfAApZrQJJqEY4FPNKRbG5I5pS0EPzyUYf7g5feIoqiNL2JmparKBmDKUmRk/+c1SFLdPo5LSjQqqnzzBfFsrxFfj9vJJoZEHlezLBfkIXJa/CNKhU+/XSILHs5CYTuaUj6WyFj8VbNiaLvuq84Li6GiklO1ylNQ3F6sfhxM3u8CLawvGPytpx81OuRL25tGZN5ZXl8SLbB5vz+QmA9WZ6mWy30tFzKzNhtGaaUaUOkviTCbnz5hxwDKy23CXqjoV4u4Gi6Tsm6966WVXyvCJQ1xf5vVqieKK678sw3x84lZztjZv0zK+9/uhjBw/Q+NT11zWL3Uf++JaQFv6EPjOST+a4xISn4fpgMJmqmzO/uXhOc+G73fGV7wGreqfsSos4isFK4M5RRoveXBft0zdj54ClFyZP500SI6bK1FfbPz68w/5DdXmEuW5Ujvrv4cru0d5TpyeZSd0mIe7HrVNsLzD3eqVE3bFo5Ffz/NsOP3/vhNbmnzFOanzTF5JNjq6ldBXL8Uz2TU6Vtiq6Cz6U8X4QNlrLcw7JMi3jU7w/UaVTc+yhn9flQzsxVlETpOislo1AYNWqyxHL0FnJGqSBnlfJmFgwqzns/sfDtr1VydcybPl8UzfBG/H7honR2kSjAK/pOIIqI931F0bNNKlzjmhBZ+sj1Waok+SdiGrRq8KpvhnJabVhkRq06AOnfh331OSLx2Vew++w6Z9GBNEdrRvWIq/99M5tfV5ZOqqckJHSNf+lo1bC1ebUmb1Bpcm1q3avTpAc03ah3Ykd7zuC/30CkTt5D3w1ULFUL3q+97ooKbSmZnvGVClv32vJ2ITwdoMbQVg6b5jBKEziJPIW1yQsetxB3lMJ8ogIP/6uivzAjRjtwg2bR5WZJwZVypgv2hcocWG2jk6QfMFEjGzF3R87TmR83uXFvwe+3VnH+8DDkHnyntSTWBTLQO3378mxWPxtOn+y8Eqf+hIeFXyU6HEKaTSXTJHJScCn6dvFe8b0o2KxOQ9KvincrmkULLbI7hwP7u16WCIJ+gUAcFHhS8nJhf6BAi5/YwYEijkkqJjx/7R2TzMf7PrrBr4PVVOKG5m063/ZGof8IgFAyMfTS9lfJXx8KrSv87bu4ZftC9AS4/ePE7KVHmrcMtXNeP896Sr1AkxvQPHHz1emPu/0S8eqBJQf7f5zwHD8yduAAgGhV8MXLz8kwjyyoGDb7P+L9ZTV53mIvAoSlLZi1o1/JRt8UD1dtqbK0A+2sNfCflxTv+1ch/ti+GuQ18ios9FRXTZx+eTX6su2Hrkvn6UVZyzJ1OgxD/oBxsNtma7Ag2dMMhWVFaHHB3LR53IqsaBI4eKygVMIKOCfg23mcRMoKfjcDX5VLAky+Xcj+6WQCpv79Zykp8iRFbGVS/WqZKBjlyZhmdE7knmuheurpoQGzZX5AR283u9MsqQXMCNT1uSpjhKtTH5ghgiE0zYjifMsxt1okAfysirY64oVhBNdOfdtsft3M9SAaBK5661HaAtDIopjheW/8yZHCL4XAHTvG/DnJMdNmGAwE9EMz7bEs38Fv0BSCkiDQSJUqzU0Ag+Xqc5iHfD6onxWXvU/5idJ2Cz4HI3TzOSGJhBf0CPhY8t+uwkX731wVoLCcvXbTYCBgHOyxO5hO1JZSzKfNhfOFBTDUA4cVCU8KHAJWWCZTqoUCepUCAt3W4zANeOT0ZpMr2sAX+znS4EsEPMydWeOnGxp8e9qU/pBiOm6hK6Zf3ON0NLMtPKZPJGB6kdhIXPxCUUr1w5TkUYhxHa1tPanW1IseATNnpCHpeFyl86ZlhYat9nl+PbPd7m5lqSUJhtFCyUyt3IMIzXAbJ3ex6MtT8IIRjuLLMBLnPCvVCwPjRfKdLJ4hJpKF35gg1cdrqyAr562FvJ5/pbyrfHE4j2mzMfmkeZMo/vdv8uAffGvqlEIxLS80K5uBuEXZTcHSA/r4KbzCRaXbpO0v+YshKsfTb7cMBgLmQb8oXISF95pnCxJDhRsGWovN3EZRq0UeXkNAKmUH3TyR0M2XgERCv3gCzuaCBbthS4DG1gb4zGaXsaDiDWJMhDqTF6OXQDGgMjINSX8czFMyxS1ApSNkERFvIX3pwJ69V0BZAcPPZD/KhBToEq4vyJl8zp5dOC0NeBcjePF/k3vu3TncCDlfOH//9cVwM2iApy9Mbr8HGTgNgeagf+RXW/m3DMDdjwUIdmTvj61U17Hle9/A27nFXs6AgPYikWfBT2z7u+WlInEWVuMVMHIuTVHGK35Hw5WKtFh1UdEw/wcy7i+hFqMFTm6hy6gDThcw/Kqt5QlSgR7h8ukmFIW5Mal1roTlm2+3DQYCgfoGfF6a68kKXPyGYOkkTbt4AoGboFJqb0pBp61J8Ha9WfjfXb7BJF22kjjRpi6QNllUEaJQlqKbLNTM1MrnJoXaPuDQC0YCkza+GmZskLDCIYEOZo65Vto7GF2eIThUhT8KNlWcKLofy/Hxyur5d7JzgxQOltQMBPz6QTMbP0Y70f1k81YRX7IaAhIJy48pCpeShoCnZdrrqwPHCVmSaXZSWzU3l8Dp736BoR4kTEiqo8duHAwEDIPddjvTjl5eivl0eeFqqRB12wJSKY4RPkuR0B/VwMktvvjEiz4rlV57YQzTc/h0FXayNYingFvl5uk8rk3zmZ3Aq7ucO16NETz+DOopF13x6/cW5NMsK5xJd9Z/4VIbKR/8ZApH9hyrhrz0xMsHkDgjgSr+k8gT22NM8CJL6CA9K3/5HIovt8iYvtct5Gum97ec+rGGvlysMvuMt3J/2+XT82qbLskSOgTYjVdumM74/ybKw9FJmlOKg09mx7Ng+anCxnPb8/48UH1IQ9Knvtn/vvMwB2EJN2uyFlh8nLmNif+LbMBpC9BCN/bwSh8F/PMDpOfpZayd6zsvQ8DZg5ACWJSWWyHWr5Q8O7KsuB/iWO9rHXeDF7O+/7XecvSlb6Z8g6v/CKp1rn/77REfx8jpQfB0y/R/QIgWmP/8YtfXlsf6r+SXDQ5+BUleAOIFVdMh1alF0Yq8FJ4CixZwLwpjzMn+2iUyaBNMgVfRdTeqHYUdSbh6Q1no8RglISt/wTjnwAPItzkDWQeaO+cG8oYIU1+7My6Fin7ESOThjFBV//ZXtDvl0fYrhKneGok8mhGpdPC+6rrZcHfvwqRXoHR3sj0p9mclCIqLZdC6WRRE7ZvY9fivduIxO77G47/egcHt/BqsSWFuIXglfKrjcoNIatZfsmTVWdcFwiVxiRkxjYPn91Nrz5SjSTfPwL5Uno3FsvP4LKetgcezsxucPB7L7mBx7fALU9HYaRfh8C+nYdFTLwA+K9iX0D3T06N7pi8RDM6m1I2BnCuwbMGCoLnIj8Hga6HSs9yJy55skz72nbDoL4KsIvTFH8hfa0SQVl0i42f9cGaOpNwabuGoNI1CSVyFfDqMuPbJld26ZBHcK3d3WQSBiHRJlQxPPahjMo9m6LX2bcvx/q9uRLDz6xXn/z+4xQ7hekkrSH6e1dg5UwdaPB+5gNIcarvFS8Wfj5wCYGpoj96tMf9mozc0mKgzGSz/58x62J+tSi+LNZiXm0k/rNr8124LY16tLlhspu5ZRoD1TNKMJlpKjq0yEwKc5MfpzdNVM49/xm8kBnuRHfxXBYsI6ha9uqD3aPtnWGxtzLcpZg6dajxGb/jXwGRTzV+CXpt5r7XmD0CtiLmAhJk65YZGJXEqD14V3bzqi2tSmTrWKtHpoJjLUNcO7dlJ+m6KgY5XVZzlTpmpjb6LSCTX7aHTn6wjE4jbaFoS8wwWe5ZFIrHO8oeZM0xwXvXxidIwfg8piFM1a1RtGoeht9tkEyeoJiM9KkRvQtjp6YnwHluc+RmbziS8xaT1QRqolf3gKItrFTDDMjkjYuXzeBY+PSKXMcJWAdsFv1pCFntJpC6xuBEsQHUhIsWUUykz9Io6YGLaW1vHNwtra+pqa5d5E1eOSvHk8lN43GeD1WajcosFvMCqL+q/mcqpqMVx0bDLGOjFw872BH3UenKqqTV02vz3FOl2IZXxKph62mf1vUj+c7Vwy3u8Ok/Hm1trrC9/aAZbmOgjetd1H4zgQyP+x9QeW8tEPPe+7YUXqoZ/vlVIIkAPkZhpCxG8zDDYsk4tNWUUcUg24rQTlfXER+Wb/7zEoOD24hnsZwLwmyjEawj0T3DUTyDKGm949ZD162eX0cF+kv6KEI/rDrDPorB46AwqZQiKr71+TFEB7cXhha/okVAErAKJugdDQBHPwI7W1h6DwV+qqz0KNjOkdMKn8WlXZB8usJ+qhkNDTQdJr8tSkXIXC2DVE23nJsAskiynkVPEr88qkMjNUg/VV2z4Q3yiGoXDole1kgkKw78g/r27YumUMY29y66fMl6xZDrpPs8mX6VIu/xe/0y2avrXH7xpFeNvpCgst/xZt55tmus0Gdok6pSSvBdp5iyoSfVsYOYvtmvACXo5i7vf08/56Azd5wzG5z4G3XcOPLV9Wt+UDhvN2COD3WLNBZspTXjKFs67c+mVV/bIA+jZJOjZPpHW7B27I5bIf7tpZQNvR8wRUJuEfsvYhj5kBK+sRf3GHHImMYG0s4PUMVd3t21qc+Tv5ctd9Tv9gPxkwLPot1UrR867cWa7vfPtvr5A2SJwP9l76YLsykBvUbmN8GGADZr8xMafOV7ez9WaaDonlmqF1Vr3VIsbSlaTUg+hlPRRRFXS1CCq3gsaioqP8uGI/49XDkOpZmkg8HywJLAz8cfW7AAwPf87dyWDYMUn3AcbyJjQDNHX2Ry+FhoZD12ConBAVbc7ObpUwu6YtJ5iCnZ4PPVR6ZPnrsftrHi0goLHr3x9ZcngnxOSkv5ACQRRMjdYAmhPfn6d1SzH1P6PtVx6vLZ2XYnDsQnqi3hclHXrf0pMrWKdGbJvhHp8rtSySC+IwJN/JVZIW1rE4+E54ZMbRt+09gQXcRsjwj67lTFoa8rI5VTnd8TqXO25m2qThczimHn0kFxAbjYEEiIZEXqBOoje0S6WULY3QgkKuh3eKPEYOucrYx0vKvu79FvbbIxOl2cmwy6wQL6N0Mx7IgRHJYFHuco1W8gqCEZqQTPv0JMCjhEYFrf8uTt/5bcNdpREGszwdDwfacVpn4g3vYG4IYJFLIkt+HnFlo/XbN1Q7pittea1gfjsCMHg/V9nVLAXualSnpvyGiO1NDPMKmgjfnUzAdxS91HkUZkwozUpmvNSa+xU16MP2fcqYN73iuSL5jrkjYYR+ujY0f95jKf5brSIbqrNz1CaSpZ9h2YPUGqhimMZjBfu9LFIAlOYVJzGCCKcrB0ivzjNbhAvodaq6jvmUG0wi1fFYVl9DYpyWyuNB0NFdzVhXBbmXr6E509xwTK6Z0Sey8lHPJ5AiY3IPW601n1ozVU8qm2RKbNaFRd5i0JLMSHeobl5fxzj0teXUenlT9ORf40qPZ9b4FK3poPj9XI6NFpOu9fXwdZohBqNfq0mpyVaLg9KMWNBo2s3CKih62GKUBDiN6hBQYK+z3nAd7O5Lh6PHm4OX+Dh0IvMww5waW0+zqzDv3eTx0mk7UQHqjByS1TbBIHy6uRM0Dq3aNtwW3m6VDzFCJM39LV58c8qgTzoDe7Gu+vdoPwY185i2Thclt3G4g0S/ByOmttZHDNSkUChEnIk8iqj/eID5vwXcy8Ce8m63LoWwtrcWrDz/d0Vd39ARhojYOuLulzdR3sjyohizeGbAqDRdYh8XI5PLOEGvDyRyM/nBcQirt/P/fyFVDp19Dba7sTgXA40SuHCYR1yaejEWt5mxZg5Q690nq8r/1xnU665ZV9uBkDsFAUFgpBYHKhLooiEjKjMaabd1piz252Hco02m3bXfot2OLFYjfwOl3U6HbvnnYykz9pyHXUbULHioxa+Zelq5Q5ok4IfU8VC8/Wc4Wl+EpZIclYET7eQXmS+8HFVP58Du1muIUmqSTQW8olGGlsGpU78oLVbGB5Zh5cm6EYbpUmlpbTobQmaHJ4wVIgia6KDxy81rS/Jrt8wfAsDsvC21A27NOccvooTfv/Jw6+ZaiyKfF5us7RyCy7F79IVSPriewwizLntyXorgVCGONOBNNfG31IpqkjuGj/TXmhGifB394Y9QOB635AYr8XxuxKxTbHlo+TtVHxrCcrqu0yAWIsZaw4PFzXgdqb/TQte/23Nb0CkT/2cAiMzs433s5kmk9rYmH0NiN6l/0z//27dp7i6OvwnQj6BxiGf1uZfUC36FH1aYS3uUyCalv4s/emp1Gcp0IsL3B0fWoz+yCh+FAJb8I6qeHxTACLL9K/pX/CZXzPUtePFcdD2uXpi3/kvnC6X1fFwbqvepYFcvFqX8XnlmbJaNcxVyt7EA6Vb3+Ocz6mJALfhs4481+DsLWXipypBIH1nTiBY+JBqTpGbCYIcNNc389AflynwNVeDXd+BxZUThXMTZCfPKmREFQpG3Cbk0YnEFTJmzCZiu+HXSqnUSdcQ8P88Vnr/v20bOyViRuVMNG/muDLT/5kh7k/6CcKKcu9o7M1GbnUx2WPKKOLapOpEUg7ueo0Rxw+uyg/flBPe/NClH5Js5YuS0Pq47nTICzX35I0z5MwbNNL0GNA+P39+TB9en1F55W/4MOJwCgqVCC3l6IV0pBj5TrGiiiJOTCoDXmCOCvb1xh89gkudhCeMEgq7jluW60suXPywybULq9tgNnEtpfAy3SJ4bNdN4XbSMrTeuPylGlPD0j1ZY2jNMDi0tG6mz9cC8DdLGld5lVU9DI3IFK3/8b397uWd50bOV0wtHIQdqEao8eSz1Pr6B98oHwMfNRUXNOwYdgaFRnOEoXZy+kPrh6cle5oL7jbicL/j8D89OALuJ/zZxX0Lf68efhYOPwmrfw/wVsH2XSNxy6BaraW8Ru0QnVwM+LIqnuaQqT72B4A34S2wyeceKbSWKg06n6i/GZiR6MF5QFln/7wv9EX/5PGE5rC9cXUDfSIA/2exNBbm+OqNbw28MfJvZcU7szbg4KgkePfPxrlkn+rPowxKSBXxiaqzjlkatg1NpGKYg2YIuPsuHvsjDp1c/+1g2TvYN+tqqNXr6CV7vn8GtOip9Xg0kvpV+Cd9TUHlyo2HjvbyU9cvJhTuIhsCd4sZQaDvrFuYqo6C5/qKbB3g9zp6/nhP8+gyh4fc9W0EC/vMQ3nXw8y83IgHub5J83Iu6TVpuR7/OB+yhcYTzRt5ACtceD+ffi5q9VTkQAWMa1DDLDgP7az61UyvAR/9s70juFJPeEjBpSy4e7PBTPtgzFW5/Ssi8avtHp/9vYlWMNXHHR/aKn97XUH8+RzSh0mz/hHRvuQZ5362Dike+fdAz8I1MZ0lP14j136UziabvPqEIoG7L4ExRPgd24exvxM+5fc0hvwKBjt61iAXgZVCPnZMnVcBLa33yW1qLnwB84uXy6v+5nvxsz8GU+bWe6ZtAN796xf+mZ7jyZEGWzlHLnVf+GLyat/cf2w6D7AEBBCod8NO+tci3WvIdo56JsMKFf4jNBqa5SINid4IzZ1SL1cbHg068iswYu/V1TlsurTpsAY/cBCA6ADJi96ZO+mfjQ+S7llkOye7QD19IFKxlbKykNW29RZL7wLpnC9WuTgkmy4zRu1XaMdpvNJYRkW9iO2k/zfS/Yts52QXqOcbMEQN/DAaDhijlwZ1T5kfH2HxrfC1vXfBN/8fB3EzvkLN5pclGHkMqCYyTYA45c0zfFZGJxHm9nLN1Tvq6hzpbufdHpLc7151UynRSGFeWWLCPjT4pFHDo8OisJiHocEXFBjxQ7rnc8CxbGfwLig0AniMKReHkxgViPeAdO8m292LnuWJ7nfZkoqWBnijixstxI+wpTAxZyfdc9n2kXJ7uAo5yDW7qDVtO9GmG5Bs3Uo5ffaXwu9u6LHUeGZ2i7v3nP7rFYivQbZzsgvUUw8rVOxZaDTKG1dvZGNqoXiIgy/K++y8mlfxQiprIWq5sqD7iQaq6Q2+lnCGypvhb3gjr1IlCsKlLpvWP7zCVZGkc414NX/Dq3ghL6GyBK99wa0X1UPAq3g9SnBvRHffOHnwPFR5tBfgkq5OV6UL0yXDZdFahc79TV7EvNRG+WRKxf6X0S/hsdpoT/hXvz6JF7ahGgXXvedVsJ/81/HB3GjDXqgOsaw8X3btLx++l7PfshvK9nDqTQPU0JKtHSarK2aqO8CrTGGtMg1QZSdSG/a1HD6/KP+T+BvbsDs0k/gd/A01/g+yCrYhQtfJf6tiQI3PAtvwHL5TeTu8mlfxQiqrRpVtrWhR7iy8yHzvvPpa54cxVsVZUC/KG4FX6cLt4FY1wN+okmVoLJQ/Jv2rv7EtSZthJotsx6t5FS+ksv8gp82uFqfTcmGKLKAWQqrOxatMfUW3zk2ynoRk5SAPyTKzcO4QIlnpsvcmVPHpgphLlFdXTVj3+Fwo4BU1KfrHb193OoEoCJzBB7torhx2w+7YA6u1cb7qCV5qGmimTYtsmkrxwqbpNs2yabZNc22aaddMfB2+HV+Fr8PX4OvxDfgmfN241xkTZwyt4ZC5LwMw7CglAFP1kqluuXQP1/0xyy2vUy9YN3UZFAYdLUeX/wc8RkhhgaSmOW11DgCL02JrZnt0rTlPGthY0LguqmMXxJsQllE62gqUiWO2462qE8c4EVfcPmpsArWaCGY/m0TFHLjnckACQvWLx/7JSAn/10bY44CilmtnT3krBS64KadpKT6emYanMdPYaTVVnn1hTrNnQM90McVI4XyIAzyY1ClBdlAbQR2jhcLoAfS1JdCA9/aXtxMFqLVQtVAbq8K2A06K2j4b7xJgyWQwybjrtCPTezHNSxlJRTFUW0+kJx91FB2dLe/29ifo8bvbsyvLDJqdI4zd774V8WP0YZM8kz93+MafV6v+adG+5m//4tMwKE4Utf9i47l/suXRV31gKgBXJGCr8D4BoBjY1XN+xYk4frSdIRS1ku3Tf6rBu4ybuG99k2pEgj2I3dKXvhaP5E7RoNGzpXgQHQVfKm0RHU7Ee3B8fTvxeRRF2idYjXRbjUsExCOumFurSZHPl4zhrV+u1dhKgOrnPE5k4wXLF9cK5CN8HkWR9olXI4D+l84m6q1vpMZ4c/sE2RetQJtUkApOWJcD0++f8+qeUNMj8lrINPIOJ+L40XY6fANHuW4S3VQ/6YUoDcm8Rsm3JDrYg9gtLQTEq1w/ZQesfAvZUbNWw3BXuqgNPTLncSKOH20n8A0chXdlbiIF7pWWJAnY4Vqv8/nsTv7S1JJIeAFFqJkHKcZMRloNP6CqVN85zq6TuAfOzhO/e2v6z4D5Vj5Alrq8GoiL95gorMhHU2m2JdrA2sEs2UGneQzP3n6LbqOGCEHFvX0aUpTFjWsnKj2jJpC1OmA3SX2vq8I7amgzTbMbnr399ejsQ4yGx0LFPPMG9m9Y/rQPrdJJEA4sE/8fAeDDwaPeAZXgskmgAn23qKkeAsb5eRRCDRfhlcGDsJ6QtlTupG+AVUSt20c+8C5V3M7oy1ZpVXXCm1fXNiO3mM1nmrxVJc8SUSwA1nk1OHhUcad1rAZiKnVNSoJ11k4WyN5+i84+xGi8GFyhdvZo66HhkUt11JsnWq/9XRP8N/6b+Vvl+Q5L4B9Tq7XZWduNDE8O11az4cHefovOPkQ9PGsr5vlUVS6H3cp1IgYuBdOhReYNUC/5fONkUAPdb16iiM6Ig2BPSAt8r89J/Wq3fk1HoxEhqLi3T76ZVHPDgp3ItyDD7XcWnX2U94+DC3CZWJPysT93T1hDFHnammGbjc02CVbrrLr2wkQKkW+fRMjitr2VOMlRUyp/8dWasa5xOZWZJ516u0XtBLvtF0c3ecUYj3Pe4+OlPqpEngXx913c8ruSeoVjlmi8r/El1dA8LmYW7ZuosyjiPm0hWZzRYrwSY301nDM/shYaWsRrI0knAyW5SwaL5DoZNoVChiC5TqaM5AoZILlGhkdyiwxGckkfDnCFuqs3sJ/6qnqP9huIlB5NGVvvUUmYOhO0NYN1d9hvxEhO6XECvSjpYyalC+HezdXOtNAZzA59B1so3h+5QfYTN7x0ZX5C9+hJhSL14Zb6OD1ihWFZuoXirbEoto9q7yDp/kEE2N2d91oy1l6k0AORzlDPEwSW5av3TGiwzUpedVflo+70GyI4E2KjNpL3HqCRpmi3tTYU+JFSk6SjVBRr6FH7PP3jpSem2i/n8jiaXaP536SIrcVJo2ZRFbJV5LTDeHACTlZUWqdq/CXVnE3VOVpLUhyBX1qc29pJ7MTSWsH5PpulpCLqdjJnwHzg2kqnD4BuWHyLKzVaQ0a9B3meyVcRwfdHgXWS3F75TEMN3Nh8Hg54idsfBprK/5VmnFhJLrqv2Cf6cJEy21qCHeil5rbEPtuPWTIfu1ZnWHbLb81exbVoPb7urgLvo9d3yI5nxxu/3f95waP7XBy9yLioCXpCGsPq5HWaeWo/LTg9drp7eh1TnSefN57HzxnnZ+fqWEccsTwvOXhJdwo+Iz2L3Ya9pKLi7OdXbqhMMV42PjSWnd06ezj7T0yZsjn5I9DajW+uqtq4szFbEOmTm1ubh4sMEzILLBRG7Fu131L7KeufW4fLSM3iutyLdV9V94N1/6z4Zn69/ovr/3vJvNARvgH2b0qK7b2wd2Dfw+vhbLgJnoTPgz8K3wE/AD8BfwN+Fv4p/CL8JmISohKRRfQjJyGxSAnSg2xDDiE3Incj30Z+j/oDPYL+C1OBoWBUmBBmOuYf7B7sO7gs7iLu4YKCF+Hd+Db8MP4x/F7CIOEr4qPE3cS3id8T/yHFSe+QvieTyGpymNxJHiVvIR8kv0f+jXyfgqIIKWsoZyg/U2FUDrWDOkJ9grqPepr6Mw1CO0xH0YV0B72ZPpe+hlHK6GesZGxl7GJMMN5nfMe4xuxkDrJmsm41jLCr2Xn2MPtR9i5OJ2eUs4HzMucY5zR3hPsM90Puee59Xh2vj7eC9xzvJO8z3lV+KR/Dl/A9/Db+av4n/MsCnmC+YJ1gu+B1wR1hjZAlNApzwjuiGhFLZBQlRb2iZaJnRSdEn4qvSkolGIlY4pZkJP2S9ZIdkrcl30n+lHZKv5IZZfNkN+UD8l0KuuKM4h/lN6oe1VLV5+pK9Vz1dY1Es1+r107XkXT7dcd0r+re0X2gO6f7VveL7rLud90t3f/6yfpKfZ0erSfpmXq+XqbX6i16tz6kT+qb9R36mfp+/ZB+VL9Zf0j/of7ibMoN/T9n28AxjBk2G44YPjFyjctMKNN20z7Tz2adecj8pPmk+Q2BM/TLpfGPpdqCtEgsPkubZcAyYtlmed5ywvKxdZJVbT1l09vabSvgv+9P2Q7aTtu+td20T7Hj7BL7Cvuv9nuOSQ6hI+MYdTztOOZ43fGR4wunw5Vzs9wFz4BX75viy/uO+z70XfZD/Dx/OoAMMAMTQWdoWmhreCj8Vvi7yNQIJRKMfBr5J0qJBqMD0esxSEwWeyrem9ifuJs0Jz9JTUvpUyfSsPRQem36dPrb9N1GVGO68ZHGbzOTMvzMjMxnWXn216ZwU3vTcNO6pommi82a5nXNv7YYspvfllxJDp7z5lpyi3JP5X62bDS79cGtsa3Pt1m3TWtb3fYuxjp/t13QvqV9Wfvl9tz2kt/qf/u+anS8sGNngSjcXHA2Qu3aIUgYIOX6OPQ6gCOMbtysgBdg5zbj364vqS89C3XXX5M4ThCocnJhcA6UGbY89+2guvOCWz0559GC4gPvudSR879FhGZZ1QSi2ayenFS+daPinoIblY5L/evCFtX0jVDQ6/HHgPKG9sMYP8Fc9X/fv2FEKUEZblx5z50pY8A+58Ad2b1xqUXm1JGvQxasB9ZtXQ5PXymPNJSAABJjKLENlPn5u10LbqRbgD4ia90aN05NrPX2w2+4PQarwSqZOyGK9hitr9bt9nyZq1bohHXWQhlqtLsPAHyex2azybLTyqnqDmmr7VB0ArSoSk7lp8VRxnu9HcEhPFG32JfY8pzjymUUJTv7F8Ur33dH9l/g7b6zmOL4VXy59Bt5pJOnh/x68AgHZ0xsQBTnBcS869rPpeOFEr6pyQjWXtiM7OGJYnbgzO+Cm70X0cFb8FZiPmrJoLNMN3tYlnhJ87BhR9krQyy69oq5l+zQyGVzJv8o6FaTjQIsI5hQCUwi3ZITQbidQsPPHjgJZ4yelNYYMwlZerj0WWys72FR16V7t1dLbeUQm6ymn7p201zK/T80qckG3QFDnMXTqlJutlvyH6Ax1p4uttg1J3DN6uvSWM22uyZ6peFGs1YtE3ZFwrwMov9/2V48fxHuG2q3jrKUvQxQUJNHEYIsUAa4gSHrCw+LFL6IjEK25eSH485+R5uCV+AVHqFENhZjWL01FlcacHnFJfBkvV3FAJEygs24ZhYxH3IfDYhnAKHIoq6wN2oOpaZLQLTZPiFrnS6gvhKFtCMFekqY1Jybh80SrTB5/UmCpQ4e8a2zUG6gmAcAR9VfaYUgKpgr9QJnJC15xczJpPWgi44k0/Nc9ysP24RlUKqtRkU/aR9Nm7PfebGp6JKbA+pa2RWp5026NaAh+jCmTPue4JZl/u3Jo+wak1SKxc752HyDnpIU0HQbh9xmgZPmwWxEztZYg/JjgP+SygBx9zytTUwVhUV+RNj3jBmM+YSQadBxkfrTpoqJH79ykuVzTg2tQ+X0yTb44WviqLWAIbrmgprUVTNQrkqPmKRuY4YjUXOhNEENPhl/xHY31xknEg/Kf2dgcLWsA0B4enNiSkMnY3BrVsNuVHXb3RLsckuqbAnMFyqZkwFc5u3A/DgYfCFgl9irelXJIRXBg0u7iU0nNRbWYI2H9LmvmIok86Xie8al7enzX9epbNN8qe1V5lm5jsV/Q/91r2zzpW1X1TtbGFkP7GGIbSNMm81ACSCAOK1rs84Nn/ng+pp4GBhgmGAIERHOjbm+0ZaDa9LnBO/PgLYaAJtO3T+qY+21M2cv1HXj+z8dCtNely/wk58HfQ5gtEfgst0Hj6ZpcHdEztbDF45FZo1Y/XNnKfbCMUdh9Vttc6LGPHVm6awfDdOBBnomX9VVHx1s5DveDt96A/Q65ZM3j4ym8q/48Ap4Hd//U3pUtI1red8FOa/gq+GreMxgk8ei9KhSUhonsy/RobIedKottbmYCJXxagt7GZNgpMWYQOFjXSWlBgQWXFlwqKz3pJqDlRkFV01RZeqVLOuWYlmq6mZlv3lKpIugxwXBnBB1fitAp6P6owRSbkYI65M3MiOREkTxy0UIrQAh1pZCKJQHjEt+wfilhOQWMyfj2v3oEset51/0RKMPH9KaGyvw8WYyzcJEtHpKMBw/fpwrnvVXGotIaRNNQrexegt8XBxjWosZEg5ziJXWYqZdL0Oh8F79+ECaY1PGVVYCkktbixqU98Au1iaHIdT6IJeE/9LP9B0M5GIPAQTZHkjxYa5z2snXCSkMikEC6ABSEgDdcFwWIejg4KP5g1b+bwe1VCCTZOglpT6d6V26NVbL0ROIa7kO4Lr30SzfgLj3LwFATpXfbj32SdI1LMMAB1vpu5dL73dm0IAGd/+xrl6RTj97uvn9yAWtiHjevfRp8svbZ047HfCnxpAKsiFg+gVW9WhtnFrcUq6nzvNc9Wvza1/dedz/90Pj4g/tZ+l/1ZLLncDAfrmpt/Z9UU9udxmm58bp2A+wl1LnKv7+ZfEHH9pvbIkP1q/niS8fvlrZwuyGKIL8M2zR8/IYrBNlxPZl//TN7tPUbELx0cheubYo+xEHD6cPF3vyt8p+Aq2yNfUvAP3r/+JHN55mELnPgYjVxRjOxYMl2SlJysT0n4O/DyfigHgTWZXOc1tBGQJ6dn4eYAhhgVJkn8EeZ9mfyStVk7Eac0lIicrbmjnqJwiemmir5sMz5MIKwmK9s4rmbDH2qTOrynrdzj+iAYxgwP20huzVeJ7bTv18iuok7XY6nZ1a6y1RsCUqlDZw/gnWqlLZswa3tzbJOxPKrhiPdboEJ37Q0dk7jQo506H036NxXe/ADLirJiNysnaQjqJmjqav8i8W9MGtmj2iUyiucudpIZ/kRu9Be+y2NsOI4BwOlhZSylywGopHVc1U9qcjKEzzBgOX/RZjC8AjWwvuNjcCVVIJgcKkCiD3oWt/XCvyaPv80Ut18EJC+8G/IvLjvqwZ2/4fJs4nM87JahyuScS/vZVwPSw73jl5dV+jfCE9tQogJvqPOPKWq1jsL+CFXQWuNdPBAAooY+E8RRhjQnFHn4NSKeeT+/Y/WLbo/VM9e8SRlhHv3Vjj2/kQAsAAM3oiS359o/NHBQLQnX3CBfS/2kws1vpsfWobM8n0sccYxiYK8oKbZbygTDeq/2zxIxx8cEX6TlcuBxeldvnyuIuktHZXeHrg3pZjPYJGWdTOroXUbeED5Rdqs2NhY8X3fc/9s8o7bVkG97fE5x/7hvqtkUEVQBU63I2QDfpR84x/37zTsqVqj5euUP12FTDgq+RdDzIGSDk8mXjNJ2qJw5j/Pb1a/Zh8Uzmx3Sub71T2M33QttO0rAb9qAA+TUL2kuFJ+E9lFprA6ZA97m+7P7n4XHq59KeTZ7bXiBeEWwAUfkHTlJDuKq1duvu+24ASejDl45mKn9kWFdP1peC+efMjGkc3LFZEyv9wa8c4zdch8kvBDNZxmaS4UNq95DTmK+6wdBDl9Pj/T/MFp8W9fHaD2csV5K51bfiJPl68+ex8Lv15lrKDXdTTTh35PJhxbru/eb58UpKVnZdLn1l7vSeE/c9x9ScZ4RyZ3OBc3FvMj0kvP993mMMebtZ52wgT+wt4mdZDJyJna8OFw8naYoSz8Dafq/rFxTiJgjKpfsCQfaTdardXsWcuCorlBbD7UizAxLfgc+eFE6We9Rexrrkzs+HEmPhsaKwn8/Ud2pta3A8OFliWcgR//bR8+CSXySun37Jp1sLkpjyGDv9Otd6oVyppfcgbyOIut7hdY5q71rXmx/Lk9aXZpPVKRtLglU97UqNwS80/zqQTsUhYvun+5hvF4+Nimb3cZ8wuf7N1+lvs2hIzvzp5+GFSUH5O3ZWbqEA/yQEe8hoNF8Km/GIqBTskoKrgTT63P+GOnfMfSoSSHFOCvb2didQJKBxtINUaCJ8CQyy3ZZZQ0lPGzJ6ysB1qs0E5bZZaWbRkFMpy0K5C1VJwLsT7y0mltVKBnBu/2aIU1eiF6M39hDx0LIUAURw1toBIz4UItlob+Pe1/H5nVmuciaBzCNj5Vms3qlXPcVDBkFSL0/z6YCIN6r6GbpGwRDorWvlMY8dpGh0c0EFVRpQJpTOd5KRX/O7mkEqBRq/u9nDC8wcDpoxea7bIbAKYzYQgTcCdETlb4+0xtwiLNXcWYtsjswzWSHs8LFMLnzsrzA3m8KXwJXzh66b6Yre0q1dvOSFSfNu3jet1Ux+f6G83sLeUeaT8G8aqlhXr53PBwyWXdJvXg8ZwQRo2Ah3bploS5a7qlbOZwv9WGScXLNmiaQ3mcBbO8smKT5QjsATFaRqND1DBcCI8r1rFrSkRxWtY6lVBryhiMQJrq57k3buj3TQ/U9sx/hh1a7AfJCo62g+yUKQEhBZpGAxfbLpuCMv6KDElA2bQzwh+/BG0iXgGJVAZaU74W/LVys/G/IG9+7FifyIsbLLPApXkjOdxaeDH687nG508k+fRxaVkHqT9WnqS9yxuib/kWGwUNtaDsP3b+g+6nRK0ob1pnHH0MzKRI+w0e0Uskh3TU0gm0aFWzIyrHd8EPDuiTHy9SpELpzHrblfB6uZ98bhtl8fY8OguaNyvyLrE8bIJ8Ccj2LiVrBHg3FnUaxTBOJ14Wzp+kW2b9GFW/UMg2q/k5ZislToBRCi/JRFHH3WghQEMuA/TlUfbLNWFFV2KaQvWKyAEbD9ugxpV+yYoyIEpjQTYQmYO0m4VU5f96c+VH6cU/ZPV+2JOnOkxcOX8fdC0rK9LOuNe8BdBdAxhdSebnH16W+QNaf6n2bhzjSQCT0dcArghu1A1B+svH4IWG1vy+dMwJYGxzydett/5/DnQeiCy4PNHId/1XkfUXr2CMQ+PwDiLF0UHiTaxA5Pclq9/hiX7rWFktd2+5V3ttUWf0ng8SmQaVcKVUaEq2pR1FboR2BMlloz1/LN4+aGaKYy5n3Evv/NZ5pQ1R+Mpi2W3VInsWLJiiDblXrrwmSF23qzoK3d7alhSEyrEK7yvDNYeefFnulVG6bv5KwCkVAlhGOyICsiIAgRPM6G+P3uNQIx93u4Atz71BJiZfZztMbcarbcNdPgO+A6+iR48EYD5c4RlDnwjsoijhGonh7UVLxJLJOn5TEkypVvl8jCp+euyRBngi+qSSr2AdDBgE0I2Vc1wfJOFGYVSMsIoP86trvpsAmV1bmmaHY7ipOq/P60rzB+9f9wcz5SVHTofMrLp2FpTFVi232gsQ7bYbH1/HdKOxMDwRAPp04QCisRSm+F/9aepY0rOCd02/KQcmyyhGOo5mN95M+j1UJ9KR4sJT/TRPs3R1mjlfWe61mnMwFQYvbaPnM8MHNIErANrcTWKFmw32C4q6Qm1BaQ1u0iSjGKZNggIEZcwyZ+zGsTAUFR4KEl4hpdVw4pBGMBKexe6xw9/Hc8qSblgVVqdXttjYKXY7eCLXQeKjqYDmKiwie6b3saZIkCOlIFYq9P61DbmDBqK2MdudR5RqKWzWhtY8APwwzyRXHhWZo7T6GmJjhupBdFyfUPHELn7Ghgu1tBWq7OKSgSSbN6VB+R6jmrFBKUw8sMNp9od9N6KVh8Om5XIERGwKJShJNVy7LldlGYJdRr6cl5oTjDq8sOME9H/5PtwqwV/vmP44OAwyFQjz/HqCeJqc17JjeZubzqdNbH1dMdKt3iG6zdBmGqRKE7TOCgRqxEmX32QRrmyFi7ZDINh1eGOU8PdNAeD/uKqrjG3d5awgXUeaO+YCMERZGXNgb5k/fpjysR1znvlVfYxKLSm5Zd6W8P1OXR6k8U1bzSZTN907Ll4yRHPJAp2sITzLHyGY6Tkxvf1hs77QVz0Ewq3v7+BgdjgCQFFHYkUCldPSsXS+O7X6RCsPc5g+K/tKVIzo1RZqn1NnEXAN+MegksA4glqycsnJ3M90OP3Pja8O9LJzQFhCT+/AawlnhUxB3L0MjRa+i4BTPsviSJKC9K9xaBYgy5KvM2VReeJ0heQ2R9daylTensRmcq0m8Bruxbc5KFtX7HpPa9V0b6Q2TWKhhbUuGtJ5qWt4H7cSEwoH9bZIVYOcNFmGytb3O7RdFvc2fdKX648uhX2+6ihTRvNaU79mgwoqhYLlIXWYx9YHFW/DlFfkVtnvd1PBfnZUuZMmb17fdUBFU5P/OGrblFLMFvQem0muDYGtO3OmxkvcnBHxBOLaeFzJxHbHjNr1PrRHhdLYo3MnQxzgxi+Er6ML9tRr4+jSSq6FicxUHHClu3SeBrbZdUvXr9hRSPc1JjOExJNIsIY3pc2z1s64dZ1vZYdnSc3XUNkTliulEodpnVd8Rxn6CNdnMrsIKkTBj1oe9Rk/miPbkR+/ZBpKDul4Zr+rMdmOGHjbqde29D1G5eBY9MeZpbpgKfriiaxkuY8FQUqJloXXdlzg2vSgfUOfKhwu5943EP0u3sbtUa7i5IcL87/1ijQqBpen1RKD7t7hmZP6/+qaKB+epFsnR4+njnejbW/+slOOKH6Y6r5S7Vb0M62ta/4kW4eih8vOsv+WJ5CpQ1mFOPnblrg2FcN2+ctWDRveufwwjnzwkbgDLzIp/yfH9wp/Gm5Wm8025okucP1J9nCaK3B86Ksm6b70QTeFghwX7X08WKxUdvNde/Kn/i091Ct9DieSaWH5tAeRCTapcUXx3/d2d0TTeVmYYyT2f/wpYYrO/ryQyPHxVLzpx/OWo4MZkY+gYD/My+19HPReLZv544tbdnxk5Niiyn9n227u7ojyZxGJi4vKfsm+3NVApZ2ZBNOhHf1mZmTq6hzyjBuqocX33455k1w5KulPz0jmxp+8ndX/4sGpJ0fmB7zeMIWc7g4f94YeVWhFluj6Tpwv0geY8m9bB6FDExwuOl5po3bhV8dOSyc7Hs8fG3p98ELGViG+aGTAHntXyqsa9PfiW5ZII///x2HwWUuvaHsENrle98E+tmfbm2z39z4/lpAwRWoQASDm/SRij7jpBW13q0fNBkm79B/I+OE6r/ZR134xd5oFDQy0PfIi30krwN35a8Ufzv4LusxATEuA39+51FzGofbp8ZpfWqP+cw+sQ1SMMDglsRmCDIvlrrt70YmLeiU0Y8/0ettUvs/qtXubicWRPyv4r9bZx9oQ5T8VjicGf9LsVhC+5xvX3wJ2AdKCH/wv+cXtABEjC0B69LWw/rT++F62w9vHuTsDFg52AAokDGeNvPz/n5w21ZGqr8eMtSnrtAXClxCYGmYCYzsHTpQAQYY5xjAbhMcRJIEfSU6lcHuoNe7/tzruu1n6+eTSWD1Kwir4YzSRRgHzrxS0iFAu52AxP7qHHjB9+uyXZfdYW14o5XqX+BHcBqAwYC59C0UG4r1ti0calDlbj2yH3JrnEw3nINkIm7a8gidFvq+R5C37Y5MTDecd2Qabthy+mha7HFnHE/hyIsdnhevo1EitT7r8q59qYJkvapoilMXXw70MWktssd5GW0ZQOw6oGn+AH7C58FbfFFQEiEXmiqtFQiLqJi3lOu6wBKOHKkFHcScVsNOWW7LoFU0j6q47ON00fqUFuK0q9SgrF92zVjSxMpqgEI1DYJiTJkQMlDdoNu/If1AN/RtQznseC2Qh8RbRx89/6gIvoimEWHG6kigIdstZYsk8KntGW0cNlchRczRuPpAqxmXDcO0mtgaR1JSp/Nm4y8aAsPpQQ1cvwQSgDC4Ej+ZmQpqaEEIEE+SmHpNyzcw3bXxnAuDzjgkQn66t+RueEKF9hliCeCXUfiLL/LaYlQ4pqjZxWMgklpG88L4QmzNWo/aLb79sQACWIeepYbgWkcVDW4WZntDdvNBEB5vi0sj87ZlAj+b/OWE3d0KplpEcyEub7V6/SKpsrQ1VoznneBAeAWiayKYpYzns9wROdeFacIdIqptMAzanq2glZjMYIS3vWBUFKmhyMjgm2FnSavSyZw4iJFFwnCta4TiU0DqWwhTwSCXymLcALMEhekOWZW3ohAnsKwL9KBh0NGPW88EQZvqiFSPsb0rksg/B8bom2W98crJQ2mbpP5hRZk8dcBDpwmUCq3ZpsZiMpqNaplMSsoPuPpBlmp7nZl/eMnFTlx6Q2+UGmixQaxhUgnJCVTKcCuGnXEs8Y4ozI6sIA5hk9pDeqI4LmyvTTiHjOMIB9PzWGGhKmnt03vk7ICOQt04U52s0iervF/PRFYl+nr6SalOnNNc6gemylU2p2JtrKYkcUQ6WQelB6WpgcYKUlBFAsfplY1kDjJuU8XoKB13HeUOWnfIEf9QK1t4erna6vYpguyD63FKdGyadMuoP2gUl4KBVXpChGWmHA2Ow/J6gv18ijPLLbrIwJt+AsP/E2jjBNTBFrNMv1FZJrQFdXmtPs/sriqyJNaqFTLfbTQ7OKt5jheKiiylsoPEbBRjTR+3QKenFDHZtDOl9t3D/wt+IgkrpS3U3uRCe41I1zBVrHfNzvThyvHR+z0L5u/RvvzoKUoxoiziaLvgNpED7j88+sQfpUGzFSItLHaDdSrferxPibP4UhtjCGru8dkro0KhWUVU99/ls4+VXHaHxx9o8lMr2+wOp83mAMBWw1g03cATmxiyzpr1l9tq+wWgiTrK5gSz+vmNlkpjSGIKrH3RIeZzk7eOs1s/Jnxro9ODteRqwoJHgPtGMKClTfPYRVBajnp1zBDRiUAahmkGO+LiShmoJMiB9yVxiAy8Ktd74zGcyJM+x+b099lwh8bqZFsh0frpvb70lAZIp+cfkWkQrx4YQAsiyCMftllMSCSC++d2qUJ/4SHu+4NCQdCoKYZT3YcBk5XS2QxLsTFksRBNntYVwKHqQkxpQW1rCzt5hA6EXF947Ti4lOXH4Uq3khQ7aQV43ijgovNC1cCJbITtLvDNxiFOCwB3MAUffAZvJt9I2AIFlJ4RytoXgvGLHmFteUu8Kgo4KniWO7KISDOxVSrCwhm07UbK+EZMFE7vUrJD067ygRDDalr1YqyiVbNNQATH/TJCMWGqpjab1/gpHBocLieOWRWZ2dH6fnTc0HnwVTSNriu/DynuYAf4xpYX+sKhvcYkqC6UUqXzqLmnf17xUk3LWBOxVgc7PX2terUpMhTDb5ysVUHM2HOWothIAj6aqawxbhYohk73bWmRBal9+SkX8+PX99z5SETF3gtjr+C7Z3wXcT/4ihAd/8Y80gSy3u9VbA53Ez5JdfQi0pE07jdM++YY1ZndFJjCM//dUkuN8gxbCOQtZguPDyrhoq20wCWR+uUWFSA2avodFDKZ4YHW5bmp1IrspRwqdW+JRTKU4mb5jZhbWTQckDk96CJTM+MXkUbNrJ3erzljnGHPEWcVMkD2/7UQEiGS1JU54oGY8wdLyjngXFXHYab/2ztpFNThOY2USmbt5NMG0sihm2vj9P1aPiWYSZdqCKIk/HGp1hVj0FYrrrVAFVvI3cC36POd7RgjfZ8s8FSl4SCiYYSRpsyuZJD5gQLnliquFtRoYyQxG8L2SWCg5/0jqlU4QPTAjZ6eOICRQ0MIwbKgF7zw/7tYdNfPVoepe0HOAi/FUyFKb/7nadj0Vri2YTgar5+GargasBDxMCxavJ+53v4pPl+TFS4WYvi0Gc/FY2BOdWrH2KtWVCEuYs00ZI5lO/qNi6IiZ65J3UqfonpfFp3sLKdboFo0WERRKYe5Nr4Uso8c2478A7pYJNSD7lWH4GN7PLsZZD2/SFNDl3mGpg+xl1+rt7zMJlv8OJEcPip6C7D3juSA92IZYpxYyXG1VKk5/XMqb3cg7uS00XeYm35kgBIqY4wj7YcMo2nvlEoVMiwPGZxj8WpfZQ6Mc4vE6W+WEemozFwArZoGoSqP0RNc+oNGtBLcJzbpUcK7eBtj2baDsCV45lAABBw0N772nWMtq/fqHZ2JfzhxPGJLWFL22efWtcwQos12t9nHrR7DWuFpnFJ0tpxtwxJlAhONaLSJt089TNRRSVCtphxTvEVHF24Wb0vUccmbiBl9OxKdBl7OdoHnREawvLmM6Rx+x8NIevAkzvB6H1sYBKkudkJMjT7u8DIneE6zvDWMLcaZ8arpVO1o5jUPTYcR32cIFO8kecGddvAGT7+5aHuBLj1VZVlXZ/B+t4M2ilCUbkugSabsU+GCjDEn18hyFKT0rjy9K13kQJcaTndgie3XKoe77H3NLQyDN3ugrKF4OPnjDuO+8o3qBXRJ1Ncp1uv6ylPSbGBlK+A4M0jaA0LIdo/nb91KT/5jTMJ1pPrWfkrtzeY1+Hdz3GBOYDbEse0a8Ns2B0lkaGYQeW7WCAqWTPwpo+o8mFAJTLqrYIJWdN9qhIY60yzRDRp8EM0YBo+IPvtL0xq9R4R7tNlQBC+HpDcX+uRGf1BZ+SUTr4AuGSctsemYdjiZ29tL8zSaZWPT81A5kMBNKAThZUGY4g5DB3FHNvEkqhk8Daq1RClH39hPJ9h/JtB3LIREjzQnBK2GaKm1UzLN3Jnc/Wsz+iR8FFBkj09/1PrQFCwaTjJN568rrdRkRVOMwLhQY0kSOIZmar2XG4cWT+ZkOaBG7uL0lI4arBC+y9RDD9ucSrqqT4VUXUUcphxHK25dFBl6phtMAcOdhxUKEmFFjwueiXb/BXIkuUmkz4PqROj/O8QLyul+wU8FuevnIyhGdoLA2BrmeRDTSOOx1BDBAVX9jh7bELVlD3EXoiRxReQR69FdKJMtDE+WyrWw65iYKkTpXnT4GJ/AiZZgPNFKeErLZRf1d/WWVjrMZmW9PvqJK/HBrNVmtTocHr/sKo61UV5LtA4L5Rm8iCFSu+61Bo+pe1JH46hYbDLxI/hhGVZ5YJ9316YkQ94iirIlfYErNqWtyds90SQ6pgDGH+qQaj609Ypye9uiRw/EPtqtoLRZCTYgBI85hAEriccRd8BaJJmELSKDepnZKGHSxDx2/D7CG3Ff2NLQCfM9XQdW/CDkJMhWM4ql/GgThuZDLKXWQfGOKI2OEAvB8HWdCpyVmUkNMe1IfpdHKkpoHPiAGv7SnYsD/H2ePdoDRh8SM+7F4Z6tnP59QVCBepucvpnuAfcaHV+NzgubF+KHrPXGhTxWdB4O7FeLs+x6kMGzC5rPLDzBMwcVzYHDPBj7lOBCRrcM3srA2Gf0w+nVRxgNfuxwXAPBAiejlgJb8bq40wHNLPcuq/cB4cC5J9pBZcHORSL0axgDxTrwubcrSKM89EZYZxXnU3GMC9kvndh0sW+LXvHDjaEkHFXAv1O9541XdpR6OSV6rDg72wbSsA86EXlZOhWHlJdSv3ZGkNSx/sODVm+jgrwF3TL1GqykFWJyFZCkLkuc7Oob0XI4qxGrmsqfZxhy2V9uKBwBtzHFqJrKsh2LMtmH/JgSfOFjk8qeiolJRmvp/8Dti12+cKYWPXXJbWBVQsb/2x1qV6/tzoBCKfOZUd4nbuxLObv32TfbvmKo+f9tkGGC/yUzf3SF+72MOAYW542aj7WWWX5FF2j/H6IPtOFoRf1LHZPdBArtapDR7Am+BixQC/aIxCycf4V8HNneOjgJShWFD3DBfxzyOXqBUvlhfv43C+a/va7z3xuGxxLZ5X/Fme6ilFtXRR4Dm7NHzWeK6NYPGcHSNJQxxcZUY6ANXa7r2UwfIreKAKqCaqDCVkHI/cERqFnQsPpIC8hET3ASq7A7QE1aCr44sjvf9P/5xo3rnvEQj9IeVXDr1nW7QiFJ+k7yyTZCAvxEoj1ua7ewGhjZsQAWOG7xg4s+cU18b/DEA3zkjPuEf6Pvn+tpb0RKMTiA9MfDx1Z/gljnHgITvA2Li8vgOa6noXwt1RS9Z5qXFL4evo6vJtuUnGxjOM1KunCuIjAMTTGqv6ZO7AaWcJYlAsW2MQFxyqBNGnTL7LlMRyiHSmR0GIajmgotWdTTE6FfGR8oGO3qsXpxWZ+M4pW3cvnH7lhurHh0dDBSOqme1hrNdhfpYrKXsJ6bRHjjhF3G2GgDPUh0UVCratscsQIpkAG9qSpuKyU7uNvVm1aIrrX5eplAbLqWqddoRCLtksWiaCbZ3JYJ/KRlGrNEqtRoFFKN0x92DQ8wUHRdMM1uYwSjCOyptpwJZEiFoVZzMBBlJJVKwpOw9RAZOGjH7+qJLaTst/mMLja2093GpbjtwAhGm/xsr+c/0aJomuEpPMXyuqHzTjKjUfJWzi74Xz+2+aFPhZKy7W9PMGOURfSuyTqQ/gxKj9hugxZ2crKFugS1YN/7stAHz+CB5BZ1B8sF522HvL1ktcTtIjPYjlc0KGEd1njow1zaVEgl7VrInIDrMFF/lZiUwWllc3A1DxTV2zOftqV+XIM/gx17iFPmWwqMGsvV5bZ0/8j0p1UjIzihGf9OFT5V2o2pqSMtXucPJA/zk3OGUXe7Ppi9PZmOulVa9Fu3eU9Zf4vdpAf1t2vPTOr9Dq/UR+hkpySQsdVy8SUlHIuUPi2w98vuWOVK2UKSEDkpnSA6+O4jUD5MhWpfq22X9QalwXE7FgGjgcLIqOnxkwOE9qxPDp2PX4+EtQq4e/KDaGxCh1a2hRB5v88lJjBNC+B+4G+TFWlk5mSv0X/qDU/OXUFQRJ6XS+cb041uNqgiuhGJCNAowQiCV4yoVGj46oFv/HDI1OGLY2pfF7wKDTxE2nOTuHpNhICzkyOW3F5/i8ftsEUtGk/vsKPsvKTwcvJ8wmYeV1C8vSrsKvTYKHsC7Xo9DmLrFecxqNtjo4LHgzn1HnN5W44iFd81Yq6pOXLFdVYM/Fv4j/zC5mmlLMWhQ6JFmrbjWgrHsjN16dkJqX2bzWdPxaHbolNiON1WeCqQyBqTq77p+KybtlvE6YpiHUEY/0EsGd9ByGVmU7a4S+iK+Pjg7MRUgd0sV8s2vvvwkuXVaypOy3Oay/pBu16rEep9ZjD65k9nzw/FnRqPQgjVSp3leJhd6k4Xm37UdqsVQR39YOxmdZdejdk5/Hb70NVlI1mXmd+bb9yi8LEymb0TPXtnOZ3KCUak0jZ/prAlsKjQiuWuakcxo/Sqxk9NePiclZjdjadi5aYe3R5smuGYu4JS5tRUO/3sjF26qv7VmFbS6cTSspHGyxg06O7RYCdNb3F2QnpSpDK0krR2iGbnDmCzNaBC6DtwB+f0cFCTppsy12WBqtdzPhuAlHxiY40wboNeWXk+Wm1T0xISxtI0tPPw2nUmKLtLJYwsvPLXEKiqmtLI/yXSW5hokbQgQbMU1a0eH34/cgcomkD2fI06/FgzQoEmQe8Hv/X4iF9Q1sZW4kbUrm6w7+XyZ/X2eiok/Gl4ep8Rb8tabRabx24YSS+sWKyeUKC1FYdv9EHmqlF7qVXj44MGMhOpjQkZgkUdyXCfGEVPCbOLBSg6AfYmECkTWhuVsfbbLFl1sn5XhlUz61fL5lNjrJr6W6RvaA7XFM10WjVVCWuW98t/2IlHojA/WD+IlUdY0ANO2ckiEXZA7vlqPlt3bX0cOmLudFxh1as+1npXnGbtbKtqnNwZo9m63uaLJpZ8jsYipGR5r1QDqU2H0Z0HVmzrjkgAu2GvVuxqx7Z7UnqHpn3vKdPs+U3G6TgT8KI+/fh+xVM4glPUc1POuPY7dn94Wx1Kv93ILyQ7pU93npBBj4Lep3Z1z0uKFrin7eXM7AnRWjXfhzWBFVXNDF7oIkVicYJF2XfaQvZyq5E0J4Qb6ep2Bmgiq+QJxgpJhjCpT1MzfN9AFby4XyJCU8LzJVIWEgbNZD3EPPqB3H7ITu201Wq2aZIRup9uvauBQllxLs/KWymO0hd2mnWULJZYcVTmLz3xnh1tqVSid7pYLO9GuyMQkKFq3X9CicBR6p2xcNmhrDX+1eBtTZqFJXc4Ek3rps2wvhrLSYK0rFjrsuQehuM4f7J5xzH0FPb175IfVjndCDIa7b4wOi9cXqs0ejSWVRjLaFaBL4Tvhe9N7IAeznMOFx7ZCRKcuGSJ5kxrKVgRW+WacrmbZ5GkGpIoiqB92giusrw9kjAmwHcFXH1J88S86sce3ZAVlTaagtW6EchDNduzboOFoZSsKibeEKyk3PQ/QMi2HoW1YVgZTpFjixQNVeaIZUtc2ZJUzbGGWMiSbvFxf2FwvCGY7dWNJbSb4rsUnrh2xBM3aDfzNC+KfJVncclRuGLAT6v1hlINl4Fx2iSSID9k4kVjLPsf8eF+YgVvw1XGE8o0w/FRwYvtcfZIEp2gOU7CcErTSnoLC5PxZDRc1i6ZtZANBRiI7wp8pNVj8UZRwCFuctcQGN6Kck9fVccLPkv0MYmdFlqJSwf3ahLH0cafcWV05WVT3s7zudA9M4BAQf5KqGXOm89owVbAkKfGDz61uwFjMB1qCG1VT5WBpcH8WhGS9zehcN6KIyE8w9EEP8jXUcMzSKn0WXKGCXTLNBniuBhVrphEyGN2G+mKxFF4Zfm7m3blD5H6oePTaB8BvohOY+J6U12Is1T4td3M8kaUCdmJyfRKbdnV1uk8GzBqvOP4E8wNLD+ujkurPx9vb/u8dVfh7IJynjPdLmVmVqwRB53sCYrJdu0gQ+7QlpptznYq2V+gYrQYDF9odAHqIhTYu/tP1aGzyiNmzJ1IdmZmYZE1/Oe+M3czWb3GfbrGOcmGKOielSDiGydr6Qeybvu9CCu2jpEPpoVpVRyoHws6rk3Ze4gy82LRkSyF42TLD7U2e40fF8ARneOdn4+2oZNKuWut4pHMoeW9QmIHZ3p48EtGlJchcrj/rGHGSekzHfNzGhwaDwbvjHg7Z//UbFPb4Yzng/yiT+dX2fdIBJh86id2jlTzDugJUBQYoGfIot36J03xwQJ/++kg/MBblAre1ae3SaPWv/rj6xyE9epi9pAeSHzmRuGqyJ4vfPZz/Ut05pjdBtrsdtCY5sJMRE5rYO1vB6ZvuZ+a5QvVs51s3EApKQKhfRxZySdcaHhCtGTS+zUQs3181ojThepxA8z0XQIDkv0XLhzg1IxThl8YtHiMcQFfELkfWPn6z839AYhppF2CKBth/ICfNnUjew92CwwqHtGmP228ISQRY3DMImtLoAadLvXO4xuFcqGOT5cfNdpYOjU5ej3dB19oVCxF54W1C7Exa33jw9O6fQpYj3+aYxvs0QOhm1tBzaqn9z5NZmBpjtbQREcPYg/LuNl49EH4hRO98YnKdT3mglHe2zcv+/rewd/u6bhf6IWzquT0lpYDa3p/TUQ99isuoLyJ1NTVXo5DFL1rTcDe4EX1BEPET7rG0nvw3A3/W6CIs6ZG8eAg0ryheemTqd4lVpv++ZQwPCl5t/6qPNuU/4FGkfrRP+Ow31mtkUWNu/8QueH9ZW795CIsvPLr9r8TaQLGyPSkemczzvjy5gqyS25FwzaTVyrpZlB0sXwM4YzAJ2hgTjz820yrNUftnDT1Sx+BajxBUhjJYdYVWTeD3IVRHhzQb2Tif2SjsdetD7/YeWzzlyCLFSC2wiZpjbs89iBAjvxL6+qPHc3/IPwLnZMFk+/X4Bf/APj0hCxpfLyPlSeKHqewWoRpgHB6lOTxnzY4LnVzX2Yk1dIUgV/8/WoFvJLJWOdYDtB2k8PrpVH+laKyIt2fOsP2EIkj+sv/u60DcmTEcNWmlN051es3HkQQ+vtFz8ZT+FiprKm2bthXfl5SA2syGmqrIF8MvqWYf3nOfW5wh38CqY9rlVVMd4OcO2W7Num5yPvhoW19ocEGzOlmDFdAPm1Wwqmet/of7L7Igw8yvfbVIDiWx/8xht2VdeVpIXs9UfqP3x5BQclVFPyKxZLx+dXBwYRI6IqZysUimK1Pnv5ase5PBC/u16VktC89BN+5U37fJUvPFu9HZAtQSTzULYjlWtrgm12QK+OMkAeM9ny4EgL+p487qOOrC+jaub6NBG284fPhS1mUBxr+/pqpJ9UOPcopwdNolFDt2lPoman1ZixdIUugyGSxFZ+QA0eZb1t3bTfEQhRDyE7bDLTS9ICkOx//v7NwyhkjDXE2vkkF8oJ5vXd0ItdkTEqwWm7HRQ0GgkyWVVd15LVjLiRpvuqIY5mfFG8QnuW8FwxspelRSXdAeOGmOq1bzQkNj9laaaF/zj16YnlJPdpmZVm3gS8yc4tw0X/jvBtCk6/YS85I2N5dWHuq5SRC4M4A6oSTDk2LQe7jZDVMYnohYrytUTstb1cs0c1aMwl0lUvSJmA4deFxPC6PDLMhvPCLPb8I/GFxWnxrJcXxw+qw0rjem4xbkaezdUVQdI32vCgLEAUKRQXLC4cv8ZQqO37dbr5BkZfBA1HCFb+7hGS+gqfFubIuOIx2pah1Oac5qQ1wHWe5mUI57n0Uo15lj2+VEhl1Ao4MgnNMSouFuiiYmfUW8ClL46XCDEFZ7Z1pFw6FUQyhVaLF1wK6Tu3S7Q/fMHPBpt165ummuaQ0NGU3pL3aiMGLz6R0JfZuvyhiJ53Ki03Iy1XyV5Cr5QU4baemqCyUAfqBliwLUNaI8df0OQuNJBPT6srLq9R33nn7jaoPpbEPd/B1ZWXDDxZaakWRYcrvNHykp6VWiKoQBEQDHQvFNDoJg9KRRWqZWO3S9/R09benEqCAUdHcPsPJN2sj3ajVo+XCyhyaFhnuRa0eNR9TjTB8tT3djtN2kE80VCwJTWQ2MJgEOBJPQFTX1dbW1dfW1DxmXV11VdUPP3weoFfVQwaNJbOM2Ojq8gqVSkxFV94dMrtbiaaKVSA+tqrk5q/HpRdVYfkqWzcJZ6fhgJ0Q5/+d4X3NGIA5Jp0hBte8Dx5vcVA2oyKhxVj8t9PwXOLSXcHjwEhZr94YcJ4nu3gA7Snn7bq+q9AZNZx4/3FmTTz4tGc0rOYOjJfSsDE2HTJQtg4cEQMHkPpWgbLk4UDXnbr0YAmHbQn3WQVodhP4l5exgaNXITwhj90EcuwycAWWwAq8xKeVAgd/dpdQjt8KYtt+aE8VsWvqx+2EZQFRlFt4L0nw+19yRticKRpiBZeeGyl4G7WkAsSxCJXtsuWmaiKK9GKp0byjvdkoeaad8/fU4nD54VvluvGoL7IdzayxPa3TPEEZjOkVY+xcoTmfh3VIn7IspKGKTDsQApei5efyRH8KtSDFOzTJ7Z9Rbqc0Epqgim15Wf08QohHTR/nokzZg7FNkR2cELm27C7G1gDIIJSHBQkWETrDgoDmKEyDngsa6RjgIUOraf+fKBcFIwXVsSEVFEgkQH6qAwHEYNTSChFLwriPYiYXsW2apbAnwBHdVBmvJqLhaaMofO8SNzLG4Cyk0iDyQRPyH/RUAaR6cbU/Qf1a5Ig0arlRfbioGVTBq3oRwkxI5ZA7HUgQNKOKlKZp6W4UYW5DbdUwmT4JfgxMAWOaQYzZicRASLY0VNjQRoe2AAuRH1ZA+Z516oKn8uhVHUibQijg7lXILQjhIEKEo4WjHXHrFwghcv7ewAXAbXMMAriYrS4w5f82TgOH3xTBAB9vaIYJXm7KONcbvznbDBbPlJItUU3VVFTH51Kv0QXm/mflNRN0cG3PR78I7P8wZvvGzOu557D24Nwnqe/1b3bCPfmmF7ulU582gdLzaOrIR/mD72va0e6/boXUG877n/gC233xHmSvu/r8NmwK6dvSX+P/bD6YIXLpO4SkBMSwDmd4uH+hqjY2MRp+G5QFpEooDGAUWaV74qilgfZn+L9k1scBoioQrXjLCf26Pqe0Z7zYXOvPJO2/rlTu2oeznx9PJJJZISMGyraalUWEWyFUTzdiPMH7z6nnJGDWzwGlXXq2uPgy9QXNDXPOekbCrTNkzWyvnozFwoFvlD7tyw+Po2urYbES2O9RZpqaWQVHNSzb0sRxiq6LoqwqQv3jdn4bcoeoLEa4Vqxi0mKMupLC6/AmX0DHeoXg2cf2hPFRy5INpaedta0VtSDcVhFakbwo1VaKiD7aLbQ97KIgzs9adnMFGoG0d16nc5EbLnlPGJUMC9MnXLe7+Mun3EDY01c5F5WKspLSzjcnCNZB+b/xnjTpCshaS7Uw//2ph1lb7PMKfP+V2mbB/mUv+xebBEejBGcGVlq0UvO8CsFeYjYsjOsqgTY0g7jaXWhcW5Pl89mkAeesN54r1My6QZdYzmqLK54UayWPyxtCVZKV5Z9KD59KV7wLk904htSCVAjIIHOr+vLv9hq/nUaOWix9ivFzw2+3WjvwZY6fE3a81PFd+uvi1Nk2dKy391ukmZON8kt26lsx2MPFr84Dl0xP6NUs/lfiJW0AU3iRzwqnJa3sCDFxr8yrKmo3ehqkL0MbbUqLcmW+rilfiBYlYWw8n9mBtv2Lole3BW1FRUBCfgKLETxzIUTKwuvUaaYx82eKnQne1L/aS412lbAy9hGh1Bb+O/MRaDZ0tMH52urIv72jRPgdNwk19Tgyq9M6qDqqndZn2LbHH4w0jLVEc2dm5lQqypJxsqkTN7qTJUh1CzQR7Yg851wIZGJI0Bqh6SLdRGNfGkZJp6ZpthoWLAZfC1/LVyhNK8txgmYsTqpdV+i+6G+y/qDGQiNYgJh02tURqsmoTQUDpwCWsTEimDBOMhlvx1RJgIWHfrKHM7zQHC176deKLU5LJMd5gUcjplmEmk2oaIahiwQuT7nc2R+tdAjLtJxgzC0Sh/vL09eRkUQWg8YQN4VbS5DqqmpyCanU4IWYNsp/BmN00A7NkrIf/amz/6Q+na9EUQ+H3d3OBHWaF0Qz2mRa9Co/OR5M6i7L2rV6s9sDlXUZm0YoUWIwOafXhiBCLCHKOHM2HU+mLPN5auyCr18U4uOAUAmzy7VCug4fdW4XStcXCeIMkcQinlvQ3i0ePYIKMOfY7W6CoEqfB75+8nvRdfBwJTXxZT/zqFG1/2asbfE1wBNZz/5kxkBO4R/DP+Mn+ommQLnMVCiKPOU6SFJUDSlFqtxxgkT3fEQhbK5KzGZGRF1EhMjbVUUuhSZCb2chBtS9aHZ1KEYpIKodSXvXsdLRrIvQFQ1BGHXt78NUWE11nNIohSo4AOt6gN123KIylkky1CEkLlZWNTdply2RQQRDZVZPyCS8jXHeALz25E2RQc2sFT9AU3ah1T2DZFJmC35S3O/0+MI+q8FNSwmkGXPiOhhWOxBFnmBMM+koRFCH/ucXp5SI72mVxofHcvmT62rsLdXOJqGd/NwSPVWhz0JobFDpDWSIkHwjFEnNmmbVqK5fjVz9WoiPvpW6wWZukEHGHOsOzyCVy+Z3JOwtsBZyx3TZbQt4qPqoaheTwDoxbsFvKIogvDekFanUMX65pKG0631g3LDFwiRUE0vRbozLZV8kyDTFTwjRPLDB/MMXw5fyRdWrS1rlVj0JTJkjtCJBiFVczhQ9jWbk8gCVRDQbtJfEDaHykW98WsZIT4dLT5NK9D5PkQEq7iiVMJNSJmhSyyfJ+AAM1R+u1PqbC0JPF1gxxVHFcSVPNCN8+ow+ehmpVHj00m71/SGUPqvJHygyFAuiKsBwZQCYq5rQBDL45Y05b1EdvMgZKoTseuUzTWpggsVKSc0f98qmFdwCNtxv95cVNnuYiHLfjMcbBW3wj6raD1poPBEFsdBeQcNQKUKko+0oqthAjvYiJY8HoudMj1P/iVAKuUJ0Uf19/d9b0gQ2FPnk4J8WcBYjBQce36NcaJmpgVETCIJoGfB0DWKEsr9KIgjrxggd3DrVpe1QyxtUCO23JRRw7yLkOWhzGCi04uZ0A+mbsa8JwokbE7IBXhUXUcdvaBbZLYp2KNzWnKg0bDk/wPc201RPZoRN1E/m9J3aKwTg1OexI7F6QBdGqm+yJZ5Oy4+cZWoWnGw7+K0r7MMcZF1qrzv3mJrc3mLQBEI0YLsO83XXzbKhymBxxqKNqfCwuyp0Q3OFvKqmMUEJFILFPco7wyzBfWZuXOUE2m0FRxgzM2t7KMaEP2ObW4py162DzmTUklZJVOjjTB7jlhPGtljiB42ZbayoWREMVdoZg2pMSmyIZgIlTNzLJd31JgVBCKfdOt32D10skN16F6MInc4WnrsIHGSu1hHgBd7kICVwRd14DIky8VgW1uK4+4MNWOfhRV8ElAET64HLn7Qe8e4tHokVfpZmlTP3bMl4P2zZ0ERUddWTa+LOsaa5qbfMjIXJ7K94FJqAkhe7ssFAZOKNq5lTVi/XhaBkPYKJfthyuivCnAQRHWhPz6nXN/WOz+KBRVto85XyJpQklL8VTicCJqbnhjvW2/Yt5aY3mxG8SDehFQEoiM5Sw8G6KsLhMasgohf2yY1dTwmWAWCuJBShyB1JgKDMmJhjfN8DExUdOtolpVmey+4Mhs4P9rO4dLLn/iWwUWaP7C3drgOkmnP36CXlXX8hv64J+84gi2Mv/71/WXxfpzNUVQ9p/X33jJUtJroPOGitcQ+scygHxjhZ9rl91pZ1CcjGBdP5DEoopdY5YLJZzDIFGMVDh3QLl0XS9oIJ170cZp2UolgIX4oWvVG1Bwp/vEMOowYDoZxplF3hjPH9aNp2do2ox0ZtRVzWLVzC2opkuUnZyxEJ2mctAvbf7Ahj2ixXC8zDHeqWus9lCllcCi607Qei0sS0cGVxaiy7oc3Ty8b166fXIS0pTDWt0AoFy92AnYG3P6mQsQW8olxvt3cyPoGqE5Z3GhyKkQ3AgKN8UbfqUV7I8ZscgkNyIWwkzRdD3FBZjmWi4QsWynXtqA+Vk4nu5D2b8DnXwzniLq8XpGgKLPW2FOTtBjJSBNtQFXXDigIWVYjDOgiNIYZRURY11ZGItptCyI7JQhT9RYWyM+jZSt/SaOkgV86vVqQiFVXmddQeeweQqdxCoZpDRuZMdGkkqdIZNqilOolcisIyeGLdDXc8HoukYHClGlICtJSSblU5sX6g2DiBDUqtg1SxGHoUK1/H6KNNHifDdZ6umdUCMBBxs/eQ2ZEcFeaiiIJNrm6amyBd0c2rjSKqnFTMU/O12lNUrhhWcWx0XVuds8G07kV+0759u9DCoRc28S2Bt52Xph2GGHeQwFbiarihXDMPiLSypUBtPRaJlU1RsCQMp/1N3gJC+FdLTDnFPUjPCOqaGCGwYPwmyl1PguTROByZjj8LwSBVGPTsolsjQzohgzBieZEMm6Yd7ljgp9bZpSBtSgnfmuUSbotluU8i1LvSycGCFlec9IqEq9Q1JNBKWbSKGzFqFpGZGLhlTXSnBKFipQW9P8dDBY5nDCs1Xk0vtkejYa9eKjVHOK1AlxghG24obEMVhGo4AekAeRffxly1VPYceG3VtDUwVZnBJA9VCeUYDutw1Cor4Xg1RZIEjmO4juUESX2QgAV8sVFCjKQu55RcKDpO3nFrLCHsZxCNESCKzZKCgHKQiftimRpxFEpb+g23UCSy4yeZUMykk8hIkZnVnMCxAVWXSzU6GTu84cVlzGvwAkviKAy0dpSDw5JgwY0b4/0+WU1x8zJs6RvPzz6Ie3ksjMA9pqUxUIVhPqmXPVMuO8CgWk9nviuN8jzXOxwZIlN5fsOvLOsoPYkSwm9qHmkAbbe6nDB9lGaCDJV3ZHzEa9mOU2EE6dDytq9wmPXWKlT9lBGYGn6TRd72u9YmrRWzlf6+tbC1f2vGYby5/gOKI2J8SrU6d8+CWumy+xHxQ6ziL76Yh6dVWMcYswzIzTaBgtGv5Mm//xR02TIL68LtswP+D0K4hQk6V3+vD969P5Jw3pWWDWcDAVnVcPy9/wJX1TlcXgQdm0GihyeAsDPpdxtsxyt5z1imAEQQCppfhM0MDs04EQidbTWK0C9i9Uiw4MY92YOMnO+QlQ/kSdJd6pMzeC5mZ6K+EgJxF3VfCoGPcZtKrcxBnFQfY+oySKJVqtDnzMXtRK7J9IxYI4Zz2uYLLB5IxVNdYfvQvJsWc7NO6qiu4ymiIQ5xBjJ5shtMURF87zB9n6wQ3LDUYEn4SLWtJ3ixM9XP7KRUGEkyZy5UvCTwpTycKH3GtYJRWadmUnXbngCugHJX3G3SUHAfZ/qfCtTZQwUZvXFMheH0evbyAQYYJ4mcgmBLBi7aNZ3BGR6czuH2I/gwrUrOQRcyVK+AQOen/WFxAg6loVzQACjDhI/vVxfvud2njRrGupIvRKwqa1jg4NdGhCah+sxoPUKpc1+5MxyNbiqKGaULblfh0FWkm4EQGfn8/5ZK0G8uncj52/a/rgGc7tD1exKztDufli4aPAH7cdTTkbcpIjFYj7T9ToSBkRGNMpFgrCFAsq6pyo+KeeAlaw45k7PFMF51IM9jVihrOn6z/UAhrbq0jhVZ/tHhsFMu0mWkmPpOt9sGrPhaE9jBS03eJLN4GRac6qWg+4K+IuBO9T/WNWdYVodUL1gN5UTQIitu6gHZZiW5nNijJFM1/P4xDbud0kKAz4fP5wsrSlY/CIpAWwxS5eo6TizPDShd11TnaYdD8gyTseAdsONXRWPNcOMCjCdhqOTn7Dn/F4aCUS6JUsgMmgQ16RLt+QGb6vA2efpR8na/3qofPhAil06ObDEHQ+QRJkeUQQB+zaovnSFZLSb4TP9FhiysPWUmCYeWUtkvvXv4LcXQUaMwfh2qoWmIdbHULuR2sblsyIlQNsKyVNGgRSOL605tkcWrDpeFI1h2u2uwcMGGSbUVeF4a2wPraH9JgEcMhr+t0PvYA9x+1YxcRRGkk9O46uUiuGdFse64UJ7nB+jTfdkbScqZJ/WhqGdCjwMKzRYWp89MEP+6DIMnlWBa+Z61ptR/Wr5y1coVy1N9U+80EQzu/vM+0hdMIQzbv/hfV3QNHNAow086VwD1ED30VKJMxtXPdAZPnqW2Rskwsw7lQhQ9xI339s1cea7bKvVwdyORTkSkDSZapd4rkSlzBQKlanakVSo6BQPKiJqvAPV9TvaGlPCWJi/p6FfBPbw/0yAdfhL/leZkM6Pf1HN1zosJIYSByQ+q4zZSUUtCTqOngFCxNIR8Xm2TFKRBRFQjtdpaY1kk5OZb7QMKBg46HDl+owRPR9UH9ppVB04y6lBwd0Q3tv4HnIXh5+7ugLYrDLPTFN3jUB/rvboGjUwv14Sj1snUE43c0XfogZPB6bJqXnLOK+bpSrsnz45VjHuuvrF/kM78p6kB+Mj0LrG31zqZv0lUdvSNpLqdI5PjovIlp2lXoBtb3P2lhoy+yip/e7bD0RfTroVAVsfqOF5bI3htDc0vLjrmBhxTzulhsXeOXeyCzdisS99uOoi1DeGB86kSoKNGLfbJkSnl3tDXU+vRylO/VczaJfsTCnRgveWcHruvcOKPiEtjYvz2Rry5bitnva8VdNDKXO2L8Ycv8gOOMAW8IlC5+iAHjiC7FdME3+iKA1gI9kJXLr3Ju5LALH9jsEjzWahaL9lzNdDeV4f/1g71AoccTahq/8gQ1L8bBfRj4HdgulADAXTT7E1QJZAa9wkUzEi+Uxx4iaFctnwIEXEASK1SDldtFRiDOYY1blz5CbEcfXg2I1L0FzdSdvQsP9pUOvYTgBL4Pska4COmWyYC32J+IkP+0L6VtlLX68Lr6RoCIHoh3gdHo3ILPB3BLYLcLG8cElh8vK/UbgutgMMhgI5zDPBmhx5+anj40LvyKh6ihoKqOceFbp8QhUXkcMLhHkR2kNa2j5zgHQHfljgXTviBuJm+mzuQyt6SpxHw3W8RrUQU4kSCFFHmeIDX4qgFvpTNXYoceDpAoRbdxJdnGPfrQFJIa5UYDEU6NGIxQvOLCb6jiZXPK4CBz8QmKwNlM/+eUpEqmalU9KIOvpRdaygXCPzV2NiH1L5Tz9gv6SBhTSqdgMkQ/7cl4ZfwSxCZEb3xcNdojBZteOHnGW7RZKqoCd2y9E9lVTeGzOeZQnDSlZih6Mkpz7viiGCHCrToAfWV3FCRGFDltVQw550MSLGLP2qHLhnINRLrNCzRJcgeK9vBSPDD53lGCdKVODOiOyXirmhk1Umhga+JG9wm6FRcRwJFNz2MaRV+yfCyptcakFAfOlc/lWt5ItCR6qnQPanvDdGrH3CpnsjUnx3aJ9g7dJh0811e5I9eCI7Jn1pok02FBEf7tUkfgeAVyR2XWFo1zcLPVUf+CtfsIO0B+lzHCET5gHOhfelnXmg7WegSnJsKTScqk/At0/tUPrRNNjMYq6qi+PmOPBlCF9WfdJwh5WRNbuyFMNjGlPsHxo2uSoSEJlN74TSWSMzVa9lPfYycB3FrtEQ3SRIESfvlWeYCHQX9LWaJLWxSQkfK13Wz5c8SBpKTnsQ7Knp3btiDn/Jj3Kb8pZEdd0EIqUhvMvbp54ji2g6w5+VL8MfpdN/FAO6oCr6F/sx4l9GwTjv+Nrn0z3yb3C7/RRDk6ailz1j0/kzh2tMXJTpCu3EuPzeK2frHEfpql/z8/ZHhRf79pydumpkPblXH0BAzxH7ELW5Xnlhx7M5HvFWsMVYRt4sUTmRrwT/8UCzRFrs4w9aCt9vS4Vx02+y/htNuBB/tC3A67Qy+4YCuYNzDM/NqY8qWGakMRBRcET0XjGh4cy2QKIMSohZZVZQkRrfdqIY/Rmoslk63iCcHdSGoeNfTgNGzeEfGJ4uN/DjPZ2XTtcJksGwJZMY4ng47Ubz5YrtWibCTStPIBAto+7dIsn+swXnDPDJZihsXkGmf7EY0x9VX9ij5iAYxozu0gJ2XJW9qkNJ3Orasa6ojsrTCqmbWC+qDkf7uaZlXaKIfOUIh30JLynQG6PcaVrSDcavhKhJWqs76zYW3OjoP+x3MDxWWwBKDy/V2L6bFurup9H+NHTXbjUYbptTQZmGy3OAaT1IDlHKmAx4K3Q58FRoU8MdQHpk7zBaXfWCU8cWTSViQuPi9HeI2DAsZ5IuphGFcLp06TyD9GNOMT56pjCD3JQnuj5ZhPw70lnO78IrL6QcupfeZLkLr557Tu51CpcuDgD3elmUF35mfLc3aKJC0C4Mh9KwkQRJvezicvpcMT4TzEaD5s8+7gYMrfBy1Hq8kaATk2sx7Y/RBfgJbl+8kcNGvyeODP/1wXjta+4IrO3DHr/Uu0Q/MhjLfEgF9gt4neuKDPkgZFOPlRXRNaGHq/ZkBevMrxkKvfNBX+muKELTfmPEQU60UmAKLsP4eTwGAtDo2LlLTDN0yGZgikFxGqiqz7ZxPqK/pO1iClCwbUL0CBaLFAedLyPWoKkcPpeghsP2TYJ0giqpVBeUI6pb5MFMFXoiUpPs+lHqscow6glQAyAFU35umPAjVeHAOE7XALG2ry5LOXeMZZo8e3Zts+KildnM10zKvz4jRBgOwInoK+BA47R3nR67jyL/Y1X7r5PRPmeB/fyN/qEp4B97hh5WppF2jlWheTLzcUky429ArwyqjVbtVEZoqTwttJHPmGwsraqiU9EiRBIHHIfE4D/Y+MZWYOAMC4UAXoDkF9hcqvcl4BKoIkE2oGjl4iCIilN9qvyD2jxuUFe/pVvXkbiwkBukJlFYuwnqUwOnZm83jCYcXJjhnSJWiJObtNBkNaVVUJcAQYLuSdudOcAl7KzKUwNO90Gc64Dk6EhntiFpsOWayZvm9jSreeDhokZSLhiQmHKX9/UvuZKJsmMfWhOqtFSTa0Vi6c6WPmLABRvJdFbewbOGtynoklYiBbBQ4PVg5+xiaiCIuvdqsoj1xhOMmtpOebrgcmplgSB6w5Qm3MI+nRDl5arN5sHkbUPW4wmZOMiqpSIkWsoaWDRrt5lTA8JVjdfc8bDnyp4zvG+DOMWh1MKM9CElIJg3GxVhwtWKY2slo4VXL0iWBKZAHi5TafNfaKgw2RYEX2VPOJ4PRMF2mH43JKLBBGLqDizEZ94khFGpfBmUPMkyG+5cM+YA4og6j37De2Qk4WhIUhQI3Rpr1Oi0Xvg1+gu8zhOm8CnZL2udGUaZbtNclbd49UVc8OjrOB0+uZqu+6QtxyvKpuGxLlu9vChiTGp6Rea4YgKeQ5CiuFGkL0kDoGpphZhD4xuX3uGHTvmh0cHJ5OUClCSX5FfvZZezp03IT57TdVqNxcjA+jQaN+6t+ZtHMuEezFrPqQ/GnH/ZPLFT17JvkN2Pd1jmqDJTfnkz2qXYRDf8u8zzZKtAeioQUHKTR/JTOkjkHS0lL4MA/X1atuZ4+yP0jzqkYnz7AZKTr7VAEiKy45M3XNvZCb4TvMKr3SMh03Xe89pmQS8p0m8AIqVmSL5lPk5GevZCXn117D608S8RRWr87HrQry2BZ5nnq8gcuwN5w08JwlDiN7JlP9SVNplr1X0dcdFjqAIKzT33GVybsO2gULUtlUNJBAZ2M/1K30gcKEsISY4SJWM7i3z9AqV/SqGhsAtwAyNyvv0sQIvSOdoiIYw/b27PMwtpPP+zr0DHNy18PMwAQOXz4AGp/fsY0xvPZX9sBUqIUivUIQir76wOiwM/GsgNCjoNsKINZEk2CakanWeYXmRcEBE6CkGVpgsjl5zGSkexlIkP+aGxm3ZY4Art70ZWEYmC6yswYptGbm7GbWxmk/nQpA27Njxv9JYvdLLREuMzFVLeXbD8281SOdHQ+C2TLs9vteuwdTduEQ9VJ6s0VTfJNPZxEh/1+J1Q0QdhJuOvOltvpZ0syqhtiiE80a+zpDBlJkmLZF7eyI50ooStX65O1Sq3JzRvtNcWHfDXXqooqnjJfOyQJ5kxyPamP2N4KG0nL1jKI/OnBw3GrVUuG3GiJprNRHYtUXYI0qxgjUBvNJBQ8DFL++x8IxZAIXS6zUnr7P4J6EQyOwuJMpVxiVh2ynhALOWVMFKz+9r/DHDRd4zLg3r/xXY34w1e3ssu/tus6dDQk25FK8wh1cDzbiZnfb1MIeUKJTAyGj3SSZLZvYplSBu2n++7apnTBy6vzW8NF1HT2tvzQ9xnA00QcKBoMhpNhMmmYOk9KqcSkmj3FsLQXS72hNQRc6rqAj8Ia42V6t0W6PIP+7md5IejyTsw3RTMpWi1JKxR5TXBlXqAZ9vFTr3qqlTBpKqBx4rEIZtwcS5U4wP2WJkk0B1nGKmEGefBflP2uG4DUAtAxPUTg7xX/diNnhoFAbIVMwzvmPhCAVjoIaiJ0pwWppZkGlxmrzT28T4mwNmMHnIVKW6qYOOAttHEjKiZ9eOVt9hPQZ+VX6fva3XFaJBRU/z+hS+8Vn6yjQgJ6sdxBV7YwwJtoHfqMWFrlSGFsifAb8uUEWlhwaLBzTE8nnUCIzzUSdrEELI+6At8V93ajBLFsquDjw1RX3bS9uABqwl5+hlST2yLCs35cDp863E03mrVmq39u2DDMY7ybJWlighRDEIY7Om1YBPF819BkBPrWOGMQwpRxQwQh2TSRWECZq1LucI7MV4RIJg6izLNEZHO63ovjZQhM1+uwBxBmqqUEgZ1KuSPbOciGjiwUgE3kuzomMBgpfGyQCuM59ZZqyiwI7LMQAoSHULdsLna0CcCUmLa4p8EufjvGiqbimciQ096XRJELhF2xquf+40ptTzCvo1xkzdIw1rStBiggqrucnQIpYSF/lxnRwELpJyiSCIkzB0jUNBvrLIJky0JSAcUqRakZxvP1e8aEhwiovMIK6TSOFonKw9m0fBWXElBtb89zGrkALGJxgpATcOYHpqGh2SZA98cVuBjgMi1JH87ScrKhTQAPvHnQ+WA4zlVrXpymdpSxvoRu6DduzKYzjtbwnCrBuJ+TnNMngLwL8r7TcZ6gpvjrpQK6gi2k7fZzzz3x/lEckAnnLc4c3IX2BwxjWJtUa+uB50eB58cz4x64BEdrw5tDJvCXv7LkDV/5Yqh3+PaPw4crK/fKIMBFe5pGYU9ZXN79bQN8/QQK5nd6B3U/swMF50KdeMjgySVGowkQ+PlHqXdYg+BPHbYHwMxb40LoTzJ0nMcb8+CMhiRsWDPaH9q6fkeoBuVjMP5aTuYSMNlAIebJq+E/usEmKVMMpgkIymoKOkHS29bwvjci3EB8SfG0eMctbF+XImJw3BG8jJx+zSZP3HsvlHXD4cEhibFbOOTbKhhBNu4HGPgZ5i2NHx4GRjZ9Hni8PsysAqDF/Jb47sOCQf9rvdy6jPYC3T8bbnPhkc4Pv+1hBI+i9+O1oADcZnIULHvO3F193oMxCTKcfR9vPDPjqKtAbt+7e7PR04fPGmHUKpmPo2HCdz3tTqEGXDrU9eu7DjTf3uBtzsOFq3zy4oPbYvhnfu7f+ts+wQWhIf3fxs1n8IXwEyyhDP5lq7l2d9QiYLJV3ZFGa1IJLStu3DMu/Hk6/HvEEZwEnzyD9dFO9LAETiSwPjo5wYxVC2FrWOlry45s18QoT/YZ8dGPKUGyaAnBsOs8+8wfFXsh4WrTHNcalxu/WRwJSvDJg+3QEoWdyXo43Ru2Lco5l7blayK/NdmINR1ZzD5alPGdBk/UEE737Y+TVEXIIbXv3rW/OxBAH9uqXNAWq4cIu6eUvC8LIIBKifC0lpm9CKXAF/NfylWz0TnthjjiSyqPk2TMoJHD3GMUIw9uReg4k3hOtT5CQINq5RZZV9znuo2NlKNt2nfrQ5xRSpkTojkcCpocMnhhN5efc5YYK4xmYr5SKRZLXBd0fSsw9raV+Z5z7lktxv5aoQBGj4hPO+Dn4S5lzP+debf+Zp/H1NT9WqM/xfw93d56cy+ajFHWDgXsucNetfqyfxJvxTTjOwOEvXAFPQmNYfs1wHrmKDHgDb5K808arq3ODgDhAxbwyho9FFAwvHuN5QfzVTz1Qv05KFzm7ewP5j32yezpPt947SRJzDf6W+Dqu6dORmfSZf5zlzIn5q07TWD27rkguQgenLtf76x1ewHZBN6B+4CLKkcB0ihCYH17/k5ldvd5t9kXf/eAC847GoDHV/ZLiie5d07Wz6fNbHygHURFTK4OTlaVc49Xs6+SawetmDiFWqZDUUMWM4sv6RcJ50HAYeO66Y04a3oYWhyc5ya5Pnv2QvbOFYIlkxymGU+QAJfb1t+VRwzcVnvYhcN3wvfzXftMnhjlfrYn3WHCnjKDFNQ4U5d92pLPph+42Zf9TVV+0kvSbfU4HD0GvoiNZfRwlAm3xuuyolmOjE6vNXOd0nzNnDa5oVv+oOq3P96ZVK13Dikla3ehQCGsNCjXmgrHstCsLRfiEN+LskbfWE/kSKxnwj3rfYB9+Fr8EwrFxtH6/0+mWWxGGzBWtcLasCbRhjW7a9Xyy4YrjP84Ic4lAu1zImmOunT4MGC2fOxMN0jFd+80YSuLTt8Mvas1irH5r0wvZpp3Fp5KqCE2TLbeXL/bhO2iqk3veTG80py/cE8UCYArStcBb8EX8WWFoFe+LjtlLzQgsCApKkA0JFGXQGqZpf6MkSOo/Bb6EIL3XRYECA5UVqWiipRkTCLL6+HkQrYrie+al8W7xqW0TEtOshIV+vig8mhRxNID5Yt7PGakT8Wo3L/Wli4ZzVI41apsYQmhjbhyXuH1SyYOWeT94/uG6d7UU6Zh3znueecj8pm04bZQgC1aXis2x2ejTQzTMZtvzBxk0ZkxiWk7Xvy236qG2Afy72igRqzBTDBpXE/kO/Tf+hLSwJGQ6ZM3mp6osTE3DVlwk/1bqS13U0PhH8E/52kvmD7fDSmeF3JuAlHXyzSzThKLNgnit4sZ+YiCSuCaOnCLy5NcgdT7DgF+z6eYjkjAkx3h4zbClaYZEVE6r9rWaVQG46zvR2BnHOVsbOC4o8RQaKqknlJXxxRvPPEupJ9dvqZbjjCraJr2I41COrLvaDSH0VrHEoJiyvseES6RLuSpHkwtWVaOykkC0iJxpOZX9CXaH5YBb2gw0z2g/DFVrs/iUlRXR5X7A6Wm0w6DPSp2oniRIUNOEHV4/nM9VLThBnxmzfqQM9bnuFsp7bbDvPdRVpUk00DNU6y3rhtDR/BHGwjD4pLaqRGHRMoPKU4v5QH3MPnOqmbyLNerO5tUboEmokQIFNM2x1yy0GZdZvCFvRr77RihbHtH+GmmEMkesWXkenswB+lZQcC5tw6rOhzhKtiNwIcHN+yQSniHTuIw4WPelWxPzEkhyFaltgHD0d9WnU88Kv/YwQYOHI4MuWDCvL56fQrjxXfm9SGeuHt4vDt5BwMt/Fryc7yJkaWL6bgT+uVMZlQFrXRkL/S9t/Cp/2NToFt4GLXpf0GmomX2DYKOjrpVeHbkJrAUf1Bcx/4DDFB+3vG2+jJY+mdeCFUTJBCAKcaUsWvPY/TyS1AOwWlzSN8wHrbf43MHX9sE2GBa2Wdv9Fxx7YXMrZ8rcjjJc2CGvmnd5fXC4QC0KAnQATviuFwYCcw7j2KF5y8ALZKcvx3u2xldJiTQc17RZ5qvgShXqDWe4z45X3wEL8PLfEa4yNNJ40B+qxHNsMU5SizhgYwYmEBUGFAEMj94F+7ctWLWtGqJo6FxSrX2eAWrC7gkWY1WeAXT0NNyznc8wHKFIB2FeEi9DCX73kDNIfaDL56Ev7hYbPJb1bGjJh6tBZqKvKrPY7D9ilO5gCzxq2lw0syRPNpuGJFTLiWxbYeQJtpEToNXXynf2hscQ3hrSEpTZnzvZM8SiMXO9OU4CxAyS2OFCTWcrGa/u+9em/xjc/7w+Wb3r7aevGmR9y5uuLD5yf77M38M1ENcHo0quUUQoAHJ7Il1mX8UBkRNtm5mT8AwKEVS3JOe1m6oN4m+Nz5JHQ13uSCH9PXHCbn6tnISUaw37+WfBi1LBMxsp+flB16VIWP4m6LYA+WCzdvSNeeGUUXxrDxu8ctb9CAreNxpfXiGeHCq4xRcfyd2P9yC7enzI88Ps1dREndsXYHTq+cv/GOfxLNOPlv2S8fUOOH4+e2ODFZhjYd9m+RMjiRdGcNQCnGYAg1zP9Y9HS6UNttujFPvrBb43svS7YSSBO5h03ZcL5wodU0cTtutQUqF8lwJqy5vdNmNxSjjilZEgzGfIvmg+KBhWh0yc/vA1uTzDM2M6/m2162Rr6X+WyrdheFgsqQbD4fbVTuMAsc0dZ4RBFn+0qaoAbypdxVH22j3muygVasNj9pUrbPGTZNVO/lpcFOS/AtgHa4bRwXMTG7BIifeB/ITLT10J5NnQIY/blq4wJVdcK+AncGqU7UKu/RCrFgtgYVhEqi/pDdLPvF+aZrxYaAdE9Odv6uawr3tLfRnJUBGaaCLTZrd3G48GYx4gG+94s81blGqN3Pry74pX2RkAlIWk7UnM1XQJpONMpWGJvMpwbCX6j7ltAnco0Qj0i81uv8oXDhqJUI06L/t3FKKJo2zjUftu7fyQ1f5Vc3ikxATLUaEqHks5B8S3Hu+usGLyEfECYs0pIqyjvc3lv5oH3CbdErrrngLyGr+2cVg5sPz+LqYyJdfUdfY5vm5MzMZerx8EICdehH4Bn7vTZy6nR3cYqnQiYccBsooiK5hNp2zQcZrf9OxUD6RF2/K9gg0rlIOKUaK8I6VcQoGUSTtELqv2Cz/hs/E5CoyRJ2q1+V/RSlFK03rH11EVRY8uVlMdb0Cx5vRJy+sTkU1PjN860TXDyDxVymlNTyAoKrPLgkNw721/1Isq/+GV8diwzpEprpMYDMXosrCe049F7XXfEEWSWSzKArtuLG4fjJd48vAOzzjJldm2bnrSTr6hq90sYEvVDH6nGwyYSCb54xWUk8TjHykMg31dK5+QqT2Qr41LKU5hlubIgmrUhmNO9VS1JhbxJUbcCgMqRiyezeFIlqmd+yzNWyoB37K+v9NBfYLrFR/7Meec2mtzRzKAjvabtN05VcMKPXlfrPjE4AKjtyc3qnZ97MNPqQ+XKeubK6YTAiOhQwLnfYKkqqF+GDzOiaDQvFXjtZGoR13paSgWA3lUhr47kXSGymrDG2jeYo1IDJhvAxWDlPSjIk/Bo5wm/Mcg+zclZWOvqCaj2zgDfmM3uUKZ2HgCncZzaOcGugqizcZYABnWaqB3p0QjDIUa2eWmdfKMIsw1KE862qKO2eIoDDTATew9i8uIfGm5k1yCZhTNRWK42rIksgM4kgh9N4O9pbiTTcWutd0/m3cjTnTm3+zSB43OBsAWJaqEajqSmB0TdgLFVDP2XTTbAFdhKzGAMlNuQnTS8HEGhb2j+jdeeu+loKalbaUMD5K/Qi1o8CRLdPuLdsp72wT96+gjyVx3VFAcX2MidLB0gJqNW25rpn3GxLhuqzasqc1NKvJcnZUzm1FhndQsUcmjfZqsFofeahnMpsi+zVhRbvQ2ZXunbychWXKpJaxhHAZJgTMcn1qHzj9Ol/wt4rKroT8biAtcfWGk8RAKAHF63o+xDmthgoJZfTQc8N+vJEjwyAPxo+YfFKM0RYY1mspCNyljOC+lbNrc+Y9NbFyRrwuB4lDGC4GtKmP82kCnFCknVC4wYs2akeBN0WJ1pVWoaXOQU64dnQoiLgmmvXTI2V/oobqeYVQIksbRqP9eptjbZzVGQTZFgHnLCUlW8GUC62hPMHXCV/EA6DMuYhJ2o7geibOdNut9nwb5aJMBmVOZDdtNZMvuq7W0EaUOs4AzaiPmKa+IndPOkfh7BJz4wz7BqSXKcrQ2+U+RD86B3m+5Uzm8GlyArV3zM/rza1lETyU5aVmNyjpp1U35fnAdZzx1raYiScGzPy0Wo34sQpM6fDc5VYmHtEfHCKvYwnbw59OjoAWWjzuxibn/oYkLe/tCBm4YBqfdqJtRYiPncxaZV9FbAB5POJS9zgEolxrIQgc8V1L46wS5YEnd2vX8JBFKSACguKqPMYlUZU12Erl166zvAkF0Eau2xPtbVADdUDOoFq9yqtI5fJl3K9R7YSM4Lcy04XJwo2jbt2VrbKk9Bh4Ms8AJMVyXQEXwVCELDAEzTJXHvXlHU+hkIrfoWTvP/0yeTcaIVJyIcf1YRBxqKH74tjVV1cER4UGcqcvN8XckG/ejQtQcxmkjr0ipGgF7VUhvgrviwOMPZYTyHFFTkWrdDcVSWSIknSK+/sW1J+LoGjqiGHergko93foIJqZMJBr4I9o9JRxCK34w3LMnJ4LoYwafGc3OrEzCe0kKfIdnOrSOlF7x323rprqpf/tD7/J7xTOnCn199PWqER8+0JeNP3WSiBCt0dzUR7rSDFpezd4onSW81hujoI0OfwqHAILCBwf5tc9zUDdFooJmKeviMGNXtw0SjrIFbrTMqW4g/4FQz0RHLh+51DugJo+M2wgCguY3SyLqXHLmZiZsq8TNq1IIZ25TenTBx+x7n51nwEEOJxD4uX2Mz/IJbNTMrSkrt9VBPMfF4T/rP7CAj6bzM8hUNCmIZOSyZlN5pTURWQzPSSuvN/qdG4XqKDkykr2ZmGMXn72XFlRJqKEAjq36LTFRCRgHxet9Iv69Gj7oe+OcwqxQ8TuvHcz496kXrOqy5C8/anQKiH4NnTnEteTpfw51gjzto9ehDELhRPGRNJGHv//xktxISdB7l020ulo8GDpYQORkyTHsldp8f5wP/8RdvaEniJfuPpe68U7o1JVzFqqLnOdJv22QKt0rPHL+b7YgY3DiJRq9GgRG2hP+O1SbHtqkakpdCMIBQP+eMuTh80tzW2CJDB0yIsiS9haxaspxXrHIKYoc6Soq1QScTW/z3P4rJp/GhoeKZ02YASXndl0t1Lt7Se6UUIdiLhwf5qsERM3P47sF4lUcvaZN6hEpteNHVwoFa6f5PIB9cDPs40z+4qFjTncB5UpY0ZWO1mcxC1tnaCoFUkLeiY9Y4cS7aUKgigDr59NHl99Se1ZL7vV9FxdUercHgAJFFzx0gmEldHfJ20ebsQMt7832brIOtpRoMg+BO+wU9aBjiXxwhYKtJjcuomSS6HgiV675+uJIu10VOUEDREbfRsCM+45D7hfggMvXVGVo7DMHdsIX6FsxwtG66zmxEWCJtVY6DGPmlBEUFB15oQ5qKZAgcRuZr7XFU8gelEIQTGD6NcAo/iWKYZMa2sW+I1zt/MskwxogXzhQqHYkHSVP1I+ilYkT4/UGRQlvWCuDvQUhg00M3cNyeYpsLKc9RXYBZdQfa3uTkLm9TWMWYgJzUicG42srIgEp+X4Rj2+QVYwRvJoj0uMY4un80r75gyjT/BqnCYXhcLOeEHgEqPgpGDN19xlwRNgSQ9+H5RXBWe4k/d6luVJnMaJDYKkRN5cC9+MijfrPCWLbgM6YS1f66uzxVCRzzxJ+MSbFSRJ7FkPZJtV64AYWeZZtUzlSgQkBsk5LZqTPHKSAIkWtBOQZ1lj2m/F2RA9/rDvNopK2TJyFflLFphcRM1M+iK5idUEIfvliuRP3ZEKmguG6XlG1CVvPBTWYntSMXDSJQ3BTlqL3K2TuAKbYpWCGYJ40GzlVbeguI2uQZ5q8i92jumbUXXEnxxOPG1U+f3LjzZPGFVX/LmsbRtVrnta8V8SG+qPFj+2fjiqFFQxVZ3RbU3XlydcuFh44rXC0vbLw08y/tf8IiCnRxjJzEh04dRbZPlIukgfd5ava8uS3P9UWhbpQLrSe3/PRZ6/KCXq1vnL6GuvSYc2cortp+ztiAJzwnyzC7pqDvLVX5DA58ewn1QOfLn+/jFz4OOD6GhzcJ9f6n+F3Xh5nM30GvBAMjVZd1OeZ7hDDREqg5BEe4yn6f6oyh1bC3KEh8wRJX6XYVFC1IQgyZQbW6A9z+jLe0NTEidouqlKAm8NqX2lsVXRJ72VfUW70hdmxmwXL/qKnJvQKI3WBZVysn18XUPIQbFjZuPEpYUs0dwbVspFP4qTOA4MoSrMIKr3x/AxxpZmP2oUpVxqzdFE900aCHc2SODSjIS9/zg4EGOVerODSfZUZreU75YeRBnwwZW7KiLfb8qSsqrwPJLkuAxRcPqCl41X3Wbk6vptN5wYj3Dj94WGbBaTVJYj2yZv8MZF45dzfSF8FG4HIF1j9otO80Zgz9SktGTsGUxPWR9EmbG9FrB/HuBAA6y87auUqziluotwQ4BhpoPhtblXIM2nbaOkSBZPZJ771hh+7JmpX5BA2bAUlqI52Q5gGnE4Mn6IMlTKOAU7Ksk0uT4uIE9J8Ip4ZPt5oFwSee445QQ7xhzwca/0vSazw6dJToSYPfFsypYTJtJmrUdSXIx303wF3XL8SCqgUnUJbty6zoKqKoxjxw3yytWGAiv9kfBJoAkmF9lu6nBDKID8TOXAbrvMxrsy8lpkcuuROHDjnQ0hNpDRepRlB8/srnczhmJ5mY23S8hGtNzakuBeQ49Ej3dm61HirDNbXfBuNQ2Jl5HZ3dz2gYUULk8Cml22gVc95Hty+bsz5xHnSUJrl13c67wrwZ5cZ+GRRJ4nEa1d8fw5812S+EAjoJGAMIIywNYmvQWAy5JQoyhfIio0WRFcRRZ/CkhxhugLD/miwhbrAlPEpfPR9Gz55rttGpoDnoTxZvpy16zbsm4P+Pr0KMPOASamlwtrgspLgRjfnrMZ1fgbJXXFu/G5Hg9OKwrTem4KOhTP5JSSVair7QtiJG3d/PwbPxcf+jzSCi1iRybuVXJSBIQz6o6VipXukfeKKokCAvn3WQe5a5qO91UiaAJSEAzI85E4kx2KveBdNlKne6ZSm4iTZWejOICs0vV2mC/kLzauwI/0aHykBUE9iLjpeaYjzbLE2BVEAyGgF61U8g5I9/BApBDip6o68JedVBzSgbeH2nOCqzu1WjBbUbQSqX2PYCEVbj4PILV1sO0eLsGFEEMutsNDu9BGB9t/B0P6ia7n/m7vxNq7CDli0npFzjMn2tjDz+vkqm2rB0NxRP8Ms6SaNVnCtR+wB+tyLUswhpYdJJanP629w8o87CzQV8/Kb2fiVDp0wht9b20fczo9cm9aB97vyNJ51WHdJFYIcZYNjIX7jK1FaUyIWKRINqSEA2OaD4LCq7wN8EjXb1Z7psgieNxUZd+Veeq6fc/bI92jA5HGykEkzyijJ0XMbMipMB7V7hmS1qDA5ip7SVUVpQ6uU/pJ09DId+2T4cmWmvTVLTzwDnBz0NEOo4SUAK321TzBGnVhAvbFxKL63taVjjbVffV6TdFHpmLNZLQuuN3iMySmy5hok41jYw1VJmtMUk4nSkzjoL+Gm8idjpy7CS5qdHddoVg4atuVfAE0UMaUPsW8+uDEGoipaYdZQGtNyindOIcaZJV29R/fLBrm4BgZyA4t2XmfdhwcRxHZ6jGkEcWOs71YakvihXMYkMy+dUNAMsWdTZK4rRu/H71GOhS5XtaFw8wAkWLTyW1910XVuopTTc3emhNXXZ4LMUPOkvUk3DzEbomxf+szR9VxEoOj0dqb5ozcGQmfHsefyuL2QAGp8ls38MootKyYJtKjimr4eqO0SNp72jyai3P9yQfYevNEGF3kZKsnh3CXWc45xrFRc//TSxdt6NVsa262lTrKetsn7bO2jiJrfijWmlbZRO1521nlaf1/6QuV2CO3glCV46CxIaNFyUaEHGsLJSSOLemo3HRae/vlaovwbf+CR9JXw8prEZcKoCrej6eJ44W1GSXh6TVN0g3d6TMGXc0zC6vJYNrNavHpmZhqOayUftgBEDLW9oL/CCYbJVAgk9V5XzdXO877UZPknullNr+P76AdnoET0M2qqHg6BjikNSsHzcTooh1fsaVcloLUCfRzabC904OCz3vQZc4eysISEgm/IGiHIWsaVgJayhIIS46xFIHUuS9+Q7FYzKeefIysRzBIeYSWjXNupFDapddUI0RxHNd3Qx3KGNuIKvc3FScaY+QYjCaz+dJoxOv6jBIyjAm2MRZd83SfVFUCBmuySjkCyx5JgqExQiFF0QQCV4A5LZb2POO6VxVjEudjiCmp6yN1AetvOvIZwjqAUKudHrXqbvPjSDx8MNBVBJQsKO0I9vUoKHAL/drEWM4eiQcBAQTxz8nTJOM9F9GgOyO2e+sIJbpT+mvfvlsYbqDF64XzFwo3rhRuzVk9lxEAeYyRLTZO+fSQEp514JvQuljnQXbFdvKKOZQPeq/2RBV3RZTplhuyK48qDmCuZuyy+JLA00eer3PpzRVLtOfUJ7HsU0esDpqKFZZarsSOQ63xphEZ+id+H5ZhYxjn5rm1kMvU2OEkDo0G4wT1WEKBRxLVS8jMSUPJJAu//A3L1H0Xiiip4Gem8thdgWYzwLjTj61LAnWd7az9NkkJ7ejbvu2jl0SB42TDkLkdoxu2mZq29OICxqIjBMGlT5i+nHdpudGECm2AKH/snkcb21A6idhArDc+OxJPbCRmZBO/BwEBAEInv3fsnyN/edN/7wwhNwAA1PX+vRYAoKGj/9dme36WfZT6AAB0cAAAAAGQmI1e2p/uJGYvvToE8l/AmDSCsHCqasje/ZxPCTTLEl0vc8/S3URv9lC18lVTBk9/8g+4Vw6JHim+kPIj4RMtwiejJxiT8KyAGqW+pJ7oeKLgi04EC6lmOUcy0PjUV4F7CQM39C4c0V2i8/HZyB9Nok+5l7rLoK/ZyA6fPs0sevb7SKe5sXc/6WnkJznFP29dIBUzBhGR8oOx7p8whHqt5suWEQYQK2t3NYwaT/VODmSSXuDGCS8kFeyCSdpRrAfTUJODXFq/ip0rHDgrDA9CmH4ksO4+kHIrhXGRca156zZB7d8Pi/oaBvWF7lwf4YhdzWhaVB7+ynpmmUrlyJ7MBWE58lQa3sU0GZ/mAlXfDDG4XTjcuTGRU7fFl6jOJ1Rfw57nkgSWnz9dKvzZOuJRfDVV41so2mdVM+ovfwNBxdw/WXNyNEIuS9V3eBjjJuZmX6/CDiwx6/AVTdRlXDNgYdGMq0naFdt2Jj7G1IWqcv4N5tUx5DHry/8vMjJuWcwxC/gmhUtWUWchu4TxygrOmckOVRpFNCa8RxZkCVHMgCUSzG+UZxU18ipn50+5hA3q1aWT6NKk7tWh4MY8n0u/tph9ksibybouhIg7V/1RXylSKL4rtnUgcsshXm6m2MaJWcvjKBcRk/VU4VpRLnG+VppTIq8JSjvVi3HTSlCnmyp/K3u+g46K40Vpha2uvDJxmO5PZ69CX5A7rgwg3Gs9tybULca99txGSBkjqzHXXRVZn/bNbYJ9MyXHueY0u9YF0SmVhOSQ0Oh8cAq+RZOPuCePIeksLg1p2Yld529V3qHgQGAYX2sz2oYr3xzMqtNEDgfVytT7A8pMAg8HUsMhHEFXvgFBCLAfmdSRqqupXFMyRUIob/l+bLp2NfoHQvkGZLB6Uwpt11kN4b7f4QhiWJrGNUCENEyJlPMUiZKiLnj7nluKSUoUpcMTH53VtevafvGdCLAYxGAQiwliOZ7/KskkOMhjAXAV2CE4XIfBIxuOmgaBpV40zEMmHcsoCwJIUwAMmJoBB1HmIYDU6kXLcxG9LTZjgCB7MYGpY1ggzFkkkLqJDeLk4oBtinFBms7N04gP5sUIyGvJhLh+hBSNbIaJKWk3CrbBPG+nzdb8Z3sVV1Bz58GXwrwMfpNnqLxjCK8Xk8iRleEN1qbqyms40DYPr7ahJG8xVSVBR3ljEvbjdo/+bk2Q1qSiuVo5qusY6vKGIRXrN6uu8vpteUupMDbTyLF55Tku/67hWCuG964HV+7cjTdBhFkihJoQO4rLJZ+vTwELeO3qGhUFCuGhi8FC0TTBKHlNRSrUDlutfYUZ/IBNnlktx4ypbdaZGzes1v0KskFsASuSW6zOtWWlP5QgH2X47DQo4qgyenXrpAEwIg18qF2Qxf/zoGepLb8/ECo5hzgK';
  }

  /*
   * Avisos e painéis dos scripts deste projeto: eles mantêm a fonte própria.
   * Nos avisos, o que fica dentro herda a fonte do aviso. O painel da Busca de
   * Palavras tem fontes diferentes em cada parte (o campo usa a Monaco), por
   * isso tudo dentro dele fica de fora da troca.
   */
  const AVISOS_DOS_SCRIPTS = [
    'trocar-fontes-aviso', 'controle-de-video-aviso', 'controle-de-video-progresso', 'modo-teatro-aviso',
    'mega-aviso', 'reddit-aviso', 'busca-de-palavras-aviso', 'modo-escuro-aviso'
  ];
  const PAINEIS_DOS_SCRIPTS = ['busca-de-palavras-painel'];

  /*
   * Quem mantém a fonte do site. Pense na regra da fonte como o uniforme do
   * time: todo mundo veste a Lexend, menos os goleiros desta lista, que ficam
   * com a camisa do próprio site. Na prática, a regra da Lexend não vale para
   * esses elementos (:not), e eles ficam com o que o site escolheu.
   * As buscas por pedaços do nome da classe ("icon", "mono") valem só para o
   * próprio elemento, que o navegador confere depressa.
   */
  function proprios () {
    const lista = ['input[type="password"]'];
    iconesDoSite.forEach((sel) => lista.push(sel));
    AVISOS_DOS_SCRIPTS.forEach((id) => lista.push('#' + id));
    PAINEIS_DOS_SCRIPTS.forEach((id) => lista.push('#' + id, '#' + id + ' *'));
    if (OPCOES.manterCodigo) {
      lista.push(
        'code', 'pre', 'kbd', 'samp', 'tt', 'var', 'xmp', 'listing',
        '[class*="mono" i]', '[class*="code" i]',
        '.monaco-editor', '.cm-editor', '.CodeMirror', '.ace_editor'
      );
    }
    if (OPCOES.manterIcones) {
      lista.push(
        '[class*="icon" i]', '[class*="symbol" i]', '[class*="glyph" i]',
        '[class^="fa-"]', '[class*=" fa-"]', '.fa', '.fas', '.far', '.fab', '.fal', '.fad',
        '[class^="bi-"]', '[class*=" bi-"]', '[data-icon]',
        ':empty:not(input, textarea, select)'
      );
    }
    if (OPCOES.manterFormulas) {
      /* Texto em SVG (gráficos, logotipos): a fonte vem do próprio desenho */
      lista.push('math', 'svg', 'svg text', 'svg tspan', 'svg textPath', '.katex', 'mjx-container', '.MathJax');
    }
    return lista.join(', ');
  }

  /*
   * O que fica dentro do código, das fórmulas, dos editores e dos avisos
   * herda a fonte deles (os trechos coloridos de um código, por exemplo). Medido no
   * Chromium (14/12/2026, página com 27 mil elementos): uma regra separada
   * de "herdar" custa bem menos que pôr "tudo dentro de x" no :not.
   */
  function herdeiros () {
    const lista = AVISOS_DOS_SCRIPTS.map((id) => '#' + id);
    if (OPCOES.manterCodigo) {
      lista.push('code', 'pre', 'kbd', 'samp', '.monaco-editor', '.cm-editor', '.CodeMirror', '.ace_editor');
    }
    if (OPCOES.manterFormulas) {
      lista.push('math', '.katex', 'mjx-container', '.MathJax');
    }
    return lista.map((x) => x + ' *').join(', ');
  }

  /*
   * A regra fica numa camada própria do CSS (@layer) e com !important: assim
   * ela vence até as regras do site marcadas como !important. O :where deixa
   * a lista de exceções sem peso próprio, para a regra de herdar vencer
   * dentro do código.
   */
  /*
   * A fonte (@font-face, uns 70 KB de texto) e as regras ficam em folhas
   * separadas: quando o script acha ícones novos no CSS do site, ele refaz só
   * a folha das regras, que é pequena, sem recarregar a fonte.
   */
  function montarFonteCSS () {
    return '@font-face {\n' +
      '  font-family: "' + NOME_DA_FONTE + '";\n' +
      '  src: url("data:font/woff2;base64,' + fonteEmbutida() + '") format("woff2");\n' +
      '  font-weight: 100 900;\n' +
      '  font-style: normal;\n' +
      '  font-display: swap;\n' +
      '}\n';
  }

  function montarRegrasCSS () {
    const reservas = (OPCOES.usarLexendInstalada ? '"Lexend", ' : '') + 'system-ui, sans-serif';
    const herdar = herdeiros();
    return '@layer trocar-fontes {\n' +
      '  body, body *:not(:where(' + proprios() + ')) { font-family: "' + NOME_DA_FONTE + '", ' + reservas + ' !important; }\n' +
      (herdar ? '  ' + herdar + ' { font-family: inherit !important; }\n' : '') +
      '}\n';
  }

  /* ------------------------------------------------------------ ligar e desligar */

  /*
   * As folhas de estilo são montadas uma vez só (na primeira vez em que a
   * troca liga) e reaproveitadas. Com as folhas construídas
   * (adoptedStyleSheets), a proteção de estilos de alguns sites (CSP) não as
   * bloqueia; nos navegadores sem esse recurso, vão dois <style> comuns.
   */
  let folhaFonte = null;   /* folha construída com a fonte */
  let folha = null;        /* folha construída com as regras */
  let estiloFonte = null;  /* <style> de reserva com a fonte */
  let estilo = null;       /* <style> de reserva com as regras */
  let ligado = false;

  function adotar (sim) {
    try {
      const nossas = [folhaFonte, folha];
      const atuais = Array.from(document.adoptedStyleSheets || []);
      const outras = atuais.filter((s) => !nossas.includes(s));
      const novas = sim ? outras.concat(nossas) : outras;
      if (novas.length !== atuais.length || novas.some((s, i) => s !== atuais[i])) document.adoptedStyleSheets = novas;
      return true;
    } catch (err) {
      log('não consegui usar a folha construída', err);
      return false;
    }
  }

  function prenderEstilo () {
    const pai = document.head || document.documentElement;
    if (!pai) return;
    if (estiloFonte && !estiloFonte.isConnected) pai.appendChild(estiloFonte);
    if (estilo && !estilo.isConnected) pai.appendChild(estilo);
  }

  function criarEstilos () {
    estiloFonte = document.createElement('style');
    estiloFonte.id = 'trocar-fontes-fonte';
    estiloFonte.textContent = montarFonteCSS();
    estilo = document.createElement('style');
    estilo.id = 'trocar-fontes-css';
    estilo.textContent = montarRegrasCSS();
  }

  function ligar () {
    if (ligado) return;
    ligado = true;
    if (!folha && !estilo) {
      try {
        if (typeof CSSStyleSheet === 'function' && 'adoptedStyleSheets' in document) {
          folhaFonte = new CSSStyleSheet();
          folhaFonte.replaceSync(montarFonteCSS());
          folha = new CSSStyleSheet();
          folha.replaceSync(montarRegrasCSS());
        }
      } catch (err) {
        folhaFonte = folha = null;
        log('folha construída indisponível', err);
      }
      if (!folha) criarEstilos();
    }
    if (folha && adotar(true)) {
      log('fonte trocada (folha construída)');
    } else {
      if (!estilo) criarEstilos();
      prenderEstilo();
      log('fonte trocada (<style>)');
    }
    procurarIcones();
  }

  function desligar () {
    if (!ligado) return;
    ligado = false;
    if (folha) adotar(false);
    if (estiloFonte && estiloFonte.isConnected) estiloFonte.remove();
    if (estilo && estilo.isConnected) estilo.remove();
    log('fonte do site devolvida');
  }

  /* Refaz só as regras (depois de achar ícones novos no CSS do site) */
  function refazerRegras () {
    const css = montarRegrasCSS();
    try {
      if (folha) folha.replaceSync(css);
      if (estilo) estilo.textContent = css;
    } catch (err) {
      log('não consegui refazer as regras', err);
    }
  }

  /*
   * Alguns sites trocam a lista de folhas construídas da página inteira, ou
   * montam o <head> depois do script: ao terminar de carregar, o script
   * confere se a troca continua no lugar.
   */
  function conferirNoLugar () {
    if (!ligado) return;
    if (folha && adotar(true)) { /* no lugar */ } else prenderEstilo();
    procurarIcones();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', conferirNoLugar, { once: true });
  window.addEventListener('load', conferirNoLugar, { once: true });

  /* ------------------------------------------------------------ ícones do CSS do site */

  /*
   * Alguns sites desenham ícones com uma fonte de ícones (Material Icons,
   * PrimeIcons…) sem pôr "icon" no nome do elemento. Na paginação do PJe,
   * por exemplo, o botão de "primeira página" se chama ui-paginator-first, e
   * o CSS do site manda ele usar a Material Icons e escrever "first_page",
   * que a fonte de ícones transforma num desenho. Com a Lexend no lugar,
   * aparecia a palavra "first_page".
   *
   * Pense num juiz que confere a súmula antes do jogo: em vez de adivinhar
   * quem é goleiro pelo número da camisa, ele lê na lista do próprio time
   * quem foi escalado no gol. Na prática, o script lê as regras de CSS do site
   * e, quando a primeira fonte de uma regra é uma fonte de ícones, os
   * elementos dessa regra ficam fora da troca.
   *
   * Seletores que a lista fixa já reconhece (classe com "icon", .fa…) não
   * entram de novo: no PJe, das 1.064 regras com fonte de ícones, sobram
   * umas 100.
   *
   * Cada folha de estilo do site é lida uma vez só, aos poucos, nos momentos
   * em que o navegador está livre (no PJe, 11 mil regras levam uns 40 ms no
   * total). O script lê de novo só
   * quando o site acrescenta folhas (ao abrir, ao carregar e quando um
   * <style> ou <link> novo entra no <head>). Folhas de outros sites (CDN)
   * que não permitem leitura ficam de fora; os ícones delas costumam ter
   * "icon" no nome e já são reconhecidos.
   */
  const FONTE_DE_ICONES = /icon|symbol|glyph|awesome|fontello|icomoon|ionic|feather|remixicon|dashicons|codicon|octicon/i;
  const LIMITE_DE_ICONES = 400;  /* teto de seletores, para a regra continuar leve */
  const iconesDoSite = [];
  const folhasLidas = new WeakSet();
  const fragmentoDeTeste = document.createDocumentFragment();
  let procuraMarcada = false;
  let vigiaDoHead = null;

  /* Separa "a, b:is(c, d)" em ["a", "b:is(c, d)"] (vírgulas dentro de parênteses ficam) */
  function separarSeletores (texto) {
    const partes = [];
    let nivel = 0;
    let atual = '';
    for (const ch of texto) {
      if (ch === '(' || ch === '[') nivel++;
      else if (ch === ')' || ch === ']') nivel--;
      if (ch === ',' && nivel === 0) { partes.push(atual.trim()); atual = ''; } else atual += ch;
    }
    if (atual.trim()) partes.push(atual.trim());
    return partes;
  }

  /* O elemento do seletor (a última parte) já tem uma classe que a lista fixa reconhece? */
  function jaReconhecido (sel) {
    const ultima = sel.split(/[\s>+~]+/).pop() || '';
    const classes = ultima.match(/\.[\w-]+/g) || [];
    return classes.some((c) => /icon|symbol|glyph/i.test(c) || /^\.(fa|fas|far|fab|fal|fad)$/.test(c) || /^\.(fa|bi)-/.test(c));
  }

  function seletorValido (sel) {
    if (!sel || /::|:(before|after|first-line|first-letter|marker|placeholder|selection)\b|&/i.test(sel)) return false;
    if (/^(html|body|:root|\*)$/i.test(sel) || jaReconhecido(sel)) return false;
    try {
      fragmentoDeTeste.querySelector(sel);
      return true;
    } catch (err) {
      return false;
    }
  }

  function lerRegras (regras, achados) {
    for (const regra of regras) {
      if (regra.selectorText !== undefined && regra.style) {
        const familia = regra.style.getPropertyValue('font-family');
        if (familia) {
          const primeira = familia.split(',')[0].trim();
          if (FONTE_DE_ICONES.test(primeira)) {
            separarSeletores(regra.selectorText).forEach((sel) => {
              if (seletorValido(sel)) achados.push(sel);
            });
          }
        }
      } else if (regra.cssRules) {
        lerRegras(regra.cssRules, achados);  /* @media, @supports, @layer… */
      }
    }
  }

  /* Quando o navegador estiver livre (o Safari não tem requestIdleCallback: lá, um intervalo curto) */
  function quandoLivre (fn) {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(fn, { timeout: 1000 });
    else setTimeout(() => fn(null), 50);
  }

  function procurarAgora (prazo) {
    procuraMarcada = false;
    if (!ligado || !OPCOES.manterIcones || !OPCOES.lerIconesDoSite) return;
    const achados = [];
    const inicio = performance.now();
    let sobrou = false;
    let lidas = 0;
    for (const f of Array.from(document.styleSheets)) {
      if (folhasLidas.has(f) || f.ownerNode === estilo || f.ownerNode === estiloFonte) continue;
      /* Uma folha por vez; passou do tempo, o resto fica para o próximo momento livre */
      if (lidas > 0) {
        const restante = prazo && typeof prazo.timeRemaining === 'function' ? prazo.timeRemaining() : 8 - (performance.now() - inicio);
        if (restante <= 0) { sobrou = true; break; }
      }
      lidas++;
      let regras;
      try {
        regras = f.cssRules;
      } catch (err) {
        folhasLidas.add(f);  /* folha de outro site, sem permissão de leitura */
        continue;
      }
      if (!regras) continue;  /* <link> que ainda não terminou de carregar */
      folhasLidas.add(f);
      lerRegras(regras, achados);
    }
    let novos = 0;
    for (const sel of achados) {
      if (iconesDoSite.length >= LIMITE_DE_ICONES) break;
      if (!iconesDoSite.includes(sel)) { iconesDoSite.push(sel); novos++; }
    }
    if (novos) {
      log('ícones achados no CSS do site:', novos, iconesDoSite);
      refazerRegras();
    }
    if (sobrou) procurarIcones();
  }

  function procurarIcones () {
    if (!OPCOES.manterIcones || !OPCOES.lerIconesDoSite) return;
    vigiarHead();
    if (procuraMarcada) return;
    procuraMarcada = true;
    quandoLivre(procurarAgora);
  }

  /* Observa só os filhos diretos do <head>: um <style> ou <link> novo pede outra leitura */
  function vigiarHead () {
    if (vigiaDoHead || !document.head || typeof MutationObserver !== 'function') return;
    vigiaDoHead = new MutationObserver((registros) => {
      for (const r of registros) {
        for (const no of r.addedNodes) {
          if (no.nodeName === 'STYLE' || no.nodeName === 'LINK') { procurarIcones(); return; }
        }
      }
    });
    vigiaDoHead.observe(document.head, { childList: true });
    /* Um <link> termina de carregar depois de entrar no <head> */
    document.addEventListener('load', (event) => {
      if (event.target && event.target.nodeName === 'LINK') procurarIcones();
    }, true);
  }

  /* ------------------------------------------------------------ quadros (iframes) */

  /*
   * Quando você liga ou desliga com ⌥⇧L, a página principal avisa os quadros
   * dela, e cada quadro avisa os quadros de dentro dele. A mensagem leva só
   * "ligado" ou "desligado". Cada quadro só aceita o aviso do quadro de cima
   * (a página que o contém).
   */
  function avisarQuadros () {
    for (let i = 0; i < window.frames.length; i++) {
      try {
        window.frames[i].postMessage({ [MENSAGEM]: true, ligado: ligado }, '*');
      } catch (err) { /* quadro fechado */ }
    }
  }

  if (EM_IFRAME) {
    window.addEventListener('message', (event) => {
      if (event.source !== window.parent) return;
      const dados = event.data;
      if (!dados || typeof dados !== 'object' || dados[MENSAGEM] !== true) return;
      if (dados.ligado) ligar();
      else desligar();
      avisarQuadros();
    });
  }

  /* ------------------------------------------------------------ página de espera da Cloudflare */

  /*
   * A página de espera da Cloudflare ("Um momento…", "Just a moment…") vem no
   * endereço do próprio site e só se revela quando o HTML chega: ela traz um
   * pequeno script com a marca _cf_chl_opt. O script observa só as tags
   * <script> que chegam até a página terminar de carregar; se achar essa
   * marca, devolve a fonte do site antes de a verificação começar (sem
   * guardar escolha nenhuma: quando a verificação passa e o site abre, a
   * troca volta sozinha).
   */
  let pausadoPelaCloudflare = false;

  function ehPaginaDeEspera (no) {
    return no.nodeName === 'SCRIPT' && !no.src && /_cf_chl_opt/.test(no.textContent || '');
  }

  function pausarPelaCloudflare () {
    if (pausadoPelaCloudflare) return;
    pausadoPelaCloudflare = true;
    desligar();
    log('página de espera da Cloudflare: fonte do site devolvida');
  }

  if (OPCOES.pausarNaCloudflare && !EM_IFRAME && document.readyState === 'loading' && typeof MutationObserver === 'function') {
    const vigia = new MutationObserver((registros) => {
      for (const r of registros) {
        for (const no of r.addedNodes) {
          if (ehPaginaDeEspera(no)) {
            pausarPelaCloudflare();
            vigia.disconnect();
            return;
          }
        }
      }
    });
    vigia.observe(document.documentElement || document, { childList: true, subtree: true });
    document.addEventListener('DOMContentLoaded', () => {
      vigia.disconnect();
      /* Garantia: o script de marca pode ter chegado antes do vigia */
      if (Array.from(document.scripts).some(ehPaginaDeEspera)) pausarPelaCloudflare();
    }, { once: true });
  }

  /* ------------------------------------------------------------ início */

  /*
   * A troca liga na hora, para a página não abrir com a fonte velha e mudar
   * depois. Só não liga se o site já tiver a escolha "desligado" guardada.
   * Sem escolha no site, a reserva do AdGuard pode chegar depois e desligar.
   */
  const doSite = OPCOES.lembrarPorSite ? lerDoSite() : false;
  if (doSite !== true) ligar();
  if (OPCOES.lembrarPorSite && doSite === null) {
    lerReserva((desligado) => {
      if (desligado || pausadoPelaCloudflare) desligar();
      else ligar();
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

  /* A página está invertida pelo Modo Escuro (ou outro filtro de inversão)? */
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
  // houver). Altura fixa de 40px (48px com a moldura). Com a página invertida pelo Modo
  // Escuro, o aviso recebe o filtro inverso, para não sair com as cores trocadas.
  // Só há aviso ao religar a troca com ⌥⇧L ("Script Ativado"); ao desligar, nada aparece.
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
    if (!aviso) criarAviso('trocar-fontes-aviso');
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
   * ⌥⇧L: confere a posição da tecla (code KeyL), porque no Mac o ⌥ troca o
   * caractere digitado (⌥⇧L vira Ò). Fica só na página principal: dentro de
   * um quadro, o teclado só chega depois de um clique nele, e quem guarda a
   * escolha é o site da aba.
   */
  function ehAtalho (event) {
    return event.altKey && event.shiftKey && !event.metaKey && !event.ctrlKey &&
      (event.code === 'KeyL' || event.key === 'L' || event.key === 'l');
  }

  function onKeyDown (event) {
    if (!ehAtalho(event)) return;
    if (event.isComposing) return;
    const origem = event.composedPath ? event.composedPath()[0] : event.target;
    if (isEditable(origem)) return;

    /* Na página de espera da Cloudflare, o atalho fica com o site */
    if (pausadoPelaCloudflare) return;

    event.preventDefault();
    event.stopImmediatePropagation();
    /* Tecla segurada: não repete */
    if (event.repeat) return;

    if (ligado) {
      desligar();
      gravarEscolha(true);
      esconderAvisoDeLigado();
    } else {
      ligar();
      gravarEscolha(false);
      mostrarAviso('Script Ativado');
    }
    avisarQuadros();
  }

  if (!EM_IFRAME && OPCOES.lembrarPorSite) window.addEventListener('keydown', onKeyDown, true);

  if (OPCOES.diagnostico) {
    log('carregado, versão ' + VERSAO + (EM_IFRAME
      ? ' (quadro: ' + location.hostname + ', na aba de ' + (SITE || 'desconhecido') + ')'
      : ' (escolha guardada por site: ' + SITE + ')') + (ligado ? '; fonte trocada' : '; fonte do site'));
  }
})();
