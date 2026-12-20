// ==UserScript==
// @name         Modo Teatro
// @namespace    modo-teatro
// @version      0.30
// @description  Escurece a página em volta do vídeo que está tocando, como a extensão Turn Off the Lights, e põe o vídeo no meio da janela. ; (ponto e vírgula) apaga as luzes com o vídeo centralizado, com 90% do tamanho da tela cheia, e acende de novo (o vídeo sempre toca ao apagar, com som); ⇧; (o caractere :) alterna o fundo entre o preto e o modo ambiente, com as cores do vídeo em tempo real (com o vídeo centralizado, ⇧↓ e ⇧↑ aumentam e diminuem de 10% em 10%, de 10% a 100%, e ⇧← e ⇧→ giram o vídeo 90°); Esc também acende (com o vídeo no miniplayer, o Esc fica com o site, que fecha o miniplayer). Com o vídeo fora da tela ou no miniplayer, as luzes acendem até ele voltar. Três modos, que o ⇧; alterna (e ficam lembrados, os mesmos em todos os sites): comum (luzes apagadas com o vídeo no lugar), centralizado (vídeo no meio, fundo preto) e ambiente (no meio, com as cores do vídeo); os avisos são ícones. Quando o vídeo termina, o Modo Teatro entra em pausa: as luzes acendem e o vídeo volta ao lugar; o próximo vídeo que tocar apaga de novo. Pausar o vídeo não muda nada: as luzes continuam apagadas. Com as luzes apagadas, o cursor some depois de 0,5 s parado fora do vídeo (em cima do vídeo, quem esconde o cursor é o Controle de Vídeo), os controles do player somem junto, e o vídeo fica sem cantos arredondados. A escolha das luzes (;) fica lembrada em cada site; o fundo (preto ou ambiente) fica lembrado, o mesmo em todos os sites. Em tela cheia, ; e ⇧; não agem e mostram um aviso. Funciona também nos players embutidos de outros sites (iframes).
// @author       vinivondegurechaff e Claude (Anthropic)
// @match        *://*/*
// @run-at       document-start
// @grant        GM_getValue
// @grant        GM_setValue
// @inject-into  auto
// @updateURL    https://raw.githubusercontent.com/vinivondegurechaff/userscripts/main/modo-teatro.user.js
// @downloadURL  https://raw.githubusercontent.com/vinivondegurechaff/userscripts/main/modo-teatro.user.js
// ==/UserScript==

/*
 * Modo Teatro, versão 0.30 (até a 0.1 se chamava Apagar as Luzes)
 * Inspirado na extensão Turn Off the Lights (só a parte de apagar as luzes).
 *
 * Atalho:
 *   ;    Desde a v0.30 (opção pausarAoAcender), acender com ; também pausa o
 *        vídeo (o Esc não pausa).
 *   ;    (ponto e vírgula) apaga as luzes e põe o vídeo no meio da janela,
 *        com 90% do tamanho que ele teria em tela cheia (desde a v0.17, o
 *        vídeo centralizado é o padrão); apertar de novo acende e devolve o
 *        vídeo ao lugar. Desde a v0.20, ao apagar (pelo ; ou sozinho, pela
 *        escolha lembrada), o vídeo sempre fica tocando: se estiver parado,
 *        recebe o play; se o site ou o navegador o pausar logo depois de
 *        apagar sozinho, sem você ter mexido, recebe o play de novo, uma vez
 *        (opção tocarAoAbrir). Desde a v0.21, também sem mudo: o mudo sai
 *        (e o volume zero vai a 50%); se o navegador não deixar o vídeo
 *        tocar com som sem um toque seu, ele toca no mudo, em vez de parar
 *        (opção tirarMudoAoAbrir). Desde a v0.22, com o ; (um toque seu), o
 *        mudo nunca volta por conta do script, e se o próprio site ligar o
 *        mudo de novo nos 3 s seguintes, o script o tira outra vez. Vale o caractere ;, em qualquer layout de teclado,
 *        mesmo os que pedem Shift para digitá-lo.
 *   ⇧;   Desde a v0.28 (opção tresModos): passa para o próximo dos três modos,
 *        em ciclo: comum (luzes apagadas, vídeo no lugar), centralizado (vídeo
 *        no meio, fundo preto) e ambiente (no meio, com as cores do vídeo em
 *        tempo real), e volta ao comum. O modo fica lembrado, o mesmo em todos
 *        os sites (padrão, sem nada guardado: centralizado). O ; apaga no
 *        modo lembrado. Com as luzes acesas, o ⇧; apaga já no modo novo. Os
 *        avisos são ícones (▭ comum, ◫ centralizado, ❂ ambiente; ▣ tamanho e
 *        ◇ rotação, com o valor; erros com ! ou ? e a moldura vermelha).
 *        O texto abaixo, até "Esc", descreve o ⇧; das versões 0.17 a 0.27
 *        (com tresModos desligado).
 *   ⇧;   (Shift com ponto e vírgula; vale o caractere :) alterna o fundo em
 *        volta do vídeo centralizado: preto ou modo ambiente (as cores do
 *        vídeo, esfumaçadas e mais escuras, acompanhando a imagem em tempo
 *        real). Com as luzes acesas, o ⇧; apaga já com o outro fundo. O fundo
 *        escolhido fica lembrado, o mesmo em todos os sites.
 *        (Até a v0.16, o ; apagava sem centralizar e o ⇧; ligava e desligava
 *        o centro; com a opção centralizarSempre desligada, volta a ser assim.)
 *   ⇧↓ ⇧↑ com o vídeo centralizado, aumentam e diminuem o tamanho de 10% em
 *        10% (de 10% a 100%; até a v0.18, no máximo 90%; desde a v0.29 o ⇧↓
 *        aumenta e o ⇧↑ diminui, antes era o contrário); o tamanho fica lembrado, o mesmo em todos os sites.
 *        Desde a v0.18, ele é conferido de novo a cada vez que o vídeo vai
 *        para o meio e ao voltar para a aba: um tamanho trocado em outra aba
 *        ou em outro site vale também nas abas que já estavam abertas.
 *   ⇧→ ⇧← com o vídeo centralizado, giram o vídeo 90° para a direita ou para
 *        a esquerda (vale até desfazer o centro ou acender as luzes).
 *        Fora do centro e em tela cheia, ⇧ + setas seguem para o site (em
 *        tela cheia, o Controle de Vídeo usa as mesmas teclas).
 *   Esc  também acende (menos em tela cheia, em que o Esc sai da tela cheia).
 *        Com o vídeo no miniplayer (luzes acesas até ele voltar), o Esc fica
 *        com o site: no YouTube, fecha o miniplayer (o script do YouTube faz
 *        isso). Desde a v0.16; antes, o Modo Teatro pegava o Esc primeiro.
 *
 * Fundo lembrado (o mesmo em todos os sites): o ⇧; escolhe entre o fundo
 * preto e o modo ambiente, e a escolha vale em qualquer site e aba, até você
 * trocar de novo. Acender com ; ou Esc não muda o fundo. Ele fica no
 * armazenamento do AdGuard, com uma cópia no localStorage de cada site, lida
 * na hora; se o AdGuard responder depois com outro fundo (mudado em outro
 * site), ele vale assim que chegar.
 *
 * Modo ambiente: em volta do vídeo centralizado, em vez do preto, aparecem as
 * cores do próprio vídeo, como uma luz que vaza da tela (parecido com o
 * modo ambiente do YouTube, mas em qualquer site). A imagem é reduzida a
 * poucos pontos de cor, esticada até as bordas da janela e escurecida
 * (BRILHO_AMBIENTE); as cores mudam devagar (SUAVIDADE_AMBIENTE), para não
 * piscar. Com o vídeo pausado, o fundo para. Não funciona em players
 * embutidos de outros sites (iframes: a página não enxerga a imagem do
 * player) nem em vídeos protegidos contra cópia (Netflix, por exemplo): neles,
 * o fundo fica preto.
 *
 * Escolha lembrada (separada por site): depois de apagar as luzes com ;
 * num site, cada vídeo grande que começar a tocar nesse site, em qualquer
 * aba, apaga as luzes sozinho, até você acender com ; ou Esc. Os outros
 * sites não mudam. Se o vídeo iluminado sair da página, as luzes acendem, mas
 * a escolha continua valendo para o próximo vídeo. Vale também para vídeos
 * guardados dentro de shadow DOM, como os do Reddit.
 *
 * Qual vídeo fica iluminado:
 *   1. o vídeo que está tocando e aparece na tela (o maior, se houver vários);
 *   2. um vídeo tocando fora da tela;
 *   3. sem vídeo tocando, o maior vídeo visível;
 *   4. um player embutido de outro site (iframe) que avisou que está tocando;
 *   5. sem vídeo comum, um vídeo incorporado de outro site (YouTube, Vimeo…);
 *   6. só ao apertar ;, o maior quadro embutido grande na tela (plano B, para
 *      players que não avisam nada).
 *   Com as luzes apagadas, se outro vídeo começar a tocar na tela, o destaque
 *   passa para ele, desde que ele seja grande: pelo menos metade do tamanho do
 *   vídeo iluminado ou 1/4 da janela. Prévias pequenas, como as miniaturas que
 *   tocam ao passar o mouse, não roubam o destaque.
 *
 * Pausa (opção acenderAoPausar, desligada por padrão; esteve ligada na v0.24 e
 * na v0.25 e foi desligada de novo na v0.26, a pedido; o texto abaixo vale
 * só com ela ligada): pausar o
 * vídeo iluminado põe o Modo Teatro em pausa: as luzes acendem e o vídeo
 * centralizado volta ao lugar dele na página. Ao continuar (play), as luzes
 * apagam de novo e o vídeo volta ao centro. A escolha lembrada não muda.
 * A pausa só vale se durar 0,3 s (ESPERA_PAUSA), para não piscar quando o
 * site pausa e continua sozinho. Arrastar a barra de progresso pausa o
 * vídeo até soltar (desde a v0.25, isso não conta: o vídeo fica no centro,
 * senão sairia de baixo do cursor no meio do arrasto). Com o Modo Teatro em
 * pausa, o ; (ou o ⇧;) volta ao teatro e dá o play, em vez de desligar; o
 * Esc desliga, como sempre. Com a opção desligada, pausar não muda nada: as
 * luzes continuam apagadas até você acender com ; ou Esc.
 *
 * Fim do vídeo (desde a v0.23, opção acenderAoTerminar ligada por padrão): quando o
 * vídeo iluminado termina (no X, por exemplo), o Modo Teatro entra em pausa: as luzes
 * acendem e o vídeo centralizado volta ao lugar dele na página, sem aviso. A
 * escolha lembrada não muda: o próximo vídeo grande que começar a tocar, ou
 * o mesmo, se você mandar repetir, apaga as luzes de novo sozinho (opção
 * retomarAoTocar; desligada, as luzes só voltam a apagar sozinhas nesta aba
 * depois de um ;). O fim só vale se o vídeo continuar parado no fim por
 * 0,4 s (ESPERA_FIM): no YouTube, o fim de um anúncio no mesmo player, seguido
 * do vídeo de verdade, não acende as luzes. Vale também nos players embutidos
 * (iframes). Um vídeo que repete sozinho (loop) nunca termina, e nada muda.
 * Com ; depois do fim, as luzes apagam com o vídeo parado no fim (o script
 * não repete um vídeo que terminou); para ver de novo, use o botão do player.
 *
 * Vídeo fora da tela: se você rolar a página e menos de 1/4 do vídeo ficar
 * à vista (para ler os comentários, por exemplo), as luzes acendem e os
 * cabeçalhos voltam; quando o vídeo volta para a tela, elas apagam de novo.
 * A escolha não muda.
 *
 * Miniplayer: se o vídeo iluminado encolher muito (menos da metade do tamanho
 * que tinha ao apagar e menos de 1/4 da janela), como no miniplayer do
 * YouTube (tecla i) ou num player flutuante, as luzes acendem e os cabeçalhos
 * voltam. Quando o vídeo volta ao tamanho, as luzes apagam de novo, com o
 * encaixe no topo (se a opção estiver ligada). A escolha não muda.
 *
 * Encaixe no topo (desligado: opção encaixarNoTopo; com ela ligada, vale o que
 * está descrito aqui): ao apagar as luzes, a página rola até o vídeo encostar no
 * topo da janela. Cabeçalhos fixos que ficariam por cima do vídeo (como a
 * barra de busca do YouTube) somem enquanto as luzes estão apagadas: eles
 * estariam no escuro de qualquer jeito.
 * Se a página não rolar o bastante (um player centralizado numa tela sem
 * rolagem, por exemplo), o player sobe até o topo só enquanto as luzes
 * estiverem apagadas; o que fica por baixo dele está no escuro. Depois do
 * encaixe, a rolagem é sua: o script não encaixa de novo a cada rolagem.
 * Alguns sites mexem na rolagem sozinhos logo depois do encaixe (o YouTube
 * volta a página para o topo ao sair do miniplayer): por 2,5 s depois de cada
 * encaixe, se o vídeo sair do topo sem você rolar, clicar ou apertar uma
 * tecla, o encaixe é refeito (no máximo 4 vezes).
 * Ao acender (ou pausar), a página volta para onde estava, para o cabeçalho
 * não tampar o topo do vídeo; se você rolou a página nesse meio-tempo, ela
 * fica onde você deixou.
 *
 * Vídeo centralizado (;): o player, com os controles do site, sai do lugar
 * dele e fica fixo no meio da janela, do tamanho da tela cheia reduzido a 90%,
 * no formato do vídeo (sem barras pretas sobrando). Rolar a página não o
 * tira do meio. Ao desfazer (⇧; de novo, ; ou Esc), tudo volta ao que era, e
 * a página volta para onde estava se você não rolou. Se o vídeo não puder ir
 * para o meio, as luzes apagam com ele no lugar.
 * Em tela cheia, o centro sai e
 * volta ao sair dela. Com o vídeo centralizado tocando, outro vídeo que
 * começar a tocar não leva o destaque; se o do centro parou (como ao passar
 * para o próximo Short), o novo vídeo vai para o centro.
 *
 * Tela cheia: com as luzes apagadas, ao pôr o vídeo em tela cheia, as luzes
 * ficam em pausa (a escuridão sai e o cursor volta ao normal). Ao sair da
 * tela cheia, as luzes apagam de novo. A escolha não muda.
 * Enquanto houver algo em tela cheia, ; e ⇧; não fazem nada: aparece o aviso
 * "Modo Teatro Indisponível em Tela Cheia", e a tecla segue para o site
 * (também com o foco dentro de um player embutido).
 *
 * Aviso na tela: ao apagar as luzes com ;, aparece "Vídeo Centralizado" por
 * 1,25 s ("Modo Ambiente" com o fundo ambiente; "Modo Teatro" se o vídeo não
 * foi para o meio); o ⇧; mostra "Modo Ambiente" ao ligar o fundo ambiente e
 * nada ao voltar ao preto ("Modo Ambiente Indisponível" num player embutido),
 * no visual de videogame antigo dos outros scripts. Ao acender, e quando as
 * luzes apagam ou acendem sozinhas, nada aparece. Ao apertar ; sem nenhum
 * vídeo na página, aparece "Nenhum Vídeo Encontrado" (e o ; segue para o site).
 * Em tela cheia, ; e ⇧; mostram "Modo Teatro Indisponível em Tela Cheia".
 *
 * Cursor (desde a v0.29): com as luzes apagadas, o cursor do mouse some quando
 * fica 0,5 s parado FORA do vídeo (em cima da escuridão, na página inteira) e
 * volta ao mexer o mouse (opção esconderCursorFora). Em cima do vídeo, o
 * Modo Teatro não esconde mais o cursor: quem faz isso, em qualquer vídeo e
 * com ou sem luzes apagadas, é o Controle de Vídeo (opção
 * esconderCursorSobreVideo, também com 0,5 s). As opções esconderCursor e
 * mostrarCursorAoMexer, que faziam isso aqui, saíram. Os controles do player
 * (barra do YouTube, do X, controles nativos do navegador) continuam sumindo
 * quando o mouse fica 0,5 s parado em cima do vídeo e voltam ao mexer o
 * mouse (opção esconderControles); as legendas ficam.
 *
 * Cantos retos (desde a v0.29, opção cantosRetos): com as luzes apagadas, o
 * vídeo (e a caixa do player de mesmo tamanho que tem cantos arredondados, como
 * no YouTube) fica com os cantos retos, e o recorte da escuridão acompanha.
 * Ao acender, os cantos voltam ao que o site definiu. É "se possível": um
 * site que arredonda por outro meio (uma máscara, por exemplo) não muda.
 *
 * Players embutidos (iframes): em sites como o animepahe e o miruro, o vídeo
 * fica num quadro de outro site. O script roda também dentro desses quadros e
 * avisa a página principal quando o vídeo começa, pausa ou termina, e quando você
 * aperta ; ou Esc com o foco no player. A escuridão é desenhada pela página
 * principal, em volta do player. Players guardados dentro de shadow DOM (como
 * o do miruro) também são encontrados. As mensagens ficam dentro da aba e não levam
 * nenhum dado seu. Nos quadros sem vídeo (anúncios, por exemplo), o script
 * fica parado.
 *
 * Economia de bateria: com as luzes acesas, o script só escuta o teclado e
 * o início dos vídeos. Os demais ouvintes (rolagem, tamanho da janela, mouse,
 * Modo Escuro) só existem enquanto as luzes estão apagadas. A posição do
 * vídeo é medida no máximo uma vez por quadro, e só quando algo mudou: a
 * rolagem de áreas que não contêm o vídeo (como o chat de uma live) é
 * ignorada, e a cor da escuridão só é conferida de novo quando o tema do
 * sistema ou o Modo Escuro mudam. A escuridão são quatro painéis de cor
 * sólida em volta do vídeo, que só deslizam ao rolar a página (o navegador
 * não precisa repintá-los) e não recebem cliques: dá para usar a página
 * normalmente. Esconder os controles mexe só no player; esconder o cursor fora
 * do vídeo põe uma classe no <html> (uma vez quando o mouse para e outra quando
 * mexe, só com as luzes apagadas). Ao abrir uma página, só o localStorage do site é lido; a reserva
 * do AdGuard e o modo guardado nele só são consultados quando algum vídeo
 * começa a tocar ou você usa o ; ou o ⇧;.
 */
(function () {
  'use strict';

  /* ------------------------------------------------------------ opções */

  const OPCOES = {
    /* ----- Vídeos ----- */
    incluirIncorporados: true, // sem vídeo comum na página, ilumina vídeos incorporados de outros sites (YouTube, Vimeo…)
    trocarParaVideoNovo: true, // com as luzes apagadas, o destaque passa para outro vídeo grande que começar a tocar na tela (prévias pequenas não contam)
    acenderSemVideo: true,     // acende sozinho quando o vídeo iluminado some da página (por exemplo, ao trocar de página)
    rodarEmIframes: true,      // funciona também com players que ficam dentro de iframes de outros sites (animepahe, miruro…)

    /* ----- Encaixe no topo ----- */
    encaixarNoTopo: false,     // true = ao apagar as luzes, a página rola até o vídeo encostar no topo da janela; cabeçalhos fixos por cima dele somem enquanto as luzes estão apagadas
    subirSeNaoRolar: true,     // com encaixarNoTopo: se a página não rolar o bastante, o player sobe até o topo enquanto as luzes estiverem apagadas

    /* ----- Escolha lembrada ----- */
    lembrarEstado: true,       // a escolha (apagadas ou acesas) fica lembrada em cada site, separadamente, em todas as abas dele
    soVideoGrande: true,       // ao apagar sozinho, só vale para vídeos que ocupam pelo menos 25% da janela (evita prévias e vídeos pequenos do feed)

    /* ----- Atalhos ----- */
    sairComEsc: true,          // Esc também acende as luzes (fora da tela cheia e fora do miniplayer, em que o Esc fica com o site)
    tresModos: true,           // o ⇧; alterna entre três modos: comum (luzes apagadas, vídeo no lugar), centralizado (vídeo no meio, fundo preto) e ambiente (no meio, com as cores do vídeo); o modo fica lembrado, o mesmo em todos os sites; o ; apaga no modo lembrado (false = como até a v0.27, com centralizarSempre)
    centralizarSempre: true,   // só com tresModos desligado: ; apaga as luzes já com o vídeo no meio da janela, com 90% do tamanho da tela cheia, e o ⇧; alterna o fundo (false = como até a v0.16: ; só apaga, ⇧; liga e desliga o centro)
    modoAmbiente: true,        // com centralizarSempre: ⇧; alterna o fundo em volta do vídeo entre o preto e as cores do vídeo em tempo real; o fundo fica lembrado, o mesmo em todos os sites
    centralizarComShift: true, // só com centralizarSempre desligado: ⇧; apaga as luzes e põe o vídeo no meio da janela, com 90% do tamanho da tela cheia
    tamanhoComShift: true,     // com o vídeo centralizado, ⇧↓ aumenta e ⇧↑ diminui o tamanho, de 10% em 10% (de 10% a 100%, o tamanho inteiro da tela cheia; desde a v0.19, antes até 90%); o tamanho fica lembrado, o mesmo em todos os sites
    girarComShift: true,       // com o vídeo centralizado, ⇧→ gira o vídeo 90° para a direita e ⇧← para a esquerda (vale até desfazer o centro ou acender)
    lembrarModo: true,         // só com centralizarSempre desligado: o modo (centralizado com ⇧; ou normal) fica lembrado, o mesmo em todos os sites (false = o centro vale só até desfazer ou recarregar)
    bloquearEmTelaCheia: true, // em tela cheia, ; e ⇧; não agem e mostram "Modo Teatro Indisponível em Tela Cheia" (a tecla segue para o site)

    /* ----- Pausa ----- */
    tirarMudoAoAbrir: true,    // com tocarAoAbrir: ao apagar, o vídeo também sai do mudo (volume zero vai a 50%). Se o navegador recusar o som sem um toque seu (apagou sozinho), o vídeo volta ao mudo e continua tocando, em vez de parar (false = o mudo fica como o site deixou)
    pausarAoAcender: true,     // desde a v0.30: acender as luzes com ; também pausa o vídeo iluminado (também nos players embutidos); o Esc e as luzes que acendem sozinhas não pausam
    tocarAoAbrir: true,        // ao apagar as luzes (; ou sozinho), o vídeo parado recebe o play; se ele for pausado nos 2 s seguintes sem tecla nem clique seu (o site ou o navegador pausou), recebe o play mais uma vez. Também nos players embutidos. Se o navegador bloquear o play com som sem um toque seu (Safari), o vídeo continua parado (false = o Modo Teatro não mexe na reprodução, como até a v0.19)
    acenderAoPausar: false,    // true = ao pausar o vídeo iluminado, o Modo Teatro entra em pausa: as luzes acendem e o vídeo volta ao lugar; ao continuar, apagam de novo (false = continuam apagadas; ligada só na v0.24 e na v0.25, e desligada de novo na v0.26, a pedido)
    pausarEmTelaCheia: true,   // em tela cheia, as luzes apagadas ficam em pausa; ao sair, apagam de novo
    acenderForaDaTela: true,   // com menos de 1/4 do vídeo à vista (ao rolar até os comentários, por exemplo), as luzes acendem até ele voltar
    pausarNoMiniplayer: true,  // com o vídeo encolhido (miniplayer do YouTube, players flutuantes), as luzes acendem até ele voltar ao tamanho
    acenderAoTerminar: true,   // ao terminar o vídeo iluminado, o Modo Teatro entra em pausa: as luzes acendem e o vídeo volta ao lugar (também nos players embutidos; desde a v0.23 ligada por padrão)
    retomarAoTocar: true,      // com acenderAoTerminar: depois do fim, o próximo vídeo grande que tocar (ou o mesmo, ao repetir) apaga as luzes de novo, se a escolha lembrada estiver ligada (false = as luzes só apagam sozinhas nesta aba depois de um ;)

    /* ----- Cursor ----- */
    esconderCursorFora: true,  // com as luzes apagadas, o cursor do mouse some depois de 0,5 s parado fora do vídeo e volta ao mexer o mouse (em cima do vídeo, quem esconde o cursor é o Controle de Vídeo)
    esconderControles: true,   // os controles do player (barra de progresso, botões) somem depois de 0,5 s com o mouse parado em cima do vídeo e voltam ao mexer o mouse; as legendas ficam
    cantosRetos: true,         // com as luzes apagadas, o vídeo fica sem cantos arredondados (se o site permitir); ao acender, voltam ao que eram

    /* ----- Avisos ----- */
    usarIcones: true,          // avisos de estado e de valor com ícones de pixels, como no Controle de Vídeo (false = todos em texto)
    avisoMaiorEmTelaGrande: true, // em janelas com 2.500 px de largura ou mais, o aviso fica 1,5 vez maior (pixels de 3 px)

    /* ----- Avançado ----- */
    diagnostico: false         // true = mostra mensagens no console
  };

  const VERSAO = '0.30';
  const ESCURIDAO = 1;         // 1 = 100% de escuridão (preto total); 0,9 = 90%
  const LARGURA_MINIMA = 160;  // vídeos menores que isso (ícones, enfeites) são ignorados, em px
  const ALTURA_MINIMA = 90;
  const VIGIA_PLAY = 2000;     // com tocarAoAbrir: tempo depois de apagar em que uma pausa sem tecla nem clique seu recebe o play de novo (uma vez), em ms
  const ESPERA_PAUSA = 300;    // espera antes de acender na pausa, para não piscar quando o site pausa e continua sozinho, em ms
  const ESPERA_FIM = 400;      // com acenderAoTerminar: tempo que o vídeo precisa continuar parado no fim para as luzes acenderem (um anúncio que termina e dá lugar ao vídeo, no mesmo player, não conta), em ms
  const TEMPO_CURSOR = 500;    // tempo parado até o cursor sumir de novo, em ms
  const AREA_MINIMA_AUTO = 0.25; // com soVideoGrande: parte da janela que o vídeo precisa ocupar para apagar sozinho
  const ENCOLHIMENTO = 0.5;      // com pausarNoMiniplayer: o vídeo conta como encolhido abaixo desta parte do tamanho que tinha ao apagar
  const VIGIA_CENTRO = 1500;     // depois de uma tecla, rolagem ou vídeo novo, tempo em que o centro é conferido a cada quadro, em ms
  const GUARDA_ENCAIXE = 2500;  // depois de um encaixe, tempo em que ele é refeito se o site mexer na rolagem sozinho, em ms
  const PARTE_VISIVEL_MINIMA = 0.25; // com acenderForaDaTela: parte do vídeo que precisa estar à vista para as luzes ficarem apagadas
  const TAMANHO_PARA_TROCAR = 0.5;   // com trocarParaVideoNovo: o vídeo novo precisa ter esta parte do tamanho do iluminado (ou 1/4 da janela)
  const BRILHO_AMBIENTE = 0.5;       // modo ambiente: força das cores do vídeo sobre o preto (1 = cores cheias; 0,5 = metade)
  const SUAVIDADE_AMBIENTE = 0.2;    // modo ambiente: quanto de cada nova amostra entra nas cores (menor = muda mais devagar e pisca menos)
  const INTERVALO_AMBIENTE = 100;    // modo ambiente: tempo entre as amostras do vídeo, em ms (10 por segundo)
  /* Tamanho do vídeo centralizado, em relação ao que ele ocuparia em tela cheia. ⇧↓ e ⇧↑ passam pelos degraus. */
  const TAMANHOS_CENTRO = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]; /* 100% desde a v0.19 */
  const TAMANHO_CENTRO_PADRAO = 0.9;
  /* Chaves novas na v0.14: o 80% guardado pela v0.13 não vale mais (o padrão voltou a 90%) */
  const CHAVE_TAMANHO_LOCAL = 'modo-teatro:tamanho-do-centro';
  const CHAVE_TAMANHO_GM = 'tamanho-do-centro';
  let tamanhoCentro = tamanhoValido(lerTamanhoLocal()) || TAMANHO_CENTRO_PADRAO;
  let trocasDoTamanho = 0;           /* conta as trocas com ⇧↓ ⇧↑: uma resposta lenta do AdGuard, pedida antes de uma troca, não a desfaz */
  let anguloCentro = 0;              /* giro do vídeo centralizado (⇧← ⇧→): 0, 90, 180 ou 270 graus */

  /* Sites onde, ao apagar, a página não rola nem esconde o cabeçalho (vale também para os subdomínios). Exemplo: ['twitch.tv'] */
  const SITES_SEM_ENCAIXE = [];

  /* Endereços de players incorporados de outros sites */
  const INCORPORADOS = /(youtube(-nocookie)?\.com\/embed\/|player\.vimeo\.com\/video\/|dailymotion\.com\/embed\/|geo\.dailymotion\.com\/player|player\.twitch\.tv\/|streamable\.com\/[eo]\/|facebook\.com\/plugins\/video|tiktok\.com\/embed|rumble\.com\/embed\/|odysee\.com\/\$\/embed\/|bilibili\.com\/.*player)/i;

  const log = (...a) => { if (OPCOES.diagnostico) console.log('[Modo Teatro]', ...a); };

  /* Dentro de um iframe (player embutido), o script só conversa com a página principal */
  const EM_IFRAME = window.top !== window.self;
  if (EM_IFRAME && !OPCOES.rodarEmIframes) return;

  /* Marca das mensagens entre a página principal e os players embutidos */
  const MENSAGEM = 'modo-teatro';

  /* ------------------------------------------------------------ início dos vídeos */

  /*
   * O aviso de que um vídeo começou a tocar (o evento playing) não sai de um
   * shadow DOM: é como um camarote fechado, em que o grito de gol não chega à
   * arquibancada. Por isso, além do documento, o script escuta cada shadow
   * DOM que tenha um vídeo. Ele os descobre de dois jeitos: quando um vídeo
   * recebe a ordem de tocar (a função play, que o script observa sem mudar o
   * que ela faz, como o Controle de Vídeo) e quando uma busca do próprio
   * script acha vídeos num shadow DOM. Cada shadow DOM ganha um ouvinte só.
   */
  const ouvintesDeInicio = [];           /* quem quer saber do início dos vídeos */
  const raizesOuvidas = new WeakSet();   /* shadow DOMs que já têm ouvinte */

  function aoComecarATocar (event) {
    for (const ouvinte of ouvintesDeInicio) {
      try {
        ouvinte(event);
      } catch (err) {
        log('erro ao tratar o início de um vídeo', err);
      }
    }
  }

  function ouvirRaiz (raiz) {
    if (!raiz || raiz.nodeType !== 11 || !raiz.host || raizesOuvidas.has(raiz)) return;
    raizesOuvidas.add(raiz);
    raiz.addEventListener('playing', aoComecarATocar, true);
    log('ouvindo os vídeos de um shadow DOM', raiz.host);
  }

  document.addEventListener('playing', aoComecarATocar, true);

  try {
    const tocar = HTMLMediaElement.prototype.play;
    if (typeof tocar === 'function') {
      HTMLMediaElement.prototype.play = function () {
        try {
          if (this.getRootNode) ouvirRaiz(this.getRootNode());
        } catch (err) { /* ignora */ }
        return tocar.apply(this, arguments);
      };
    }
  } catch (err) {
    log('não consegui observar a função play', err);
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

  /*
   * Algo em tela cheia: a tela cheia comum (fullscreenElement) ou a tela cheia
   * nativa do vídeo no Safari, que pode não aparecer ali. Só é consultada
   * quando você aperta ; ou ⇧;.
   */
  function emTelaCheia () {
    if (fullscreenElement()) return true;
    try {
      for (const v of document.getElementsByTagName('video')) {
        if (v.webkitDisplayingFullscreen) return true;
      }
    } catch (err) { /* ignora */ }
    return false;
  }

  function visibleArea (el) {
    const r = el.getBoundingClientRect();
    const w = Math.min(r.right, window.innerWidth) - Math.max(r.left, 0);
    const h = Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0);
    return w > 0 && h > 0 ? w * h : 0;
  }

  function fullArea (el) {
    const r = el.getBoundingClientRect();
    return r.width * r.height;
  }

  function grandeOBastante (el) {
    const r = el.getBoundingClientRect();
    return r.width >= LARGURA_MINIMA && r.height >= ALTURA_MINIMA;
  }

  const isPlaying = (v) => !v.paused && !v.ended;

  /* Ocupa pelo menos AREA_MINIMA_AUTO da janela (parte visível) */
  function ocupaParteGrande (el) {
    return visibleArea(el) >= window.innerWidth * window.innerHeight * AREA_MINIMA_AUTO;
  }

  /* Maior área visível; em empate (por exemplo, todos fora da tela), maior tamanho */
  function pickLargest (list) {
    let best = null;
    let bestVisible = -1;
    let bestFull = -1;
    for (const el of list) {
      const vis = visibleArea(el);
      const full = fullArea(el);
      if (vis > bestVisible || (vis === bestVisible && full > bestFull)) {
        best = el;
        bestVisible = vis;
        bestFull = full;
      }
    }
    return best;
  }

  /* Vídeos dentro de shadow DOM aberto (Reddit, por exemplo). Só roda ao usar o atalho. */
  function findInShadowRoots (selector) {
    const found = [];
    const roots = [document.documentElement];
    while (roots.length) {
      const walker = document.createTreeWalker(roots.pop(), NodeFilter.SHOW_ELEMENT);
      let node = walker.currentNode;
      while (node) {
        if (node.shadowRoot) {
          found.push(...node.shadowRoot.querySelectorAll(selector));
          roots.push(node.shadowRoot);
        }
        node = walker.nextNode();
      }
    }
    return found;
  }

  /* A página está invertida pelo Modo Escuro (ou outro filtro de inversão)? */
  function paginaInvertida () {
    try {
      return /invert\(/.test(getComputedStyle(document.documentElement).filter || '');
    } catch (err) {
      return false;
    }
  }

  /* ------------------------------------------------------------ escolha lembrada */

  /*
   * A escolha vale por site: apagar as luzes no YouTube não muda o Reddit.
   * Ela fica no localStorage do próprio site, que o script lê na hora, sem
   * depender do AdGuard. Como reserva (se o navegador apagar os dados do
   * site), fica também uma cópia no armazenamento do AdGuard, separada por
   * site. Essa cópia só é consultada quando o site não tem a escolha
   * guardada, e pode chegar com atraso (de forma assíncrona).
   */
  const temGM = typeof GM_getValue === 'function' && typeof GM_setValue === 'function';
  const SITE = (location.hostname || '').replace(/^www\./, '');
  const CHAVE_LOCAL = 'modo-teatro:apagado-neste-site';
  const CHAVE_GM = 'apagado:' + SITE;
  const SEM_ENCAIXE = SITES_SEM_ENCAIXE.some((s) => SITE === s || SITE.endsWith('.' + s));

  const paraSimNao = (bruto) => bruto === true || bruto === 'true';

  /*
   * Só a escolha das luzes (;) é guardada. O vídeo centralizado (⇧;) não é
   * lembrado: vale só até ser desfeito ou a página recarregar.
   */
  const MEMORIA_LUZES = { local: CHAVE_LOCAL, gm: CHAVE_GM, ler: paraSimNao, texto: (v) => (v ? 'true' : 'false') };

  function lerDoSite (mem) {
    mem = mem || MEMORIA_LUZES;
    try {
      const v = localStorage.getItem(mem.local);
      return v === null ? null : mem.ler(v);
    } catch (err) {
      log('não consegui ler a escolha deste site', err);
      return null;
    }
  }

  /*
   * Lê a escolha deste site. Devolve true ou false; ou null quando o AdGuard
   * vai responder depois: nesse caso, aoChegar recebe o valor quando chegar.
   */
  function lerMemoria (aoChegar, mem) {
    mem = mem || MEMORIA_LUZES;
    if (!OPCOES.lembrarEstado) return false;
    const doSite = lerDoSite(mem);
    if (doSite !== null) return doSite;
    if (!temGM) return false;
    try {
      const bruto = GM_getValue(mem.gm, null);
      if (bruto && typeof bruto.then === 'function') {
        bruto.then((valor) => {
          if (valor === null || valor === undefined) return;
          const sim = mem.ler(valor);
          guardarNoSite(sim, mem);
          aoChegar(sim);
        }, (err) => log('não consegui ler a reserva do AdGuard', err));
        return null;
      }
      if (bruto === null || bruto === undefined) return false;
      const sim = mem.ler(bruto);
      guardarNoSite(sim, mem);
      return sim;
    } catch (err) {
      log('não consegui ler a reserva do AdGuard', err);
      return false;
    }
  }

  function guardarNoSite (valor, mem) {
    mem = mem || MEMORIA_LUZES;
    try {
      localStorage.setItem(mem.local, mem.texto(valor));
    } catch (err) {
      log('não consegui guardar a escolha neste site', err);
    }
  }

  function gravarMemoria (valor, mem) {
    mem = mem || MEMORIA_LUZES;
    if (!OPCOES.lembrarEstado) return;
    guardarNoSite(valor, mem);
    if (!temGM || !SITE) return;
    try {
      const r = GM_setValue(mem.gm, mem.texto(valor));
      if (r && typeof r.then === 'function') r.then(null, (err) => log('não consegui gravar a reserva no AdGuard', err));
    } catch (err) {
      log('não consegui gravar a reserva no AdGuard', err);
    }
  }

  /* Nos players embutidos, quem guarda a escolha é a página principal (o site da aba) */
  let lembrado = false;
  let suspensoNestaAba = false; /* com acenderAoTerminar sem retomarAoTocar: o vídeo terminou, e as luzes só apagam sozinhas de novo depois de um ; */
  /*
   * Ao abrir a página, só o localStorage do site é lido (responde na hora e
   * não custa nada). A reserva do AdGuard só é consultada quando algum vídeo
   * começa a tocar (ou já está tocando): assim, as páginas sem vídeo, que são
   * a maioria, não pedem nada ao AdGuard.
   */
  let reservaPendente = false;
  if (!EM_IFRAME) {
    const doSite = OPCOES.lembrarEstado ? lerDoSite() : false;
    lembrado = doSite === true;
    reservaPendente = doSite === null && OPCOES.lembrarEstado && temGM;
  }

  /* Consulta a reserva do AdGuard uma vez, quando ela passa a importar */
  function lerReserva () {
    if (!reservaPendente) return;
    reservaPendente = false;
    const lido = lerMemoria(aplicarEscolha);
    if (lido !== null) aplicarEscolha(lido);
  }
  /* A escolha lembrada faz as luzes apagarem sozinhas? */
  const apagaSozinho = () => lembrado;

  /* ------------------------------------------------------------ modo lembrado (todos os sites) */

  /*
   * O modo (vídeo centralizado ou normal) é um só para todos os sites, como
   * a regra de um campeonato: vale em qualquer estádio. Ele fica no
   * armazenamento do AdGuard (o mesmo em todos os sites), com uma cópia no
   * localStorage de cada site, que responde na hora. A cópia é usada ao
   * apagar; quando o AdGuard responde (pode ser com atraso), o valor dele
   * vale, e o vídeo vai para o centro ou sai dele se as luzes já estiverem
   * apagadas. Sem as funções GM_, a cópia do site é a única memória.
   */
  const CHAVE_MODO_LOCAL = 'modo-teatro:modo-centralizado';
  const CHAVE_MODO_GM = 'modo-centralizado';
  /* Desde a v0.17, com centralizarSempre, o vídeo vai sempre para o meio e este modo antigo não é usado */
  /* Desde a v0.28, com tresModos, os três modos têm memória própria (mais abaixo) e o modo antigo não é usado */
  const TRES_MODOS = OPCOES.tresModos && !EM_IFRAME;
  const usaModoAntigo = OPCOES.lembrarModo && OPCOES.centralizarComShift && !OPCOES.centralizarSempre && !OPCOES.tresModos && !EM_IFRAME;
  const usaModo = TRES_MODOS || usaModoAntigo;
  const CENTRO_SEMPRE = OPCOES.centralizarSempre && !OPCOES.tresModos && !EM_IFRAME;
  let modoCentro = false;
  let pedidoModo = 0;     /* cada pedido ao AdGuard e cada troca sua ganham um número: só a resposta mais nova vale */
  let modoLidoDoAdGuard = false;
  if (usaModoAntigo) {
    try {
      modoCentro = paraSimNao(localStorage.getItem(CHAVE_MODO_LOCAL));
    } catch (err) {
      log('não consegui ler o modo guardado neste site', err);
    }
  }
  /* O modo lembrado é o centralizado? */
  const modoCentralizado = () => CENTRO_SEMPRE || (usaModo && modoCentro);

  function copiarModoNoSite (valor) {
    try {
      localStorage.setItem(CHAVE_MODO_LOCAL, valor ? 'true' : 'false');
    } catch (err) {
      log('não consegui guardar o modo neste site', err);
    }
  }

  /* Você trocou o modo (⇧;): vale para todos os sites */
  function guardarModo (valor) {
    if (!usaModoAntigo) return;
    pedidoModo++;
    modoCentro = valor;
    copiarModoNoSite(valor);
    if (!temGM) return;
    try {
      const r = GM_setValue(CHAVE_MODO_GM, valor ? 'true' : 'false');
      if (r && typeof r.then === 'function') r.then(null, (err) => log('não consegui gravar o modo no AdGuard', err));
    } catch (err) {
      log('não consegui gravar o modo no AdGuard', err);
    }
  }

  /* Pede o modo ao AdGuard; a resposta vale quando chegar, se você não trocou o modo nesse meio-tempo */
  function lerModo () {
    if (!usaModoAntigo || !temGM) return;
    modoLidoDoAdGuard = true;
    const numero = ++pedidoModo;
    const aoChegar = (bruto) => {
      if (numero !== pedidoModo || bruto === null || bruto === undefined) return;
      aplicarModo(paraSimNao(bruto));
    };
    try {
      const bruto = GM_getValue(CHAVE_MODO_GM, null);
      if (bruto && typeof bruto.then === 'function') bruto.then(aoChegar, (err) => log('não consegui ler o modo no AdGuard', err));
      else aoChegar(bruto);
    } catch (err) {
      log('não consegui ler o modo no AdGuard', err);
    }
  }

  /* Modo vindo do AdGuard (talvez mudado em outro site): vale já, também com as luzes apagadas */
  function aplicarModo (valor) {
    copiarModoNoSite(valor);
    if (valor === modoCentro) return;
    modoCentro = valor;
    log('modo lembrado: ' + (valor ? 'centralizado' : 'normal'));
    if (!apagado || fullscreenElement()) return;
    if (valor && !centralizado) {
      centralizar();
    } else if (!valor && centralizado) {
      centroApagouAsLuzes = false;
      descentralizar();
      agendar();
    }
  }

  /* O modo só é pedido ao AdGuard quando passa a importar (um vídeo tocou), uma vez por página */
  function lerModoUmaVez () {
    if (!modoLidoDoAdGuard) lerModo();
  }

  if (usaModoAntigo) {
    ouvintesDeInicio.push(lerModoUmaVez);
    /* Ao voltar para a aba, o modo pode ter mudado em outro site */
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && modoLidoDoAdGuard) lerModo();
    });
  }

  /* ------------------------------------------------------------ fundo lembrado: preto ou ambiente (todos os sites) */

  /*
   * O fundo do vídeo centralizado (preto ou ambiente) é um só para todos os
   * sites, como o modo antigo: fica no armazenamento do AdGuard, com uma cópia
   * no localStorage de cada site, lida na hora. O AdGuard só é consultado
   * quando um vídeo toca ou você usa o ; ou o ⇧;, e a resposta, se chegar
   * depois, vale na hora, também com as luzes já apagadas.
   */
  const CHAVE_AMBIENTE_LOCAL = 'modo-teatro:modo-ambiente';
  const CHAVE_AMBIENTE_GM = 'modo-ambiente';
  const usaAmbiente = (CENTRO_SEMPRE || TRES_MODOS) && OPCOES.modoAmbiente;
  const usaAmbienteAntigo = usaAmbiente && !TRES_MODOS;
  let ambienteLigado = false;
  let pedidoAmbiente = 0;   /* só a resposta mais nova do AdGuard vale, e nenhuma vale depois de você trocar o fundo */
  let ambienteLidoDoAdGuard = false;
  if (usaAmbienteAntigo) {
    try {
      ambienteLigado = paraSimNao(localStorage.getItem(CHAVE_AMBIENTE_LOCAL));
    } catch (err) {
      log('não consegui ler o fundo guardado neste site', err);
    }
  }

  function copiarAmbienteNoSite (valor) {
    try {
      localStorage.setItem(CHAVE_AMBIENTE_LOCAL, valor ? 'true' : 'false');
    } catch (err) {
      log('não consegui guardar o fundo neste site', err);
    }
  }

  /* Você trocou o fundo (⇧;): vale para todos os sites */
  function guardarAmbiente (valor) {
    if (!usaAmbienteAntigo) return;
    pedidoAmbiente++;
    ambienteLigado = valor;
    copiarAmbienteNoSite(valor);
    if (!temGM) return;
    try {
      const r = GM_setValue(CHAVE_AMBIENTE_GM, valor ? 'true' : 'false');
      if (r && typeof r.then === 'function') r.then(null, (err) => log('não consegui gravar o fundo no AdGuard', err));
    } catch (err) {
      log('não consegui gravar o fundo no AdGuard', err);
    }
  }

  function lerAmbiente () {
    if (!usaAmbienteAntigo || !temGM) return;
    ambienteLidoDoAdGuard = true;
    const numero = ++pedidoAmbiente;
    const aoChegar = (bruto) => {
      if (numero !== pedidoAmbiente || bruto === null || bruto === undefined) return;
      const valor = paraSimNao(bruto);
      copiarAmbienteNoSite(valor);
      if (valor === ambienteLigado) return;
      ambienteLigado = valor;
      log('fundo lembrado: ' + (valor ? 'ambiente' : 'preto'));
      ultimoEstilo = '';
      agendar();
    };
    try {
      const bruto = GM_getValue(CHAVE_AMBIENTE_GM, null);
      if (bruto && typeof bruto.then === 'function') bruto.then(aoChegar, (err) => log('não consegui ler o fundo no AdGuard', err));
      else aoChegar(bruto);
    } catch (err) {
      log('não consegui ler o fundo no AdGuard', err);
    }
  }

  function lerAmbienteUmaVez () {
    if (!ambienteLidoDoAdGuard) lerAmbiente();
  }

  if (usaAmbienteAntigo) {
    ouvintesDeInicio.push(lerAmbienteUmaVez);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && ambienteLidoDoAdGuard) lerAmbiente();
    });
  }

  /* ------------------------------------------------------------ os três modos (desde a v0.28) */

  /*
   * Três modos, um só para todos os sites, que o ⇧; alterna em ciclo:
   *   comum: as luzes apagam e o vídeo fica onde está;
   *   centralizado: o vídeo vai para o meio da janela, com fundo preto;
   *   ambiente: no meio, com as cores do vídeo em volta.
   * O modo fica no armazenamento do AdGuard, com uma cópia no localStorage de
   * cada site, lida na hora (como o modo e o fundo das versões anteriores).
   * Sem nada guardado, vale o centralizado, que era o padrão da v0.17 à v0.27
   * (com o fundo ambiente, se esse fundo estava lembrado neste site).
   * modoCentro e ambienteLigado continuam existindo, derivados do modo.
   */
  const MODOS = OPCOES.modoAmbiente ? ['comum', 'centralizado', 'ambiente'] : ['comum', 'centralizado'];
  const CHAVE_MODOS_LOCAL = 'modo-teatro:tres-modos';
  const CHAVE_MODOS_GM = 'tres-modos';
  let modoAtual = 'centralizado';
  let pedidoModos = 0;      /* só a resposta mais nova do AdGuard vale, e nenhuma vale depois de você trocar o modo */
  let modosLidoDoAdGuard = false;
  const modoValido = (v) => (MODOS.includes(v) ? v : null);

  function definirModoAtual (m) {
    modoAtual = m;
    modoCentro = m !== 'comum';
    ambienteLigado = m === 'ambiente';
  }

  if (TRES_MODOS) {
    definirModoAtual('centralizado');
    try {
      const guardado = modoValido(localStorage.getItem(CHAVE_MODOS_LOCAL));
      if (guardado) definirModoAtual(guardado);
      else if (OPCOES.modoAmbiente && paraSimNao(localStorage.getItem(CHAVE_AMBIENTE_LOCAL))) definirModoAtual('ambiente');
    } catch (err) {
      log('não consegui ler o modo guardado neste site', err);
    }
  }

  function copiarModosNoSite (m) {
    try {
      localStorage.setItem(CHAVE_MODOS_LOCAL, m);
    } catch (err) {
      log('não consegui guardar o modo neste site', err);
    }
  }

  /* Você trocou o modo (⇧;): vale para todos os sites */
  function guardarModos (m) {
    if (!TRES_MODOS) return;
    pedidoModos++;
    definirModoAtual(m);
    copiarModosNoSite(m);
    if (!temGM) return;
    try {
      const r = GM_setValue(CHAVE_MODOS_GM, m);
      if (r && typeof r.then === 'function') r.then(null, (err) => log('não consegui gravar o modo no AdGuard', err));
    } catch (err) {
      log('não consegui gravar o modo no AdGuard', err);
    }
  }

  /* Põe o que está na tela de acordo com o modo (com as luzes apagadas): centraliza, desfaz o centro e troca o fundo */
  function ajustarAoModo () {
    if (!apagado || fullscreenElement()) return;
    if (modoCentralizado() && !centralizado) {
      if (!pausadoPelaTelaCheia && !pausadoPeloVideo) centralizar();
    } else if (!modoCentralizado() && centralizado) {
      anguloCentro = 0;
      descentralizar();
    }
    ultimoEstilo = '';
    agendar();
  }

  /* Pede o modo ao AdGuard; a resposta vale quando chegar, se você não trocou o modo nesse meio-tempo */
  function lerModos () {
    if (!TRES_MODOS || !temGM) return;
    modosLidoDoAdGuard = true;
    const numero = ++pedidoModos;
    const aoChegar = (bruto) => {
      const valor = modoValido(bruto);
      if (numero !== pedidoModos || !valor) return;
      copiarModosNoSite(valor);
      if (valor === modoAtual) return;
      definirModoAtual(valor);
      log('modo lembrado: ' + valor);
      ajustarAoModo();
    };
    try {
      const bruto = GM_getValue(CHAVE_MODOS_GM, null);
      if (bruto && typeof bruto.then === 'function') bruto.then(aoChegar, (err) => log('não consegui ler o modo no AdGuard', err));
      else aoChegar(bruto);
    } catch (err) {
      log('não consegui ler o modo no AdGuard', err);
    }
  }

  function lerModosUmaVez () {
    if (!modosLidoDoAdGuard) lerModos();
  }

  if (TRES_MODOS) {
    ouvintesDeInicio.push(lerModosUmaVez);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && modosLidoDoAdGuard) lerModos();
    });
  }

  /* ------------------------------------------------------------ escolha do vídeo */

  /*
   * manual = true quando você aperta ;. Só nesse caso vale o plano B (o maior
   * quadro embutido grande na tela), para não deixar as luzes apagadas sozinhas
   * em volta de um anúncio.
   */
  function escolherAlvo (manual) {
    let videos = Array.from(document.getElementsByTagName('video')).filter(grandeOBastante);
    let tocando = videos.filter(isPlaying);

    /* Nada tocando nos vídeos comuns: procura também dentro de shadow DOM */
    if (!tocando.length) {
      const sombra = findInShadowRoots('video').filter(grandeOBastante);
      /* Daqui em diante, o início desses vídeos também é ouvido (apagar sozinho, troca de vídeo) */
      for (const v of sombra) ouvirRaiz(v.getRootNode());
      if (sombra.length) {
        videos = videos.concat(sombra);
        tocando = videos.filter(isPlaying);
      }
    }

    const tocandoNaTela = tocando.filter((v) => visibleArea(v) > 0);
    if (tocandoNaTela.length) return pickLargest(tocandoNaTela);
    if (tocando.length) return pickLargest(tocando);

    /* Players embutidos que avisaram que estão tocando (ou pausados) */
    const quadros = listarQuadros(manual).filter((f) =>
      grandeOBastante(f) && visibleArea(f) > 0);
    const quadrosComVideo = quadros.filter((f) => quadrosTocando.has(f));
    const quadrosTocandoAgora = quadrosComVideo.filter((f) => quadrosTocando.get(f));
    if (quadrosTocandoAgora.length) return pickLargest(quadrosTocandoAgora);

    const naTela = videos.filter((v) => visibleArea(v) > 0);
    if (naTela.length) return pickLargest(naTela);

    if (quadrosComVideo.length) return pickLargest(quadrosComVideo);

    if (OPCOES.incluirIncorporados) {
      const incorporados = quadros.filter((f) => INCORPORADOS.test(f.src || ''));
      if (incorporados.length) return pickLargest(incorporados);
    }

    /* Plano B: o maior quadro embutido grande na tela (player que não avisa nada) */
    if (manual && OPCOES.rodarEmIframes) {
      const grandes = quadros.filter((f) => ocupaParteGrande(f));
      if (grandes.length) return pickLargest(grandes);
    }

    return null;
  }

  /*
   * Cantos retos (cantosRetos, desde a v0.29): enquanto as luzes estão apagadas,
   * o vídeo e os elementos em volta dele que têm o mesmo tamanho (a caixa do
   * player, que no YouTube é quem arredonda) ficam com border-radius: 0. É
   * pelo estilo do próprio elemento (CSSOM, que a proteção de estilos dos
   * sites não bloqueia), guardando o valor que ele tinha para devolver ao
   * acender. Chamado com true ao apagar e ao trocar de vídeo; com false, ao
   * acender, pausar e entrar em tela cheia.
   */
  let cantosTirados = []; /* [{ el, valor, prioridade }] */
  function cantosRetos (ligar) {
    for (const c of cantosTirados) {
      try {
        if (c.valor) c.el.style.setProperty('border-radius', c.valor, c.prioridade);
        else c.el.style.removeProperty('border-radius');
      } catch (err) { /* o elemento saiu da página */ }
    }
    cantosTirados = [];
    if (!ligar || !OPCOES.cantosRetos || !alvo || alvo.nodeType !== 1 || !alvo.isConnected) return;
    try {
      const base = alvo.getBoundingClientRect();
      let node = alvo;
      for (let i = 0; node && node.nodeType === 1 && i < 8; i++) {
        const r = node.getBoundingClientRect();
        if (Math.abs(r.width - base.width) > 2 || Math.abs(r.height - base.height) > 2) break;
        const raio = getComputedStyle(node).borderRadius;
        if (raio && !/^0(px)?$/.test(raio.trim())) {
          cantosTirados.push({ el: node, valor: node.style.getPropertyValue('border-radius'), prioridade: node.style.getPropertyPriority('border-radius') });
          node.style.setProperty('border-radius', '0px', 'important');
        }
        const raiz = node.getRootNode && node.getRootNode();
        node = node.parentElement || (raiz && raiz.host) || null;
      }
    } catch (err) {
      log('não consegui tirar os cantos arredondados', err);
    }
  }

  /* Cantos arredondados do player: o do vídeo ou o de um contêiner do mesmo tamanho */
  function raioDoAlvo (el) {
    const base = el.getBoundingClientRect();
    let node = el;
    for (let i = 0; node && node.nodeType === 1 && i < 5; i++) {
      const r = node.getBoundingClientRect();
      if (Math.abs(r.width - base.width) > 2 || Math.abs(r.height - base.height) > 2) break;
      const raio = getComputedStyle(node).borderRadius;
      if (raio && !/^0(px)?$/.test(raio.trim())) return raio;
      const pai = node.parentElement;
      const raiz = node.getRootNode && node.getRootNode();
      node = pai || (raiz && raiz.host) || null;
    }
    return '0px';
  }

  /* ------------------------------------------------------------ encaixe no topo */

  /*
   * Ao apagar as luzes, a página rola até o player encostar no topo da janela.
   * Cabeçalhos fixos (ou grudados) que ficariam por cima dele, como a barra de
   * busca do YouTube, ficam invisíveis enquanto as luzes estão apagadas: estão
   * no escuro de qualquer jeito, mas sem isso tampariam o topo do vídeo. Se a
   * página não rolar o bastante, o player sobe com a propriedade CSS translate.
   * Pausa, tela cheia e acender devolvem tudo ao normal. Tudo é medido uma vez,
   * ao apagar ou ao trocar de vídeo; depois, só ao voltar da pausa ou da tela
   * cheia e ao redimensionar a janela.
   */
  let caixaMovida = null;        /* player que subiu com translate */
  let translateAnterior = '';    /* valor que ele tinha antes, para devolver */
  let prioridadeAnterior = '';
  let cabecalhosEscondidos = []; /* [elemento, visibility anterior, prioridade anterior] */
  let encaixado = false;         /* o encaixe foi feito para o vídeo iluminado atual */
  let usandoSubida = false;      /* o último encaixe precisou subir o player */
  let encaixeAgendado = false;
  let rolagemAntes = null;       /* [elemento, topo, esquerda] de cada área rolada pelo encaixe, antes dele */
  let guardaAte = 0;             /* até quando o encaixe é vigiado (0 = sem vigia) */
  let reencaixes = 0;            /* encaixes refeitos na vigia atual */
  let reencaixando = false;
  let rolagemDepois = null;      /* as mesmas áreas logo depois do encaixe */

  /* Pai de um elemento, atravessando o shadow DOM */
  function paiDe (node) {
    if (node.parentElement) return node.parentElement;
    const raiz = node.getRootNode && node.getRootNode();
    return (raiz && raiz.host) || null;
  }

  function contem (de, el) {
    for (let n = el; n; n = paiDe(n)) if (n === de) return true;
    return false;
  }

  /*
   * O player inteiro: o vídeo ou o contêiner mais externo do mesmo tamanho,
   * que costuma levar junto os controles do site.
   */
  function caixaDoPlayer (el) {
    const base = el.getBoundingClientRect();
    let caixa = el;
    let node = el;
    for (let i = 0; i < 6; i++) {
      node = paiDe(node);
      if (!node || node === document.body || node === document.documentElement) break;
      const r = node.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue; /* contêiner sem tamanho próprio: passa por ele */
      if (Math.abs(r.width - base.width) > 2 || Math.abs(r.height - base.height) > 2) break;
      caixa = node;
    }
    return caixa;
  }

  /* Cabeçalhos fixos (ou grudados) no topo da janela, por cima da faixa do player */
  function cabecalhosNoTopo (caixa) {
    const r = caixa.getBoundingClientRect();
    const esquerda = Math.max(r.left, 0);
    const direita = Math.min(r.right, window.innerWidth);
    const achados = [];
    if (direita - esquerda < 20) return achados;
    for (const x of [esquerda + 10, (esquerda + direita) / 2, direita - 10]) {
      let el = document.elementFromPoint(x, 1);
      while (el && el !== document.body && el !== document.documentElement) {
        if (contem(el, caixa) || contem(caixa, el)) break;
        const pos = getComputedStyle(el).position;
        if (pos === 'fixed' || pos === 'sticky') {
          const re = el.getBoundingClientRect();
          if (re.top <= 1 && re.bottom < window.innerHeight / 3 && !achados.includes(el)) achados.push(el);
          break;
        }
        el = paiDe(el);
      }
    }
    return achados;
  }

  /* Deixa invisíveis os cabeçalhos que tampariam o topo do player (até 3 camadas deles) */
  function esconderCabecalhos (caixa) {
    for (let volta = 0; volta < 3; volta++) {
      const achados = cabecalhosNoTopo(caixa);
      if (!achados.length) return;
      for (const el of achados) {
        cabecalhosEscondidos.push([el, el.style.getPropertyValue('visibility'), el.style.getPropertyPriority('visibility')]);
        el.style.setProperty('visibility', 'hidden', 'important');
        log('cabeçalho escondido', el);
      }
    }
  }

  function mostrarCabecalhos () {
    for (const [el, valor, prioridade] of cabecalhosEscondidos) {
      try {
        el.style.removeProperty('visibility');
        if (valor) el.style.setProperty('visibility', valor, prioridade);
      } catch (err) {
        log('não consegui mostrar o cabeçalho de novo', err);
      }
    }
    cabecalhosEscondidos = [];
  }

  /* Rola a página (e as áreas com rolagem própria) até o topo do player encostar no topo da janela */
  function rolarAteOTopo (caixa) {
    const antes = caixa.style.scrollMarginTop;
    caixa.style.scrollMarginTop = '0px';
    try {
      caixa.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'instant' });
    } catch (err) {
      try { caixa.scrollIntoView(true); } catch (e) { log('não consegui rolar até o vídeo', e); }
    }
    caixa.style.scrollMarginTop = antes;
  }

  /* A página e as áreas com rolagem própria que contêm o player */
  function areasDeRolagem (caixa) {
    const areas = [];
    const raiz = document.scrollingElement || document.documentElement;
    for (let n = paiDe(caixa); n; n = paiDe(n)) {
      if (n === raiz || n === document.body || n === document.documentElement) break;
      if (n.scrollHeight > n.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(n).overflowY)) areas.push(n);
    }
    areas.push(raiz);
    return areas;
  }

  const fotoDaRolagem = (areas) => areas.map((el) => [el, el.scrollTop, el.scrollLeft]);

  /* Volta a rolagem para onde estava antes do encaixe, se ninguém a mexeu depois */
  /* Você rolou, clicou ou apertou uma tecla: a vigia do encaixe para (a rolagem é sua) */
  function pararVigia () {
    guardaAte = 0;
  }

  function devolverRolagem () {
    pararVigia();
    if (rolagemAntes && rolagemDepois) {
      rolagemAntes.forEach(([el, topo, esquerda], i) => {
        const [, topoDepois, esquerdaDepois] = rolagemDepois[i];
        if (!el.isConnected) return;
        if (Math.abs(el.scrollTop - topoDepois) > 2 || Math.abs(el.scrollLeft - esquerdaDepois) > 2) return; /* você rolou: fica */
        try {
          el.scrollTo({ top: topo, left: esquerda, behavior: 'instant' });
        } catch (err) {
          el.scrollTop = topo;
          el.scrollLeft = esquerda;
        }
      });
    }
    rolagemAntes = null;
    rolagemDepois = null;
  }

  /*
   * Quem sobe quando a página não rola: o contêiner mais externo que corta o
   * que passa das bordas dele (como a lista dos Shorts). Se só o player
   * subisse, esse contêiner cortaria o topo do vídeo. Sem contêiner assim,
   * sobe o próprio player.
   */
  function quemSobe (caixa) {
    let escolhido = caixa;
    for (let n = paiDe(caixa); n && n !== document.body && n !== document.documentElement; n = paiDe(n)) {
      const cs = getComputedStyle(n);
      if (cs.position === 'fixed') break;
      if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible' || (cs.clipPath && cs.clipPath !== 'none')) escolhido = n;
    }
    return escolhido;
  }

  /* Devolve o player e os cabeçalhos ao normal */
  function devolverPlayer () {
    mostrarCabecalhos();
    if (!caixaMovida) return;
    try {
      caixaMovida.style.removeProperty('translate');
      if (translateAnterior) caixaMovida.style.setProperty('translate', translateAnterior, prioridadeAnterior);
    } catch (err) {
      log('não consegui devolver o player ao lugar', err);
    }
    caixaMovida = null;
  }

  /*
   * rolar = true: encaixe completo (ao apagar ou ao trocar de vídeo).
   * Também ao voltar da pausa ou da tela cheia, que devolvem a rolagem.
   * rolar = false: ao redimensionar a janela, esconde os cabeçalhos de novo e
   * só sobe o player se o último encaixe precisou disso, sem rolar.
   */
  function encaixarNoTopo (rolar) {
    devolverPlayer();
    if (!OPCOES.encaixarNoTopo || SEM_ENCAIXE || centralizado || !apagado || !alvoValido(alvo) || fullscreenElement()) return;
    if (!rolar && !encaixado) return;
    const caixa = caixaDoPlayer(alvo);

    if (rolar) {
      encaixado = true;
      usandoSubida = false;
      const areas = areasDeRolagem(caixa);
      /* Uma segunda rolagem (outro vídeo) guarda só o "depois": o "antes" é o do primeiro encaixe */
      if (!rolagemAntes) rolagemAntes = fotoDaRolagem(areas);
      rolarAteOTopo(caixa);
      rolagemDepois = rolagemAntes.map(([el]) => [el, el.scrollTop, el.scrollLeft]);
      /* Vigia o encaixe por um tempo, caso o site mexa na rolagem sozinho */
      if (!reencaixando) {
        guardaAte = performance.now() + GUARDA_ENCAIXE;
        reencaixes = 0;
      }
    }
    esconderCabecalhos(caixa);
    if (!OPCOES.subirSeNaoRolar || (!rolar && !usandoSubida)) return;

    /* A página não rolou o bastante: o player sobe até o topo */
    const sobra = Math.round(caixa.getBoundingClientRect().top);
    if (sobra <= 1) return;
    const sobe = quemSobe(caixa);
    const atual = getComputedStyle(sobe).translate;
    if (atual && atual !== 'none' && !/^0(px)?( 0(px)?)?$/.test(atual.trim())) {
      log('o player já usa translate: não vou movê-lo');
      return;
    }
    translateAnterior = sobe.style.getPropertyValue('translate');
    prioridadeAnterior = sobe.style.getPropertyPriority('translate');
    sobe.style.setProperty('translate', '0 ' + (-sobra) + 'px', 'important');
    caixaMovida = sobe;
    usandoSubida = true;
    log('player subiu ' + sobra + ' px', sobe);
  }

  /* Ao redimensionar a janela, o encaixe é refeito sem rolar (uma vez por quadro) */
  function aoRedimensionar () {
    if (!encaixado || encaixeAgendado) return;
    encaixeAgendado = true;
    requestAnimationFrame(() => {
      encaixeAgendado = false;
      if (apagado && !pausadoPeloVideo && !pausadoPelaTelaCheia && !foraDaTela) encaixarNoTopo(false);
    });
  }

  /* ------------------------------------------------------------ vídeo centralizado (⇧;) */

  /*
   * ⇧; põe o player no meio da janela, do tamanho que ele teria em tela cheia
   * reduzido ao tamanho escolhido (tamanhoCentro), sem barras pretas sobrando: é como levar a
   * TV para o centro da sala. O player sai do lugar dele na página e fica
   * fixo no meio da janela (position: fixed), com os controles do site junto.
   * Para isso funcionar em qualquer site, os elementos em volta dele que o
   * prenderiam (transformações, filtros, contenção, recortes, camadas) ficam
   * neutros enquanto o vídeo está centralizado; tudo isso fica no escuro. Ao
   * desfazer, cada propriedade volta exatamente ao que era. O centro não fica
   * lembrado.
   */
  let centralizado = false;
  let centroApagouAsLuzes = false; /* o ⇧; apagou as luzes: ao desfazer, elas acendem */
  let caixaCentro = null;
  let proporcaoCentro = 16 / 9;
  let mudancasCentro = new Map(); /* elemento → Map(propriedade → [valor anterior, prioridade anterior]) */
  let observadorCentro = null;
  let centroAgendado = false;
  let centroEmTelaCheia = false;
  let rolagemAntesCentro = null;  /* [x, y] da página antes de centralizar */
  let rolagemDepoisCentro = null; /* [x, y] logo depois */
  let paiDoCentro = null;         /* quem era o elemento em volta da caixa quando o centro foi aplicado (o YouTube troca o player de lugar entre os Shorts) */
  let ajusteCentro = [0, 0];      /* quanto a caixa saiu do lugar por causa de um ancestral que a prende (ela é puxada de volta) */
  let videoDoCentro = null;       /* vídeo cujos eventos (novo vídeo, novo formato) refazem o centro */

  /* Muda uma propriedade com !important, guardando o valor anterior (uma vez) para devolver */
  function mudarNoCentro (el, prop, valor) {
    let props = mudancasCentro.get(el);
    if (!props) {
      props = new Map();
      mudancasCentro.set(el, props);
    }
    if (!props.has(prop)) props.set(prop, [el.style.getPropertyValue(prop), el.style.getPropertyPriority(prop)]);
    if (el.style.getPropertyValue(prop) !== valor || el.style.getPropertyPriority(prop) !== 'important') {
      el.style.setProperty(prop, valor, 'important');
      return true;
    }
    return false;
  }

  /*
   * Onde o centro pode ser aplicado: o vídeo e os contêineres em volta dele que são o
   * próprio player, com os controles. Vale o contêiner do mesmo tamanho e
   * também o que só tem barras pretas a mais (vídeo vertical ou 4:3 num player
   * 16:9): uma medida igual, o vídeo no meio da outra e no máximo 4 vezes a
   * área dele. Uma coluna da página com o vídeo no topo não conta. A subida
   * para numa caixa que guarda o formato sozinha (aspect-ratio, ou o truque do
   * padding em porcentagem): por fora dela, o player ficaria preso ao formato
   * antigo.
   */
  function candidatosParaCentralizar (el) {
    const base = el.getBoundingClientRect();
    const areaBase = base.width * base.height;
    const lista = [el];
    let node = el;
    for (let i = 0; i < 8; i++) {
      node = paiDe(node);
      if (!node || node === document.body || node === document.documentElement) break;
      const r = node.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue; /* contêiner sem tamanho próprio: passa por ele */
      const mesmaLargura = Math.abs(r.width - base.width) <= 2;
      const mesmaAltura = Math.abs(r.height - base.height) <= 2;
      const noMeioH = Math.abs((r.left + r.right) - (base.left + base.right)) <= 4;
      const noMeioV = Math.abs((r.top + r.bottom) - (base.top + base.bottom)) <= 4;
      const serve = (mesmaLargura && mesmaAltura) ||
        (r.width * r.height <= areaBase * 4 && ((mesmaLargura && noMeioV) || (mesmaAltura && noMeioH)));
      if (!serve) break;
      lista.unshift(node);
      const cs = getComputedStyle(node);
      const preenchimento = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
      if ((cs.aspectRatio && cs.aspectRatio !== 'auto') || preenchimento >= r.height * 0.5) break;
    }
    return lista; /* do mais externo para o mais interno; o último é o próprio vídeo */
  }

  /*
   * Os elementos entre a caixa centralizada e o vídeo acompanharam o novo
   * tamanho? Se algum deles tem tamanho próprio (como o player dos Shorts,
   * dentro da caixa do Short), a caixa encolhe e o vídeo fica cortado: é como
   * trocar a moldura de um quadro sem trocar o quadro. O vídeo em si não entra
   * na conta, porque muitos sites só o ajustam depois do aviso de resize.
   */
  function acompanhaOCentro (caixa) {
    const m = medidasDoCentro();
    for (let n = paiDe(alvo); n && n !== caixa; n = paiDe(n)) {
      const r = n.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue; /* contêiner sem tamanho próprio */
      if (Math.abs(r.width - m.w) > 2 || Math.abs(r.height - m.h) > 2) return false;
    }
    return true;
  }

  /* Formato do vídeo: o do próprio vídeo; num player embutido, o do quadro */
  function proporcaoDoVideo (caixa) {
    if (alvo instanceof HTMLVideoElement && alvo.videoWidth > 0 && alvo.videoHeight > 0) {
      return alvo.videoWidth / alvo.videoHeight;
    }
    const r = (alvo || caixa).getBoundingClientRect();
    return r.width > 0 && r.height > 0 ? r.width / r.height : 16 / 9;
  }

  /* Tamanho escolhido (degrau válido) ou null */
  function tamanhoValido (valor) {
    const n = typeof valor === 'string' ? parseFloat(valor) : valor;
    return TAMANHOS_CENTRO.includes(n) ? n : null;
  }

  function lerTamanhoLocal () {
    try {
      return localStorage.getItem(CHAVE_TAMANHO_LOCAL);
    } catch (err) {
      return null;
    }
  }

  /* Tamanho guardado: cópia no site (na hora) e um valor só no AdGuard, para todos os sites */
  function guardarTamanho (valor) {
    try {
      localStorage.setItem(CHAVE_TAMANHO_LOCAL, String(valor));
    } catch (err) {
      log('não consegui guardar o tamanho neste site', err);
    }
    if (!temGM) return;
    try {
      const r = GM_setValue(CHAVE_TAMANHO_GM, String(valor));
      if (r && typeof r.then === 'function') r.then(null, (err) => log('não consegui gravar o tamanho no AdGuard', err));
    } catch (err) {
      log('não consegui gravar o tamanho no AdGuard', err);
    }
  }

  /*
   * Pede o tamanho ao AdGuard (o mesmo em todos os sites e abas). Ao abrir a
   * página, a cada vez que o vídeo vai para o meio e ao voltar para a aba
   * (desde a v0.18; antes, só ao abrir, e uma aba já aberta ficava com o
   * tamanho antigo). Se você trocar o tamanho enquanto a resposta não chega,
   * ela não vale. refazerNaHora: a resposta imediata também refaz o centro
   * (dentro de centralizar, não: o centro ainda vai ser montado).
   */
  function lerTamanhoGM (refazerNaHora) {
    if (!temGM) return;
    const trocasAoPedir = trocasDoTamanho;
    const aplicar = (bruto, naHora) => {
      const n = tamanhoValido(bruto);
      if (n === null || trocasDoTamanho !== trocasAoPedir || n === tamanhoCentro) return;
      tamanhoCentro = n;
      log('tamanho lido do AdGuard', n);
      try { localStorage.setItem(CHAVE_TAMANHO_LOCAL, String(n)); } catch (err) { /* sem cópia neste site */ }
      if ((!naHora || refazerNaHora) && centralizado && !centroEmTelaCheia && caixaCentro) {
        aplicarNoPlayer(true);
        avisarTamanho();
        agendar();
      }
    };
    try {
      const bruto = GM_getValue(CHAVE_TAMANHO_GM, null);
      if (bruto && typeof bruto.then === 'function') bruto.then((b) => aplicar(b, false), (err) => log('não consegui ler o tamanho no AdGuard', err));
      else aplicar(bruto, true);
    } catch (err) {
      log('não consegui ler o tamanho no AdGuard', err);
    }
  }

  /* ⇧↓ aumenta e ⇧↑ diminui (0 = não é a tecla do tamanho); até a v0.28, era o contrário */
  function passoDoTamanho (event, semOutras) {
    if (!OPCOES.tamanhoComShift || !semOutras || !event.shiftKey) return 0;
    if (event.key === 'ArrowDown') return 1;
    if (event.key === 'ArrowUp') return -1;
    return 0;
  }

  /* ⇧→ gira para a direita e ⇧← para a esquerda (0 = não é a tecla do giro) */
  function passoDoGiro (event, semOutras) {
    if (!OPCOES.girarComShift || !semOutras || !event.shiftKey) return 0;
    if (event.key === 'ArrowRight') return 1;
    if (event.key === 'ArrowLeft') return -1;
    return 0;
  }

  /*
   * Gira o player centralizado 90° (a caixa inteira, com os controles do
   * site, pela propriedade rotate em volta do meio). Deitado (90° ou 270°),
   * o espaço na tela tem o formato invertido: medidasDoCentro calcula a
   * caixa já com a largura e a altura trocadas, e o site recebe o tamanho
   * novo pelo aviso de resize.
   */
  function girarCentro (passos) {
    anguloCentro = (anguloCentro + passos * 90 + 360) % 360;
    if (centralizado && !centroEmTelaCheia && caixaCentro) {
      if (aplicarNoPlayer(true)) avisarTamanho();
      agendar();
    }
    mostrarAviso('Rotação: ' + anguloCentro + '°');
  }

  /* Muda o degrau do tamanho e, se o vídeo está centralizado, refaz o centro na hora */
  function mudarTamanhoCentro (passos) {
    const i = TAMANHOS_CENTRO.indexOf(tamanhoCentro);
    const novo = TAMANHOS_CENTRO[Math.min(TAMANHOS_CENTRO.length - 1, Math.max(0, i + passos))];
    trocasDoTamanho++;
    if (novo !== tamanhoCentro) {
      tamanhoCentro = novo;
      guardarTamanho(novo);
      if (centralizado && !centroEmTelaCheia) {
        aplicarNoPlayer(true);
        avisarTamanho();
        agendar();
      }
    }
    mostrarAviso('Tamanho: ' + Math.round(tamanhoCentro * 100) + '%');
  }

  /* Posição e tamanho no meio da janela: o tamanho escolhido do que a tela cheia ocuparia */
  function medidasDoCentro () {
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = window.innerHeight;
    /* Deitado (90° ou 270°), o vídeo ocupa na tela o formato invertido */
    const deitado = anguloCentro === 90 || anguloCentro === 270;
    const formato = deitado ? 1 / proporcaoCentro : proporcaoCentro;
    const w = Math.round(Math.min(vw * tamanhoCentro, vh * tamanhoCentro * formato));
    const h = Math.round(w / formato);
    const l = Math.round((vw - w) / 2), t = Math.round((vh - h) / 2);
    /* l, t, w, h: o espaço que o vídeo ocupa na tela; cl, ct, cw, ch: a caixa antes do giro (com o mesmo meio) */
    const cw = deitado ? h : w, ch = deitado ? w : h;
    return { l: l, t: t, w: w, h: h, cl: Math.round((vw - cw) / 2), ct: Math.round((vh - ch) / 2), cw: cw, ch: ch };
  }

  /* Põe o player no meio. Devolve true se algo mudou (o tamanho, por exemplo) */
  function aplicarNoPlayer (conferir) {
    const c = caixaCentro;
    const m = medidasDoCentro();
    const regras = [
      ['position', 'fixed'], ['left', (m.cl - ajusteCentro[0]) + 'px'], ['top', (m.ct - ajusteCentro[1]) + 'px'], ['right', 'auto'], ['bottom', 'auto'],
      ['width', m.cw + 'px'], ['height', m.ch + 'px'], ['min-width', '0'], ['min-height', '0'],
      ['max-width', 'none'], ['max-height', 'none'], ['margin', '0'], ['padding', '0'],
      ['box-sizing', 'border-box'], ['transform', 'none'], ['translate', 'none'], ['scale', 'none'],
      ['rotate', anguloCentro ? anguloCentro + 'deg' : 'none'], ['transform-origin', '50% 50%'], ['z-index', '2147483645']
    ];
    let mudou = false;
    let tamanhoMudou = false;
    for (const [prop, valor] of regras) {
      if (mudarNoCentro(c, prop, valor)) {
        mudou = true;
        if (prop === 'width' || prop === 'height') tamanhoMudou = true;
      }
    }
    /*
     * Confere onde a caixa foi parar. Se algum elemento em volta ainda a prende
     * (o YouTube coloca o player dentro da caixa de cada Short, e essa caixa
     * vira a "janela" do fixed), ela sai do lugar: o script empurra de volta
     * pela diferença medida, em vez de confiar só nas propriedades que
     * ele conhece.
     */
    if ((mudou || conferir) && c.isConnected) {
      for (let volta = 0; volta < 2; volta++) {
        const r = c.getBoundingClientRect();
        const dx = Math.round(r.left - m.l), dy = Math.round(r.top - m.t);
        if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) break;
        ajusteCentro = [ajusteCentro[0] + dx, ajusteCentro[1] + dy];
        mudarNoCentro(c, 'left', (m.cl - ajusteCentro[0]) + 'px');
        mudarNoCentro(c, 'top', (m.ct - ajusteCentro[1]) + 'px');
        mudou = true;
        log('a caixa saiu do lugar (' + dx + ', ' + dy + '): corrigido');
      }
    }
    /* Só uma mudança de tamanho (não de posição) merece avisar o site: avisar à toa faz o site refazer o layout e o vídeo tremer */
    return tamanhoMudou;
  }

  /*
   * Algo mudou por trás (o YouTube trocou o player de lugar ao passar para
   * outro Short, ou o vídeo novo tem outro formato): refaz o centro por
   * completo, de novo com os elementos em volta e a medida do formato.
   */
  function refazerCentro () {
    if (!centralizado || centroEmTelaCheia || !caixaCentro || !caixaCentro.isConnected) return;
    /* O site levou o player para o miniplayer: o centro sai e as luzes acendem até o vídeo voltar ao tamanho */
    if (foiParaMiniplayer()) {
      sairDoCentroNoMiniplayer();
      return;
    }
    /* O site tirou o vídeo de dentro da caixa (trocou o player de lugar): o centro é refeito do zero, com a caixa certa */
    if (alvoValido(alvo) && !contem(caixaCentro, alvo)) {
      log('o vídeo saiu da caixa centralizada: refazendo o centro');
      descentralizar();
      centralizar();
      return;
    }
    let mudou = false;
    if (alvo instanceof HTMLVideoElement && alvo.videoWidth > 0 && alvo.videoHeight > 0) {
      const formato = alvo.videoWidth / alvo.videoHeight;
      if (Math.abs(formato - proporcaoCentro) > 0.01) {
        proporcaoCentro = formato;
        mudou = true;
      }
    }
    if (paiDe(caixaCentro) !== paiDoCentro) {
      /* Player em outra caixa: o que prende a caixa é visto de novo, e o deslocamento começa do zero */
      paiDoCentro = paiDe(caixaCentro);
      segurarLugar(caixaCentro);
      ajusteCentro = [0, 0];
      liberarAncestrais();
      mudou = true;
    }
    /* Sem mudança de pai, só confere a posição: o deslocamento medido é corrigido aos poucos, sem recomeçar do zero (recomeçar faz o vídeo tremer) */
    if (aplicarNoPlayer(true) || mudou) avisarTamanho();
    agendar();
  }

  /*
   * Miniplayer com o vídeo centralizado: o YouTube leva o player inteiro para
   * a caixinha do canto ao sair da página do vídeo. Centralizado, o player
   * continua grande no meio, então o tamanho dele não diz nada: o que conta é
   * o lugar novo. Se o vídeo saiu da caixa centralizada, mede o vídeo; se a
   * caixa mudou de pai, mede o primeiro contêiner com tamanho em volta dela.
   * Pequeno na janela e bem menor que o centro, é miniplayer.
   */
  let centroNoMiniplayer = false;  /* o centro saiu por causa do miniplayer e volta quando o vídeo voltar ao tamanho */
  function foiParaMiniplayer () {
    if (!OPCOES.pausarNoMiniplayer || !alvoValido(alvo)) return false;
    let r = null;
    if (!contem(caixaCentro, alvo)) {
      r = alvo.getBoundingClientRect();
    } else if (paiDe(caixaCentro) !== paiDoCentro) {
      for (let n = paiDe(caixaCentro); n && n !== document.body && n !== document.documentElement; n = paiDe(n)) {
        if (!n.getBoundingClientRect) continue;
        const q = n.getBoundingClientRect();
        if (q.width > 0 && q.height > 0) { r = q; break; }
      }
    }
    if (!r || r.width <= 0 || r.height <= 0) return false;
    const area = r.width * r.height;
    const m = medidasDoCentro();
    return area < window.innerWidth * window.innerHeight * AREA_MINIMA_AUTO && area < m.w * m.h * ENCOLHIMENTO;
  }

  function sairDoCentroNoMiniplayer () {
    const m = medidasDoCentro();
    log('o player foi para o miniplayer: centro desfeito até o vídeo voltar ao tamanho');
    descentralizar();
    centroNoMiniplayer = true;
    /* Comparado ao tamanho do centro, o vídeo no miniplayer conta como encolhido */
    areaAoApagar = m.w * m.h;
    agendar();
  }

  /* Sem tecla nem rolagem, o site também pode trocar o player de lugar (navegação): confere a cada meio segundo, só com o vídeo centralizado */
  let timerPaiDoCentro = 0;
  function conferirPaiDoCentro () {
    if (!centralizado || centroEmTelaCheia || !caixaCentro || !caixaCentro.isConnected || !alvoValido(alvo)) return;
    if (paiDe(caixaCentro) !== paiDoCentro || !contem(caixaCentro, alvo)) refazerCentro();
  }

  /*
   * Vigia curta do centro: depois de uma tecla, rolagem, clique ou do início de
   * um vídeo, o centro é conferido a cada quadro por um instante (VIGIA_CENTRO).
   * Assim, quando o site troca o player de lugar (o Shorts faz isso a cada
   * Short), o vídeo volta ao meio no quadro seguinte, sem ficar torto por
   * alguns décimos de segundo. Fora desse instante, nada roda a cada quadro.
   */
  let vigiaCentroAte = 0;
  let vigiaCentroRodando = false;
  let ultimoRefazer = 0;
  function vigiarCentro () {
    if (!centralizado || centroEmTelaCheia) return;
    vigiaCentroAte = performance.now() + VIGIA_CENTRO;
    if (vigiaCentroRodando) return;
    vigiaCentroRodando = true;
    requestAnimationFrame(passoDaVigiaCentro);
  }

  function passoDaVigiaCentro () {
    if (!centralizado || centroEmTelaCheia || !caixaCentro || performance.now() > vigiaCentroAte) {
      vigiaCentroRodando = false;
      return;
    }
    if (caixaCentro.isConnected) {
      const m = medidasDoCentro();
      const r = caixaCentro.getBoundingClientRect();
      const fora = Math.abs(r.left - m.l) > 1 || Math.abs(r.top - m.t) > 1 || paiDe(caixaCentro) !== paiDoCentro;
      if (fora && performance.now() - ultimoRefazer > 80) {
        ultimoRefazer = performance.now();
        refazerCentro();
      }
    }
    requestAnimationFrame(passoDaVigiaCentro);
  }

  /* O vídeo começou, mudou de formato ou foi trocado de lugar: confere o centro agora e de novo um instante depois */
  let timerRefazerCentro = 0;
  function aoMudarVideoDoCentro () {
    if (!centralizado) return;
    vigiarCentro();
    agendarCentro();
    clearTimeout(timerRefazerCentro);
    timerRefazerCentro = setTimeout(() => {
      timerRefazerCentro = 0;
      refazerCentro();
    }, 350);
  }

  /*
   * Os elementos em volta do player que o prenderiam no lugar ou o deixariam
   * por baixo de outras partes da página. Só o que atrapalha de fato é mudado.
   */
  function liberarAncestrais () {
    for (let n = paiDe(caixaCentro); n && n !== document.documentElement; n = paiDe(n)) {
      const cs = getComputedStyle(n);
      if (cs.transform && cs.transform !== 'none') mudarNoCentro(n, 'transform', 'none');
      for (const p of ['translate', 'scale', 'rotate', 'perspective', 'filter', 'clip-path']) {
        const v = cs.getPropertyValue(p);
        if (v && v !== 'none') mudarNoCentro(n, p, 'none');
      }
      for (const p of ['backdrop-filter', '-webkit-backdrop-filter', 'mask-image', '-webkit-mask-image']) {
        const v = cs.getPropertyValue(p);
        if (v && v !== 'none') mudarNoCentro(n, p, 'none');
      }
      const contain = cs.getPropertyValue('contain');
      if (contain && contain !== 'none') mudarNoCentro(n, 'contain', 'none');
      const container = cs.getPropertyValue('container-type');
      if (container && container !== 'normal') mudarNoCentro(n, 'container-type', 'normal');
      const visivel = cs.getPropertyValue('content-visibility');
      if (visivel && visivel !== 'visible') mudarNoCentro(n, 'content-visibility', 'visible');
      const willChange = cs.getPropertyValue('will-change');
      if (willChange && willChange !== 'auto') mudarNoCentro(n, 'will-change', 'auto');
      /* view-transition-name também cria uma camada própria (o YouTube Music usa no player) */
      const transicao = cs.getPropertyValue('view-transition-name');
      if (transicao && transicao !== 'none') mudarNoCentro(n, 'view-transition-name', 'none');
      /* Camadas: um elemento fixo ou grudado sobe junto; nos outros, a camada própria é desfeita */
      if (cs.position === 'fixed' || cs.position === 'sticky') {
        mudarNoCentro(n, 'z-index', '2147483645');
      } else {
        if (cs.zIndex !== 'auto') mudarNoCentro(n, 'z-index', 'auto');
        if (parseFloat(cs.opacity) < 1) mudarNoCentro(n, 'opacity', '1');
        if (cs.isolation === 'isolate') mudarNoCentro(n, 'isolation', 'auto');
        if (cs.mixBlendMode && cs.mixBlendMode !== 'normal') mudarNoCentro(n, 'mix-blend-mode', 'normal');
      }
    }
  }

  /*
   * Segura o lugar do player na página: sem isso, ao ficar fixo no centro, o
   * espaço dele some e o resto da página sobe (como tirar um livro da
   * estante: os outros escorregam). O elemento em volta dele ganha uma altura
   * mínima igual à que tinha, até o centro ser desfeito.
   */
  function segurarLugar (caixa) {
    const pai = paiDe(caixa);
    if (!pai || pai === document.documentElement) return;
    const cs = getComputedStyle(pai);
    let h = pai.getBoundingClientRect().height;
    if (cs.boxSizing !== 'border-box') {
      h -= (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0) +
        (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.borderBottomWidth) || 0);
    }
    if (h > 0) mudarNoCentro(pai, 'min-height', Math.round(h) + 'px');
  }

  /* Avisa o player do site que o tamanho mudou (os players refazem o vídeo e os controles) */
  function avisarTamanho () {
    try {
      window.dispatchEvent(new Event('resize'));
    } catch (err) {
      log('não consegui avisar o site do novo tamanho', err);
    }
  }

  /* Janela redimensionada, ou o site mexeu no estilo do player: refaz as medidas (uma vez por quadro) */
  function agendarCentro () {
    if (centroAgendado || !centralizado) return;
    centroAgendado = true;
    requestAnimationFrame(() => {
      centroAgendado = false;
      if (!centralizado || centroEmTelaCheia || !caixaCentro || !caixaCentro.isConnected) return;
      /* Mudou o tamanho: o player do site é avisado de novo, para refazer o vídeo */
      if (aplicarNoPlayer(true)) avisarTamanho();
      agendar();
    });
  }

  /* Tela cheia: o centro sai enquanto ela durar e volta ao sair */
  function aoMudarTelaCheiaCentro () {
    if (!centralizado) return;
    const cheia = Boolean(fullscreenElement());
    if (cheia && !centroEmTelaCheia) {
      centroEmTelaCheia = true;
      devolverEstilosDoCentro();
    } else if (!cheia && centroEmTelaCheia) {
      centroEmTelaCheia = false;
      if (!caixaCentro || !caixaCentro.isConnected) return;
      segurarLugar(caixaCentro);
      liberarAncestrais();
      aplicarNoPlayer();
      if (observadorCentro) observadorCentro.observe(caixaCentro, { attributes: true, attributeFilter: ['style'] });
      avisarTamanho();
      agendar();
    }
  }

  function ouvirCentro (ligar) {
    const metodo = ligar ? 'addEventListener' : 'removeEventListener';
    window[metodo]('resize', agendarCentro, { passive: true });
    /* Passar de um Short para outro (tecla, roda, toque, clique) liga a vigia curta do centro */
    for (const e of ['keydown', 'wheel', 'touchstart', 'pointerdown', 'scroll']) window[metodo](e, vigiarCentro, { capture: true, passive: true });
    document[metodo]('fullscreenchange', aoMudarTelaCheiaCentro);
    document[metodo]('webkitfullscreenchange', aoMudarTelaCheiaCentro);
    clearInterval(timerPaiDoCentro);
    timerPaiDoCentro = ligar ? setInterval(conferirPaiDoCentro, 500) : 0;
    /* O mesmo elemento de vídeo toca um Short atrás do outro: cada começo ou mudança de formato confere o centro */
    if (videoDoCentro) {
      for (const e of ['playing', 'loadedmetadata', 'resize', 'emptied']) videoDoCentro.removeEventListener(e, aoMudarVideoDoCentro);
      videoDoCentro = null;
    }
    clearTimeout(timerRefazerCentro);
    timerRefazerCentro = 0;
    if (ligar && alvo instanceof HTMLVideoElement) {
      videoDoCentro = alvo;
      for (const e of ['playing', 'loadedmetadata', 'resize', 'emptied']) alvo.addEventListener(e, aoMudarVideoDoCentro);
    }
    if (observadorCentro) observadorCentro.disconnect();
    observadorCentro = null;
    if (ligar && typeof MutationObserver === 'function') {
      /* Alguns sites reescrevem o estilo do player: o centro é refeito */
      observadorCentro = new MutationObserver(agendarCentro);
      observadorCentro.observe(caixaCentro, { attributes: true, attributeFilter: ['style'] });
    }
  }

  function devolverEstilosDoCentro (avisar) {
    if (observadorCentro) observadorCentro.disconnect();
    const lista = Array.from(mudancasCentro).reverse();
    mudancasCentro = new Map();
    ajusteCentro = [0, 0];
    for (const [el, props] of lista) {
      for (const [prop, [valor, prioridade]] of props) {
        try {
          el.style.removeProperty(prop);
          if (valor) el.style.setProperty(prop, valor, prioridade);
        } catch (err) {
          log('não consegui devolver ' + prop, err);
        }
      }
    }
    if (lista.length && avisar !== false) avisarTamanho();
  }

  /* Centraliza o vídeo iluminado. Devolve false se não houver vídeo */
  function centralizar () {
    if (!apagado || !alvoValido(alvo)) return false;
    /* O encaixe no topo (se ligado) é desfeito: o player vai para o meio */
    devolverPlayer();
    devolverRolagem();
    encaixado = false;
    usandoSubida = false;
    /* Um player embutido (iframe) já é o player inteiro, com os controles dentro */
    const candidatos = alvo.tagName === 'IFRAME' ? [alvo] : candidatosParaCentralizar(alvo);
    /* Confere o tamanho guardado (pode ter mudado em outra aba ou em outro site) */
    lerTamanhoGM(false);
    caixaCentro = candidatos[0];
    ajusteCentro = [0, 0];
    proporcaoCentro = proporcaoDoVideo(caixaCentro);
    rolagemAntesCentro = [window.scrollX, window.scrollY];
    centralizado = true;
    centroNoMiniplayer = false;
    centroEmTelaCheia = Boolean(fullscreenElement());
    if (!centroEmTelaCheia) {
      /*
       * Do contêiner mais externo para o mais interno: fica o primeiro em que
       * tudo por dentro acompanha o novo tamanho. As tentativas acontecem
       * antes de a tela ser desenhada: nada pisca.
       */
      for (const c of candidatos) {
        caixaCentro = c;
        segurarLugar(c);
        liberarAncestrais();
        aplicarNoPlayer(true);
        if (c === alvo || acompanhaOCentro(c)) break;
        log('o player não acompanhou o centro; tentando um contêiner mais interno', c);
        devolverEstilosDoCentro(false);
      }
    }
    rolagemDepoisCentro = [window.scrollX, window.scrollY];
    paiDoCentro = paiDe(caixaCentro);
    ouvirCentro(true);
    if (!centroEmTelaCheia) avisarTamanho();
    foraDaTela = false;
    noMiniplayer = false;
    areaAoApagar = 0;
    sincronizarQuadro();
    agendar();
    clearTimeout(timerConferirCentro);
    timerConferirCentro = setTimeout(conferirCentro, 400);
    log('vídeo centralizado', caixaCentro);
    return true;
  }

  /*
   * Confere, um instante depois, se o vídeo acompanhou o player. Se o vídeo
   * tiver tamanho fixo (em px) e ficar pequeno dentro do player centralizado,
   * o centro passa para o próprio vídeo (sem os controles do site).
   */
  let timerConferirCentro = 0;
  function conferirCentro () {
    timerConferirCentro = 0;
    if (!centralizado || centroEmTelaCheia || !caixaCentro || caixaCentro === alvo || !alvoValido(alvo)) return;
    const r = alvo.getBoundingClientRect();
    const m = medidasDoCentro();
    if (r.width * r.height >= m.w * m.h * 0.8) return;
    log('o vídeo não acompanhou o player: centralizando só o vídeo');
    devolverEstilosDoCentro();
    caixaCentro = alvo;
    paiDoCentro = paiDe(alvo);
    segurarLugar(alvo);
    liberarAncestrais();
    aplicarNoPlayer(true);
    ouvirCentro(true);
    avisarTamanho();
    agendar();
  }

  /* Desfaz o centro; o vídeo volta para o lugar dele na página */
  function descentralizar () {
    if (!centralizado) return;
    clearTimeout(timerConferirCentro);
    timerConferirCentro = 0;
    centralizado = false;
    centroEmTelaCheia = false;
    ouvirCentro(false);
    devolverEstilosDoCentro();
    caixaCentro = null;
    areaAoApagar = 0;
    /* A página volta para onde estava, se você não rolou nesse meio-tempo */
    if (rolagemAntesCentro && rolagemDepoisCentro &&
        Math.abs(window.scrollX - rolagemDepoisCentro[0]) <= 2 && Math.abs(window.scrollY - rolagemDepoisCentro[1]) <= 2 &&
        (window.scrollX !== rolagemAntesCentro[0] || window.scrollY !== rolagemAntesCentro[1])) {
      try {
        window.scrollTo({ left: rolagemAntesCentro[0], top: rolagemAntesCentro[1], behavior: 'instant' });
      } catch (err) {
        window.scrollTo(rolagemAntesCentro[0], rolagemAntesCentro[1]);
      }
    }
    rolagemAntesCentro = null;
    rolagemDepoisCentro = null;
    log('vídeo de volta ao lugar');
  }

  /* ------------------------------------------------------------ camada escura */

  /*
   * A escuridão são quatro painéis de cor sólida, como as cortinas de um
   * teatro: um em cima, um embaixo, um à esquerda e um à direita do vídeo; o
   * vão entre eles é o vídeo. Ao rolar a página, as cortinas só deslizam
   * (transform), sem o navegador pintá-las de novo: cada painel fica numa
   * camada própria da placa de vídeo (will-change), e uma camada de cor sólida
   * não ocupa memória de imagem. Um quinto elemento, do tamanho do vídeo, cobre
   * só os cantos arredondados (uma sombra fina em volta dele). Nada recebe
   * cliques (pointer-events: none). Sem animação: aparece e some de uma vez.
   * Até a v0.2, a escuridão era uma sombra enorme em volta de um elemento só,
   * repintada a cada quadro da rolagem (medido no Chromium: ~60 vezes mais
   * trabalho de pintura).
   */
  const ESTILO_CAMADA = 'all:initial;position:fixed;top:0;left:0;width:0;height:0;display:block;' +
    'overflow:visible;margin:0;padding:0;border:0;pointer-events:none;z-index:2147483646;';
  const ESTILO_PAINEL = 'all:initial;position:absolute;top:0;left:0;display:block;box-sizing:border-box;' +
    'margin:0;padding:0;border:0;pointer-events:none;transform-origin:0 0;will-change:transform;';
  let paineis = null;          /* [cima, baixo, esquerda, direita, cantos] */

  function criarCamada () {
    camada = document.createElement('div');
    camada.id = 'modo-teatro-camada';
    camada.setAttribute('aria-hidden', 'true');
    camada.style.cssText = ESTILO_CAMADA;
    paineis = [];
    for (let i = 0; i < 5; i++) {
      const painel = document.createElement('div');
      painel.style.cssText = ESTILO_PAINEL + (i === 4 ? 'background:transparent;' : '');
      paineis.push(painel);
      camada.appendChild(painel);
    }
  }

  /* Maior raio dos cantos, em px (com porcentagem, metade do lado menor) */
  function tamanhoDoRaio (raio, w, h) {
    if (/%/.test(raio)) return Math.ceil(Math.min(w, h) / 2);
    let maior = 0;
    for (const n of raio.match(/[\d.]+/g) || []) maior = Math.max(maior, parseFloat(n) || 0);
    return Math.ceil(maior);
  }

  /*
   * Põe as cortinas em volta do vão (l, t, w, h). Só mexe no que mudou: na
   * rolagem, só os transform; o tamanho e a cor só quando mudam.
   */
  let desenhoAnterior = [];
  function desenharCamada (l, t, w, h, raio, vw, vh) {
    const cor = corDaEscuridao();
    const [cima, baixo, esquerda, direita, cantos] = paineis;
    const antes = desenhoAnterior;
    if (antes[0] !== vw || antes[1] !== vh || antes[2] !== cor) {
      for (let i = 0; i < 4; i++) {
        paineis[i].style.width = vw + 'px';
        paineis[i].style.height = vh + 'px';
        paineis[i].style.background = cor;
      }
    }
    cima.style.transform = 'translate(0px,' + (t - vh) + 'px)';
    baixo.style.transform = 'translate(0px,' + (t + h) + 'px)';
    /* As laterais passam 1 px em cima e embaixo, para não sobrar fresta entre as cortinas */
    const escala = (h + 2) / vh;
    esquerda.style.transform = 'translate(' + (l - vw) + 'px,' + (t - 1) + 'px) scale(1,' + escala + ')';
    direita.style.transform = 'translate(' + (l + w) + 'px,' + (t - 1) + 'px) scale(1,' + escala + ')';
    const comCantos = raio !== '0px' && w > 0 && h > 0;
    if (!comCantos) {
      if (antes[6] !== '') cantos.style.display = 'none';
      raio = '';
    } else {
      if (antes[6] !== raio || antes[7] !== w || antes[8] !== h || antes[2] !== cor) {
        cantos.style.display = 'block';
        cantos.style.width = w + 'px';
        cantos.style.height = h + 'px';
        cantos.style.borderRadius = raio;
        cantos.style.boxShadow = '0 0 0 ' + (tamanhoDoRaio(raio, w, h) + 1) + 'px ' + cor;
      }
      cantos.style.transform = 'translate(' + l + 'px,' + t + 'px)';
    }
    desenhoAnterior = [vw, vh, cor, l, t, 0, raio, w, h];
    if (usaAmbiente) posicionarAmbiente(l, t, w, h, raio, vw, vh);
  }

  let camada = null;
  let apagado = false;
  let alvo = null;
  let raioAlvo = '0px';
  let ultimoEstilo = '';
  let agendado = false;
  let observadorTamanho = null;
  let foraDaTela = false;      /* o vídeo iluminado saiu da tela ou encolheu: luzes acesas até ele voltar */
  let noMiniplayer = false;    /* a pausa acima é por o vídeo ter encolhido (miniplayer) */
  let areaAoApagar = 0;        /* tamanho do vídeo iluminado quando as luzes apagaram (0 = medir na próxima vez) */
  let corCache = '';           /* cor da escuridão já calculada */
  let observadorFiltro = null; /* vigia do Modo Escuro, só com as luzes apagadas */

  /*
   * Com a página invertida pelo Modo Escuro, o branco vira preto. A conta fica
   * guardada e só é refeita quando algo pode ter mudado: ao apagar, ao mudar o
   * tema do sistema ou quando o Modo Escuro liga ou desliga (veja o vigia).
   */
  function corDaEscuridao () {
    if (!corCache) {
      corCache = paginaInvertida()
        ? 'rgba(255,255,255,' + ESCURIDAO + ')'
        : 'rgba(0,0,0,' + ESCURIDAO + ')';
    }
    return corCache;
  }

  function aoMudarTema () {
    corCache = '';
    agendar();
  }

  /*
   * Vigia, só com as luzes apagadas, o que pode inverter a página: o estilo e
   * as classes do <html> e os estilos do <head> (o Modo Escuro liga e desliga
   * trocando o atributo media de um <style>).
   */
  /*
   * Só conta o que pode mudar as cores: estilos (<style> e <link>) entrando ou
   * saindo do <head>, o media e o disabled deles, e o estilo e as classes do
   * <html>. Scripts e outros elementos que o site põe no <head> o tempo todo, e
   * a classe do próprio script que esconde o cursor, são ignorados.
   */
  const ehEstilo = (n) => n.nodeName === 'STYLE' || n.nodeName === 'LINK';

  function mudouOVisual (registros) {
    for (const r of registros) {
      if (r.type === 'childList') {
        for (const n of r.addedNodes) if (ehEstilo(n)) return true;
        for (const n of r.removedNodes) if (ehEstilo(n)) return true;
        continue;
      }
      if (r.target === document.documentElement && r.attributeName === 'class') {
        const semAClasse = (lista) => lista.filter((c) => c && c !== CLASSE_SEM_CURSOR).join(' ');
        if (semAClasse((r.oldValue || '').split(/\s+/)) === semAClasse(Array.from(document.documentElement.classList))) continue;
      }
      return true;
    }
    return false;
  }

  function vigiarFiltro (ligar) {
    if (!ligar) {
      if (observadorFiltro) observadorFiltro.disconnect();
      observadorFiltro = null;
      return;
    }
    if (observadorFiltro || typeof MutationObserver !== 'function') return;
    observadorFiltro = new MutationObserver((registros) => {
      if (mudouOVisual(registros)) aoMudarTema();
    });
    observadorFiltro.observe(document.documentElement, { attributes: true, attributeOldValue: true, attributeFilter: ['style', 'class'] });
    if (document.head) {
      observadorFiltro.observe(document.head, { childList: true, subtree: true, attributes: true, attributeFilter: ['media', 'disabled'] });
    }
  }

  function agendar () {
    if (agendado || !apagado) return;
    agendado = true;
    requestAnimationFrame(atualizar);
  }

  /* Rolagem: só a da página ou a de uma área que contém o vídeo muda a posição dele */
  function aoRolar (event) {
    const t = event.target;
    if (!alvo || !t || t.nodeType !== 1 || t === document.documentElement || t === document.body || contem(t, alvo)) agendar();
  }

  function alvoValido (el) {
    if (!el || !el.isConnected) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  /* ------------------------------------------------------------ modo ambiente (⇧;) */

  /*
   * O modo ambiente é como a luz de uma TV numa sala escura: as cores da
   * imagem vazam para as paredes em volta. Na prática, dez vezes por segundo
   * o script copia o quadro do vídeo para uma tela de desenho (canvas)
   * minúscula, de 16 × 9 pontos, e estica essa tela até as bordas da janela:
   * esticada, ela vira manchas de cor suaves, sem nenhum filtro de desfoque.
   * Cada amostra nova entra só em parte (SUAVIDADE_AMBIENTE), para as cores
   * mudarem devagar, e o fundo fica por cima das cortinas pretas, mais
   * apagado (BRILHO_AMBIENTE), com um buraco do tamanho do vídeo.
   * O script nunca lê os pontos da imagem (só os desenha): por isso funciona
   * também com vídeos de outros domínios. Só roda com as luzes apagadas, o
   * vídeo centralizado e um vídeo comum (não um player embutido); com o vídeo
   * pausado, para depois de assentar as cores.
   */
  const LARGURA_TELA_AMBIENTE = 192;  /* tamanhos acima de ~128 × 128 deixam o canvas na placa de vídeo do Chromium (abaixo disso, cada cópia passaria pelo processador) */
  const ALTURA_TELA_AMBIENTE = 108;
  let telaAmbiente = null;     /* o canvas que aparece, esticado na janela */
  let amostraAmbiente = null;  /* canvas de rascunho, fora da página */
  let ctxTela = null;
  let ctxAmostra = null;
  let timerAmbiente = 0;
  let videoDoAmbiente = null;
  let assentarAmbienteAte = 0;  /* com o vídeo parado, ainda desenha até este momento, para as cores assentarem */
  let anguloAmbiente = -1;
  let recorteAmbiente = '';
  let filtroAmbiente = null;

  const ESTILO_TELA_AMBIENTE = 'all:initial;position:absolute;top:0;left:0;display:block;margin:0;padding:0;border:0;' +
    'pointer-events:none;image-rendering:auto;opacity:' + BRILHO_AMBIENTE + ';';

  /* O modo ambiente deve aparecer agora? */
  function querAmbiente () {
    return usaAmbiente && ambienteLigado && apagado && centralizado && !centroEmTelaCheia &&
      !pausadoPeloVideo && !pausadoPelaTelaCheia && !foraDaTela &&
      alvo instanceof HTMLVideoElement && Boolean(camada) && !fullscreenElement();
  }

  /* Depois de cada atualização da camada: o fundo volta a desenhar (a camada pode ter voltado sem mudar de lugar) ou sai */
  function manterAmbiente () {
    const quer = querAmbiente() && camada.isConnected;
    if (!quer) {
      if (telaAmbiente && telaAmbiente.parentNode) desligarAmbiente();
    } else if (!telaAmbiente || telaAmbiente.parentNode !== camada) {
      const d = desenhoAnterior;
      if (d.length) posicionarAmbiente(d[3], d[4], d[7], d[8], d[6], d[0], d[1]);
    } else if (!timerAmbiente) {
      acordarAmbiente();
    }
  }

  function criarAmbiente () {
    telaAmbiente = document.createElement('canvas');
    telaAmbiente.setAttribute('aria-hidden', 'true');
    telaAmbiente.style.cssText = ESTILO_TELA_AMBIENTE;
    amostraAmbiente = document.createElement('canvas');
    amostraAmbiente.width = LARGURA_TELA_AMBIENTE;
    amostraAmbiente.height = ALTURA_TELA_AMBIENTE;
    ctxTela = telaAmbiente.getContext('2d', { alpha: false });
    ctxAmostra = amostraAmbiente.getContext('2d', { alpha: false });
    if (!ctxTela || !ctxAmostra) {
      telaAmbiente = amostraAmbiente = ctxTela = ctxAmostra = null;
      return false;
    }
    return true;
  }

  /*
   * Põe o fundo na camada (por cima das cortinas, por baixo do nada: o vão do
   * vídeo fica recortado) e acerta o recorte e o tamanho. Chamado a cada
   * desenho da camada, que já só acontece quando algo mudou.
   */
  function posicionarAmbiente (l, t, w, h, raio, vw, vh) {
    if (!querAmbiente()) {
      desligarAmbiente();
      return;
    }
    if (!telaAmbiente && !criarAmbiente()) return;
    if (telaAmbiente.parentNode !== camada) camada.appendChild(telaAmbiente);
    const st = telaAmbiente.style;
    if (st.width !== vw + 'px') st.width = vw + 'px';
    if (st.height !== vh + 'px') st.height = vh + 'px';
    /* Buraco do vídeo (com os cantos arredondados do vídeo, se houver), pela regra par-ímpar */
    const r = raio && raio !== '0px' ? Math.min(tamanhoDoRaio(raio, w, h), Math.floor(Math.min(w, h) / 2)) : 0;
    const d = 'M0 0H' + vw + 'V' + vh + 'H0Z' + (w > 0 && h > 0
      ? 'M' + (l + r) + ' ' + t + 'H' + (l + w - r) + (r ? 'A' + r + ' ' + r + ' 0 0 1 ' + (l + w) + ' ' + (t + r) : '') +
        'V' + (t + h - r) + (r ? 'A' + r + ' ' + r + ' 0 0 1 ' + (l + w - r) + ' ' + (t + h) : '') +
        'H' + (l + r) + (r ? 'A' + r + ' ' + r + ' 0 0 1 ' + l + ' ' + (t + h - r) : '') +
        'V' + (t + r) + (r ? 'A' + r + ' ' + r + ' 0 0 1 ' + (l + r) + ' ' + t : '') + 'Z'
      : '');
    const recorte = 'path(evenodd, "' + d + '")';
    if (recorte !== recorteAmbiente) {
      recorteAmbiente = recorte;
      st.setProperty('clip-path', recorte);
      st.setProperty('-webkit-clip-path', recorte);
    }
    /* Página invertida pelo Modo Escuro: o fundo recebe o filtro inverso, para as cores ficarem certas */
    const invertida = paginaInvertida();
    if (invertida !== filtroAmbiente) {
      filtroAmbiente = invertida;
      st.filter = invertida ? 'hue-rotate(180deg) invert(1)' : 'none';
    }
    ligarVideoDoAmbiente(alvo);
    if (!timerAmbiente) passoDoAmbiente();
  }

  /* O vídeo começou, foi para outro ponto ou trocou de imagem: o fundo volta a acompanhar */
  function acordarAmbiente () {
    assentarAmbienteAte = performance.now() + 1500;
    if (!timerAmbiente && querAmbiente()) passoDoAmbiente();
  }

  function ligarVideoDoAmbiente (v) {
    if (videoDoAmbiente === v) return;
    if (videoDoAmbiente) {
      for (const e of ['play', 'playing', 'seeked', 'loadeddata', 'emptied']) videoDoAmbiente.removeEventListener(e, acordarAmbiente);
    }
    videoDoAmbiente = v;
    if (v) {
      for (const e of ['play', 'playing', 'seeked', 'loadeddata', 'emptied']) v.addEventListener(e, acordarAmbiente);
      assentarAmbienteAte = performance.now() + 1500;
    }
  }

  /* Uma amostra: vídeo → 64 × 36 → 18 × 11 (no rascunho) → canvas que aparece, misturado com o que já estava */
  function desenharAmbiente () {
    const v = alvo;
    if (v.readyState < 2 || !v.videoWidth || !v.videoHeight) return;
    const deitado = anguloCentro === 90 || anguloCentro === 270;
    if (anguloAmbiente !== anguloCentro) {
      /* Trocar o tamanho do canvas apaga o desenho: as cores voltam devagar */
      anguloAmbiente = anguloCentro;
      telaAmbiente.width = deitado ? ALTURA_TELA_AMBIENTE : LARGURA_TELA_AMBIENTE;
      telaAmbiente.height = deitado ? LARGURA_TELA_AMBIENTE : ALTURA_TELA_AMBIENTE;
    }
    ctxAmostra.imageSmoothingEnabled = true;
    ctxAmostra.imageSmoothingQuality = 'high';
    ctxAmostra.globalAlpha = 1;
    ctxAmostra.drawImage(v, 0, 0, 64, 36);
    /* 18 × 11, com 1 ponto de sobra em volta: ao esticar, a borda não puxa o preto de fora da amostra */
    ctxAmostra.drawImage(amostraAmbiente, 0, 0, 64, 36, 0, 40, 18, 11);
    const W = LARGURA_TELA_AMBIENTE, H = ALTURA_TELA_AMBIENTE;
    ctxTela.imageSmoothingEnabled = true;
    ctxTela.imageSmoothingQuality = 'high';
    ctxTela.globalAlpha = SUAVIDADE_AMBIENTE;
    ctxTela.setTransform(1, 0, 0, 1, telaAmbiente.width / 2, telaAmbiente.height / 2);
    if (anguloCentro) ctxTela.rotate(anguloCentro * Math.PI / 180);
    ctxTela.drawImage(amostraAmbiente, 1, 41, 16, 9, -W / 2, -H / 2, W, H);
    ctxTela.setTransform(1, 0, 0, 1, 0, 0);
  }

  function passoDoAmbiente () {
    timerAmbiente = 0;
    if (!querAmbiente() || !telaAmbiente || !camada.isConnected) {
      desligarAmbiente();
      return;
    }
    try {
      desenharAmbiente();
    } catch (err) {
      log('não consegui desenhar o modo ambiente', err);
      return;
    }
    const v = alvo;
    const andando = !v.paused && !v.ended;
    if (andando || performance.now() < assentarAmbienteAte) timerAmbiente = setTimeout(passoDoAmbiente, INTERVALO_AMBIENTE);
  }

  /* Tira o fundo ambiente (as cortinas pretas ficam) e para de desenhar */
  function desligarAmbiente () {
    clearTimeout(timerAmbiente);
    timerAmbiente = 0;
    ligarVideoDoAmbiente(null);
    if (telaAmbiente && telaAmbiente.parentNode) telaAmbiente.remove();
    /* Na próxima vez, começa do preto e vai acendendo devagar */
    anguloAmbiente = -1;
  }

  /* ------------------------------------------------------------ pausa do vídeo */

  /*
   * Só o vídeo iluminado é escutado (pausa e reprodução). Enquanto ele está
   * pausado, a camada sai da página e nada é medido.
   */
  let pausadoPeloVideo = false;
  let pausadoPelaTelaCheia = false;
  let timerPausa = 0;

  /* O vídeo iluminado está pausado? (num player embutido, pelo último aviso dele) */
  function alvoPausado () {
    if (!alvo) return false;
    if (alvo.tagName === 'IFRAME') return quadrosTocando.get(alvo) === false;
    return Boolean(alvo.paused);
  }

  function aoPausarAlvo () {
    /* Sem acenderAoPausar, a pausa não acende as luzes (vale também para os players embutidos) */
    if (!OPCOES.acenderAoPausar || !apagado || pausadoPeloVideo) return;
    ultimaPausa = performance.now();
    clearTimeout(timerPausa);
    timerPausa = setTimeout(() => {
      timerPausa = 0;
      if (!apagado || !alvoPausado()) return;
      /* Arrastando a barra de progresso, o navegador pausa o vídeo durante o arrasto: espera soltar, senão o vídeo sairia de baixo do cursor */
      if (ponteiroApertado || arrastandoBarra) {
        pausaAdiada = true;
        return;
      }
      entrarEmPausa();
    }, ESPERA_PAUSA);
  }

  /* Modo Teatro em pausa: as luzes acendem e o vídeo (centralizado ou não) volta ao lugar */
  function entrarEmPausa () {
    pausadoPeloVideo = true;
    foraDaTela = false;
    noMiniplayer = false;
    if (camada) camada.remove();
    /* Com o vídeo centralizado, ele também volta ao lugar durante a pausa (e vai ao centro de novo ao continuar) */
    descentralizar();
    devolverPlayer();
    devolverRolagem();
    ligarCursor(false);
    log('vídeo pausado: luzes acesas por enquanto');
  }

  /*
   * Arrasto da barra de progresso: o navegador pausa o vídeo até soltar, e a
   * pausa de verdade espera. Dois sinais: o botão do mouse (ou dedo) apertado
   * (barras feitas pelo site; só com as luzes apagadas) e, nos controles
   * nativos do navegador, que não deixam os cliques chegarem à página, um
   * seeking colado na pausa (uma pausa sua, num clique, não tem seeking).
   * Termina no play, ou em 20 s, se o vídeo não voltar a tocar.
   */
  let ponteiroApertado = false;
  let pausaAdiada = false;
  let arrastandoBarra = false;
  let timerArrasto = 0;
  let ultimaPausa = 0;
  function aoBuscarAlvo () {
    if (!apagado || pausadoPeloVideo || arrastandoBarra || !alvo || !alvo.paused) return;
    if (performance.now() - ultimaPausa > 100) return;
    arrastandoBarra = true;
    clearTimeout(timerArrasto);
    timerArrasto = setTimeout(fimDoArrasto, 20000);
  }
  function fimDoArrasto () {
    clearTimeout(timerArrasto);
    timerArrasto = 0;
    arrastandoBarra = false;
    if (!pausaAdiada) return;
    pausaAdiada = false;
    if (apagado && !pausadoPeloVideo && alvoPausado()) entrarEmPausa();
  }
  function aoApertarPonteiro () {
    ponteiroApertado = true;
  }
  function aoSoltarPonteiro (event) {
    /* O blur de qualquer elemento chega aqui na captura: só vale o da janela */
    if (event && event.type === 'blur' && event.target !== window) return;
    ponteiroApertado = false;
    if (!pausaAdiada) return;
    pausaAdiada = false;
    /* Soltou e o vídeo continuou parado (não voltou a tocar sozinho): pausa de verdade */
    clearTimeout(timerPausa);
    timerPausa = setTimeout(() => {
      timerPausa = 0;
      if (apagado && !pausadoPeloVideo && alvoPausado()) entrarEmPausa();
    }, ESPERA_PAUSA);
  }

  function aoContinuarAlvo () {
    clearTimeout(timerPausa);
    timerPausa = 0;
    /* Voltou a tocar: o arrasto da barra acabou */
    clearTimeout(timerArrasto);
    timerArrasto = 0;
    arrastandoBarra = false;
    pausaAdiada = false;
    if (!apagado || !pausadoPeloVideo) return;
    pausadoPeloVideo = false;
    /* Em tela cheia, as luzes continuam em pausa até sair dela */
    if (pausadoPelaTelaCheia) {
      sincronizarQuadro();
      return;
    }
    encaixarNoTopo(true);
    ultimoEstilo = '';
    document.documentElement.appendChild(camada);
    ligarCursor(true);
    if (modoCentralizado() && !centralizado) centralizar();
    atualizar();
    log('vídeo continuou: luzes apagadas de novo');
  }

  /*
   * Tela cheia: com as luzes apagadas, a escuridão sai e o cursor volta ao
   * normal enquanto houver algo em tela cheia; ao sair, tudo volta.
   */
  function aoMudarTelaCheia () {
    if (!apagado || !OPCOES.pausarEmTelaCheia) return;
    const cheia = Boolean(fullscreenElement());
    if (cheia && !pausadoPelaTelaCheia) {
      pausadoPelaTelaCheia = true;
      foraDaTela = false;
      noMiniplayer = false;
      if (camada) camada.remove();
      devolverPlayer();
      devolverRolagem();
      ligarCursor(false);
      log('tela cheia: luzes em pausa');
    } else if (!cheia && pausadoPelaTelaCheia) {
      pausadoPelaTelaCheia = false;
      if (pausadoPeloVideo) {
        sincronizarQuadro();
        return;
      }
      encaixarNoTopo(true);
      ultimoEstilo = '';
      document.documentElement.appendChild(camada);
      ligarCursor(true);
      /* O vídeo voltou ao lugar durante uma pausa dentro da tela cheia: vai ao centro de novo */
      if (modoCentralizado() && !centralizado) centralizar();
      atualizar();
      log('saiu da tela cheia: luzes apagadas de novo');
    }
  }

  function escutarPausa (el, ligar) {
    if (!(el instanceof HTMLMediaElement)) return;
    const metodo = ligar ? 'addEventListener' : 'removeEventListener';
    if (OPCOES.acenderAoPausar) {
      el[metodo]('pause', aoPausarAlvo);
      el[metodo]('play', aoContinuarAlvo);
      el[metodo]('seeking', aoBuscarAlvo);
    }
    if (OPCOES.acenderAoTerminar) el[metodo]('ended', aoTerminarAlvo);
  }

  /* O vídeo iluminado (ou o player embutido) terminou e continua parado? */
  function alvoTerminou () {
    if (!alvo) return false;
    if (alvo.tagName === 'IFRAME') return quadrosTocando.get(alvo) === false;
    return Boolean(alvo.ended);
  }

  /*
   * Com acenderAoTerminar: o vídeo iluminado terminou. O Modo Teatro entra em
   * pausa: as luzes acendem e o vídeo volta ao lugar. Só depois de ESPERA_FIM,
   * e se ele continuar parado no fim: o YouTube termina o anúncio e põe o
   * vídeo no mesmo player, e isso não é o fim do vídeo. A escolha lembrada
   * não muda: com retomarAoTocar, o próximo vídeo grande que tocar (ou o
   * mesmo, ao repetir) apaga as luzes de novo; sem ela, só um ; apaga.
   */
  let timerFim = 0;
  function aoTerminarAlvo () {
    if (!apagado) return;
    clearTimeout(timerFim);
    timerFim = setTimeout(() => {
      timerFim = 0;
      if (!apagado || !alvoTerminou()) return;
      suspensoNestaAba = !OPCOES.retomarAoTocar;
      acender();
      log(OPCOES.retomarAoTocar
        ? 'o vídeo terminou: luzes acesas até o próximo vídeo tocar'
        : 'o vídeo terminou: luzes acesas até o próximo ;');
    }, ESPERA_FIM);
  }

  function definirAlvo (el) {
    /* Outro vídeo: o centralizado volta para o lugar dele, e o novo vai para o centro */
    const centrarDeNovo = centralizado && el !== alvo;
    /* Outro vídeo começa sem giro */
    if (el !== alvo) anguloCentro = 0;
    if (centrarDeNovo) descentralizar();
    if (observadorTamanho && alvo) observadorTamanho.unobserve(alvo);
    if (alvo && alvo !== el) escutarPausa(alvo, false);
    if (alvo !== el) {
      clearTimeout(timerFim);
      timerFim = 0;
      escutarPausa(el, true);
    }
    /* O cursor escondido estava no player antigo: volta, e some de novo no novo quando ficar parado */
    if (alvo !== el && (semCursorEm || semControlesEm)) esconderCursor(false);
    alvo = el;
    /* Um vídeo novo começou durante a pausa: as luzes voltam, com um encaixe só */
    const voltaDaPausa = pausadoPeloVideo;
    clearTimeout(timerPausa);
    timerPausa = 0;
    pausadoPeloVideo = false;
    areaAoApagar = 0;
    raioAlvo = OPCOES.cantosRetos ? '0px' : raioDoAlvo(el); /* cantosRetos: o recorte da escuridão também fica reto */
    if (apagado && !pausadoPelaTelaCheia) cantosRetos(true); /* o vídeo iluminado mudou: tira os cantos do novo (e devolve os do antigo) */
    if (observadorTamanho) observadorTamanho.observe(el);
    if (!pausadoPelaTelaCheia) {
      encaixarNoTopo(true);
      if (voltaDaPausa && camada) {
        ultimoEstilo = '';
        document.documentElement.appendChild(camada);
        ligarCursor(true);
      }
    }
    sincronizarQuadro();
    if ((centrarDeNovo || (voltaDaPausa && modoCentralizado() && !centralizado)) && !pausadoPelaTelaCheia) centralizar();
    log('vídeo iluminado', el);
  }

  function atualizar () {
    agendado = false;
    if (!apagado || !camada || pausadoPeloVideo || pausadoPelaTelaCheia) return;
    /* Em tela cheia a camada fica escondida atrás do player: nada a medir */
    if (fullscreenElement()) return;

    if (!alvoValido(alvo)) {
      const novo = escolherAlvo(false);
      if (novo && (novo.tagName === 'IFRAME' || isPlaying(novo))) {
        definirAlvo(novo);
      } else if (OPCOES.acenderSemVideo) {
        log('o vídeo iluminado saiu da página');
        /* Com a escolha lembrada, o próximo vídeo apaga de novo */
        acender();
        return;
      }
    }

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let l = 0, t = 0, w = 0, h = 0;
    let raio = '0px';
    let fora = false;

    if (alvoValido(alvo)) {
      const r = alvo.getBoundingClientRect();
      l = Math.max(r.left, 0);
      t = Math.max(r.top, 0);
      const dir = Math.min(r.right, vw);
      const baixo = Math.min(r.bottom, vh);
      w = dir - l;
      h = baixo - t;
      if (w <= 0 || h <= 0) {
        /* Vídeo fora da tela (sem acenderForaDaTela, a página fica toda escura) */
        l = t = w = h = 0;
      } else if (l === r.left && t === r.top && dir === r.right && baixo === r.bottom) {
        raio = raioAlvo; /* cantos arredondados só com o vídeo inteiro na tela */
      }
      /* Menos de PARTE_VISIVEL_MINIMA do vídeo à vista: luzes acesas até ele voltar */
      fora = OPCOES.acenderForaDaTela && w * h < r.width * r.height * PARTE_VISIVEL_MINIMA;
      /* Vídeo encolhido (miniplayer): bem menor que ao apagar e pequeno na janela */
      const area = r.width * r.height;
      if (!areaAoApagar) areaAoApagar = area;
      if (OPCOES.pausarNoMiniplayer && area < areaAoApagar * ENCOLHIMENTO && area < vw * vh * AREA_MINIMA_AUTO) {
        if (!foraDaTela) noMiniplayer = true;
        fora = true;
      }
      /* Centralizado, o vídeo está sempre à vista no meio da janela */
      if (centralizado) fora = false;
    }

    if (fora !== foraDaTela) {
      foraDaTela = fora;
      if (fora && noMiniplayer) {
        /* Miniplayer: tudo volta ao normal (cabeçalhos, player e rolagem, se ninguém a mexeu) */
        devolverPlayer();
        devolverRolagem();
        log('o vídeo encolheu (miniplayer): luzes acesas até ele voltar ao tamanho');
      } else if (fora) {
        mostrarCabecalhos();
        log('o vídeo saiu da tela: luzes acesas até ele voltar');
      } else if (noMiniplayer) {
        /* Voltou do miniplayer: encaixe completo no topo; a camada volta no próximo quadro, já medida */
        noMiniplayer = false;
        /* Estava centralizado antes do miniplayer: volta para o centro */
        const voltarAoCentro = centroNoMiniplayer && modoCentralizado();
        centroNoMiniplayer = false;
        if (voltarAoCentro && centralizar()) {
          log('o vídeo voltou ao tamanho: luzes apagadas e vídeo no centro de novo');
          return;
        }
        sincronizarQuadro();
        encaixarNoTopo(true);
        agendar();
        log('o vídeo voltou ao tamanho: luzes apagadas de novo');
        return;
      } else {
        if (encaixado) esconderCabecalhos(caixaDoPlayer(alvo));
        log('o vídeo voltou para a tela: luzes apagadas de novo');
      }
      sincronizarQuadro();
    }

    /* Vigia do encaixe: o vídeo saiu do topo sem você mexer (o site rolou a página sozinho) */
    if (guardaAte && !fora && alvoValido(alvo)) {
      if (performance.now() > guardaAte) {
        guardaAte = 0;
      } else if (reencaixes < 4 && Math.abs(caixaDoPlayer(alvo).getBoundingClientRect().top) > 1) {
        reencaixes++;
        reencaixando = true;
        encaixarNoTopo(true);
        reencaixando = false;
        log('o site mexeu na rolagem logo depois do encaixe: encaixe refeito');
        agendar();
        return;
      }
    }

    /* Parte do vídeo na tela, para o cursor sumir só em cima dele (num player embutido, quem cuida é o player) */
    buraco = !fora && w > 0 && h > 0 && alvo.tagName !== 'IFRAME' ? { l: l, t: t, r: l + w, b: t + h } : null;
    cursorConformePosicao();

    if (fora) {
      if (camada.isConnected) camada.remove();
      if (usaAmbiente) desligarAmbiente();
      return;
    }

    const L = Math.round(l), T = Math.round(t), W = Math.round(w), H = Math.round(h);
    const estilo = L + ',' + T + ',' + W + ',' + H + ',' + raio + ',' + vw + ',' + vh + ',' + corDaEscuridao() +
      (usaAmbiente ? ',' + querAmbiente() : '');
    if (estilo !== ultimoEstilo) {
      if (!ultimoEstilo) desenhoAnterior = [];
      desenharCamada(L, T, W, H, raio, vw, vh);
      ultimoEstilo = estilo;
    }
    if (!camada.isConnected) document.documentElement.appendChild(camada);
    if (usaAmbiente) manterAmbiente();
  }

  /*
   * O vídeo (ou player embutido) que começou a tocar pode tirar o destaque do
   * iluminado? Só se estiver na tela e for grande: pelo menos 1/4 da janela ou
   * metade do tamanho do vídeo iluminado. É como um reserva que só entra no
   * lugar de um titular do mesmo porte: a prévia de uma miniatura (que toca ao
   * passar o mouse) não tira o vídeo principal de campo.
   */
  function podeTrocarPara (novo) {
    /* Centralizado: o destaque só passa para outro vídeo quando o do centro parou (próximo Short, por exemplo) */
    if (centralizado && alvoValido(alvo) && !alvoPausado() && !(alvo.ended)) return false;
    const vis = visibleArea(novo);
    if (!grandeOBastante(novo) || vis <= 0) return false;
    /*
     * Com o iluminado fora da tela ou no miniplayer, o tamanho dele não serve de
     * régua (ele encolheu): só um vídeo que ocupe 1/4 da janela leva o destaque.
     * Assim, a prévia de uma miniatura na página inicial do YouTube, com o
     * vídeo no miniplayer, não apaga as luzes em volta dela.
     */
    if (foraDaTela) return ocupaParteGrande(novo);
    if (!alvoValido(alvo) || ocupaParteGrande(novo)) return true;
    return vis >= fullArea(alvo) * TAMANHO_PARA_TROCAR;
  }

  /* Com as luzes apagadas, outro vídeo começou a tocar na tela */
  function aoTocar (event) {
    const v = event.target;
    if (!apagado || !OPCOES.trocarParaVideoNovo || !(v instanceof HTMLVideoElement) || v === alvo) return;
    if (!podeTrocarPara(v)) return;
    definirAlvo(v);
    agendar();
  }

  /* Tema do sistema, consultado só quando preciso (nos players embutidos, nunca) */
  let consultaTema = null;
  function temaDoSistema () {
    if (consultaTema === null) consultaTema = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : false;
    return consultaTema || null;
  }

  /* ------------------------------------------------------------ cursor */

  /*
   * Desde a v0.29: duas regras de CSS, criadas uma vez. Com o mouse parado
   * TEMPO_CURSOR fora do vídeo, a página recebe a classe CLASSE_SEM_CURSOR e o
   * cursor some (em cima do vídeo, quem esconde o cursor é o Controle de
   * Vídeo). Com o mouse parado em cima do vídeo, o player recebe a classe
   * CLASSE_SEM_CONTROLES e os controles dele somem. A parte do vídeo que está
   * na tela é medida junto com a camada escura, sem custo extra a cada
   * movimento. Mexer o mouse tira as classes; um único temporizador as
   * recoloca. Dentro de um player embutido, o quadro inteiro conta como o
   * vídeo (só os controles; o cursor, nesse caso, é do Controle de Vídeo).
   */
  const CLASSE_SEM_CURSOR = 'modo-teatro-sem-cursor';
  const CLASSE_SEM_CONTROLES = 'modo-teatro-sem-controles';
  let estiloCursor = null;
  let timerCursor = 0;
  let ultimoMovimento = 0;
  let posicaoMouse = null;  /* [x, y] do último movimento; null = o mouse ainda não se mexeu */
  let buraco = null;        /* parte do vídeo iluminado que está na tela */
  let cursorLigado = false;

  /*
   * A classe vai só no player (a caixa do vídeo, com os controles do site), e
   * não na página inteira: assim, esconder e mostrar o cursor faz o navegador
   * rever o estilo só do player, e não de todos os elementos da página (no
   * YouTube, milhares). Dentro de um player embutido, vai no <html> do quadro.
   */
  let semCursorEm = null;     /* a página (<html>), enquanto o cursor está escondido fora do vídeo */
  let semControlesEm = null;  /* o player, enquanto os controles estão escondidos */

  function donoDoCursor () {
    if (EM_IFRAME || !alvo || alvo.tagName === 'IFRAME' || !alvo.isConnected) return document.documentElement;
    let el = caixaDoPlayer(alvo);
    /* Dentro de shadow DOM, a regra da página não alcança: a classe vai no elemento que guarda o shadow DOM (o cursor é herdado) */
    for (let i = 0; i < 20 && el.getRootNode && el.getRootNode() !== document; i++) {
      const raiz = el.getRootNode();
      el = raiz && raiz.host ? raiz.host : document.documentElement;
    }
    return el;
  }

  /*
   * Controles junto com o cursor (esconderControles): com o cursor escondido,
   * tudo o que está no player em volta do vídeo (irmãos do vídeo e dos
   * contêineres dele, até a caixa do player) fica transparente: barra de
   * progresso, botões, gradientes. É por estrutura, sem depender dos nomes de
   * cada site (o X muda os dele). Ficam as legendas e os avisos de anúncio
   * (nome com caption, subtitle, legenda, ad-module, video-ads, skip) e os
   * menus abertos (menu, popup, panel, dialog), que não somem do nada. Os
   * controles nativos (atributo controls) saem e voltam. Só transparência:
   * o site continua achando que os controles existem, e mexer o mouse traz
   * tudo de volta na hora. Só mexe na página quando o cursor some ou volta.
   */
  const CLASSE_CONTROLE = 'modo-teatro-controle';
  const POUPAR_CONTROLE = /caption|subtitle|legenda|ad-module|video-ads|skip|menu|popup|panel|dialog/i;
  const NAO_CONTROLE = new Set(['HEAD', 'SCRIPT', 'STYLE', 'LINK', 'META', 'TEMPLATE']);
  let controlesMarcados = [];
  let videoSemControles = null;

  function esconderControles (esconder) {
    for (const el of controlesMarcados) el.classList.remove(CLASSE_CONTROLE);
    controlesMarcados = [];
    if (videoSemControles) {
      videoSemControles.controls = true;
      videoSemControles = null;
    }
    if (!esconder || !OPCOES.esconderControles || !semControlesEm || !alvo || alvo.tagName === 'IFRAME' || !alvo.isConnected) return;
    if (alvo instanceof HTMLMediaElement && alvo.controls) {
      alvo.controls = false;
      videoSemControles = alvo;
    }
    for (let n = alvo; n && n !== semControlesEm; n = n.parentElement) {
      const pai = n.parentElement;
      if (!pai) break;
      for (const irmao of pai.children) {
        if (irmao === n || NAO_CONTROLE.has(irmao.tagName) || irmao === camada) continue;
        const nome = (irmao.id || '') + ' ' + (irmao.getAttribute('class') || '');
        if (POUPAR_CONTROLE.test(nome)) continue;
        irmao.classList.add(CLASSE_CONTROLE);
        controlesMarcados.push(irmao);
      }
    }
  }

  /*
   * A regra do cursor (e dos controles) vai numa folha construída
   * (new CSSStyleSheet + document.adoptedStyleSheets), que a proteção de
   * estilos de alguns sites (CSP sem 'unsafe-inline' em style-src) não
   * bloqueia; um <style> comum, nesses sites, seria ignorado em silêncio.
   * Sem esse recurso no navegador, vai o <style> comum de reserva. A folha é
   * montada uma vez só; a cada cursor escondido, só confere se continua
   * adotada (o site pode trocar a lista de folhas).
   */
  let folhaCursor = null;
  function cssDoCursor () {
    return '.' + CLASSE_SEM_CURSOR + ', .' + CLASSE_SEM_CURSOR +
      ' * { cursor: none !important; } .' + CLASSE_SEM_CONTROLES + ' .' + CLASSE_CONTROLE +
      ' { opacity: 0 !important; transition: none !important; }';
  }

  function estiloDeReserva () {
    if (estiloCursor) return;
    estiloCursor = document.createElement('style');
    estiloCursor.id = 'modo-teatro-cursor';
    estiloCursor.textContent = cssDoCursor();
  }

  function garantirEstiloCursor () {
    if (!folhaCursor && !estiloCursor) {
      try {
        if (typeof CSSStyleSheet === 'function' && 'adoptedStyleSheets' in document) {
          folhaCursor = new CSSStyleSheet();
          folhaCursor.replaceSync(cssDoCursor());
        }
      } catch (err) {
        folhaCursor = null;
        log('folha construída indisponível', err);
      }
      if (!folhaCursor) estiloDeReserva();
    }
    if (folhaCursor) {
      try {
        const atuais = Array.from(document.adoptedStyleSheets || []);
        if (!atuais.includes(folhaCursor)) document.adoptedStyleSheets = atuais.concat(folhaCursor);
        return;
      } catch (err) {
        log('não consegui usar a folha construída; vai o <style> comum', err);
        folhaCursor = null;
        estiloDeReserva();
      }
    }
    if (estiloCursor && !estiloCursor.isConnected) document.documentElement.appendChild(estiloCursor);
  }

  function soltarCursor () {
    if (!semCursorEm) return;
    semCursorEm.classList.remove(CLASSE_SEM_CURSOR);
    semCursorEm = null;
  }

  function soltarControles () {
    if (semControlesEm) semControlesEm.classList.remove(CLASSE_SEM_CONTROLES);
    semControlesEm = null;
    esconderControles(false);
  }

  /*
   * modo: 'fora' = cursor escondido na página inteira (mouse parado fora do
   * vídeo); 'video' = controles do player escondidos (mouse parado em cima do
   * vídeo); false = tudo volta. Só mexe nas classes quando o estado muda: a
   * cada movimento do mouse, nada é tocado na página.
   */
  function esconderCursor (modo) {
    if (!modo) {
      soltarCursor();
      soltarControles();
      return;
    }
    garantirEstiloCursor();
    if (modo === 'fora') {
      soltarControles();
      if (semCursorEm && semCursorEm.isConnected && semCursorEm.classList.contains(CLASSE_SEM_CURSOR)) return;
      soltarCursor();
      semCursorEm = document.documentElement;
      semCursorEm.classList.add(CLASSE_SEM_CURSOR);
      return;
    }
    soltarCursor();
    if (semControlesEm && semControlesEm.isConnected && semControlesEm.classList.contains(CLASSE_SEM_CONTROLES)) return;
    soltarControles();
    semControlesEm = donoDoCursor();
    semControlesEm.classList.add(CLASSE_SEM_CONTROLES);
    esconderControles(true);
  }

  /* O mouse está em cima do vídeo? (antes do primeiro movimento, conta como sim) */
  function mouseNoVideo () {
    if (EM_IFRAME) return true;
    if (!buraco) return false;
    if (!posicaoMouse) return true;
    const [x, y] = posicaoMouse;
    return x >= buraco.l && x < buraco.r && y >= buraco.t && y < buraco.b;
  }

  /*
   * Mouse parado há TEMPO_CURSOR: em cima do vídeo, os controles do player
   * somem; fora do vídeo, o cursor some. Antes disso (ou com o mouse em
   * movimento), tudo fica à vista.
   */
  function cursorConformePosicao () {
    if (!cursorLigado) return;
    const parado = posicaoMouse ? Date.now() - ultimoMovimento : TEMPO_CURSOR;
    if (parado < TEMPO_CURSOR) {
      if (!timerCursor) timerCursor = setTimeout(conferirCursorParado, TEMPO_CURSOR - parado);
      return;
    }
    if (mouseNoVideo()) esconderCursor(OPCOES.esconderControles ? 'video' : false);
    else esconderCursor(posicaoMouse && OPCOES.esconderCursorFora ? 'fora' : false);
  }

  function conferirCursorParado () {
    timerCursor = 0;
    cursorConformePosicao();
  }

  function aoMexerMouse (event) {
    /* Esconder o cursor ou os controles faz o navegador mandar um "movimento" sem sair do lugar: não conta */
    if (event.movementX === 0 && event.movementY === 0) return;
    posicaoMouse = [event.clientX, event.clientY];
    ultimoMovimento = Date.now();
    esconderCursor(false);
    cursorConformePosicao();
  }

  function ligarCursor (ligar) {
    sincronizarQuadro();
    cantosRetos(ligar); /* ligar = luzes apagadas e vídeo no teatro; o resto devolve os cantos */
    if (!OPCOES.esconderCursorFora && !OPCOES.esconderControles) return;
    if (ligar !== cursorLigado) {
      cursorLigado = ligar;
      const metodo = ligar ? 'addEventListener' : 'removeEventListener';
      document[metodo]('mousemove', aoMexerMouse, { capture: true, passive: true });
      clearTimeout(timerCursor);
      timerCursor = 0;
      if (ligar) posicaoMouse = null;
    }
    if (ligar) cursorConformePosicao();
    else esconderCursor(false);
  }

  function ligarOuvintes (ligar) {
    const metodo = ligar ? 'addEventListener' : 'removeEventListener';
    window[metodo]('scroll', aoRolar, { capture: true, passive: true });
    for (const tipo of ['wheel', 'touchstart', 'keydown', 'pointerdown']) {
      window[metodo](tipo, pararVigia, { capture: true, passive: true });
    }
    if (OPCOES.acenderAoPausar) {
      window[metodo]('pointerdown', aoApertarPonteiro, { capture: true, passive: true });
      for (const tipo of ['pointerup', 'pointercancel', 'blur']) window[metodo](tipo, aoSoltarPonteiro, { capture: true, passive: true });
    }
    window[metodo]('resize', agendar, { passive: true });
    window[metodo]('resize', aoRedimensionar, { passive: true });
    document[metodo]('fullscreenchange', agendar);
    document[metodo]('webkitfullscreenchange', agendar);
    document[metodo]('fullscreenchange', aoMudarTelaCheia);
    document[metodo]('webkitfullscreenchange', aoMudarTelaCheia);
    const tema = temaDoSistema();
    if (tema && tema[metodo]) tema[metodo]('change', aoMudarTema);
    vigiarFiltro(ligar);
    ligarCursor(ligar);

    if (ligar) {
      if (typeof ResizeObserver === 'function') {
        observadorTamanho = new ResizeObserver(agendar);
        if (document.body) observadorTamanho.observe(document.body);
      }
    } else if (observadorTamanho) {
      observadorTamanho.disconnect();
      observadorTamanho = null;
    }
  }

  /*
   * Ao apagar, o vídeo sempre fica tocando (tocarAoAbrir, desde a v0.20). É
   * como o projetor do cinema: apagou a luz, o filme começa. Se o site ou o
   * navegador pausar o vídeo logo depois (alguns sites abrem o vídeo e o
   * param, e o Safari para o vídeo que liga o som sozinho), o play é dado de
   * novo uma vez, só se você não apertou nenhuma tecla nem clicou nesse meio
   * tempo (assim, uma pausa sua é respeitada). Num player embutido, a página
   * pede o play ao script de dentro do player.
   */
  let apagouEm = 0;
  let ultimaInteracao = 0;
  let replayFeito = true;
  let videoVigiado = null;
  const VOLUME_AO_TIRAR_MUDO = 0.5;
  const mudoTiradoPorNos = new WeakSet(); /* vídeos de que o script tirou o mudo: só nesses o mudo volta, se o navegador recusar o som */
  const somComToque = new WeakSet();     /* vídeos que receberam o som logo depois de um toque seu (o ;): o mudo não volta */
  const VIGIA_MUDO = 3000;               // depois de tirar o mudo com um toque seu, tempo em que o mudo religado pelo site é tirado de novo, em ms
  const MAX_MUDO_DO_SITE = 3;            // quantas vezes, no máximo, nesse tempo

  /* Houve um toque seu agora há pouco? (o navegador só deixa ligar o som logo depois de um) */
  function temToque () {
    const ua = navigator.userActivation;
    if (ua && typeof ua.isActive === 'boolean') return ua.isActive;
    return Date.now() - ultimaInteracao < 1000;
  }

  /*
   * Alguns players guardam o próprio estado do mudo e o aplicam de novo logo
   * depois do play. Por VIGIA_MUDO ms depois do ;, se o mudo voltar sem você
   * mexer (sem tecla nem clique), o script o tira de novo (até MAX_MUDO_DO_SITE vezes).
   */
  function vigiarMudoDoSite (v) {
    const inicio = Date.now();
    let vezes = 0;
    const aoMudarVolume = () => {
      if (Date.now() - inicio > VIGIA_MUDO || ultimaInteracao > inicio || vezes >= MAX_MUDO_DO_SITE) {
        v.removeEventListener('volumechange', aoMudarVolume);
        return;
      }
      if (!v.muted && v.volume > 0) return;
      vezes++;
      log('o site ligou o mudo de novo: tirando', v);
      v.muted = false;
      if (v.volume === 0) v.volume = VOLUME_AO_TIRAR_MUDO;
    };
    v.addEventListener('volumechange', aoMudarVolume);
    setTimeout(() => v.removeEventListener('volumechange', aoMudarVolume), VIGIA_MUDO + 100);
  }

  /*
   * Play (e, com tirarMudoAoAbrir, sem mudo). semSom: a tentativa com som
   * falhou (o navegador pausou ou recusou o vídeo que ligou o som sozinho):
   * o mudo que o script tirou volta, e o vídeo toca no mudo.
   */
  function tocarVideo (v, semSom) {
    if (!(v instanceof HTMLMediaElement) || v.ended) return;
    if (!semSom) {
      if (temToque()) somComToque.add(v);
      else somComToque.delete(v);
    }
    /* Com um toque seu (o ;), o navegador deixa o som: a segunda tentativa também vai com som */
    if (semSom && somComToque.has(v)) semSom = false;
    if (semSom) {
      if (mudoTiradoPorNos.has(v)) v.muted = true;
    } else if (OPCOES.tirarMudoAoAbrir && (v.muted || v.volume === 0)) {
      v.muted = false;
      if (v.volume === 0) v.volume = VOLUME_AO_TIRAR_MUDO;
      mudoTiradoPorNos.add(v);
      log('apagou: mudo desligado', v);
      if (somComToque.has(v)) vigiarMudoDoSite(v);
    }
    if (!v.paused) return;
    try {
      const p = v.play();
      if (p && typeof p.catch === 'function') {
        p.catch((err) => {
          log('o navegador não deixou tocar', err);
          /* Recusou com som: tenta no mudo, que o navegador sempre deixa */
          if (!semSom && mudoTiradoPorNos.has(v) && !v.muted && !somComToque.has(v)) tocarVideo(v, true);
        });
      }
    } catch (err) { log('o navegador não deixou tocar', err); }
  }

  if (OPCOES.tocarAoAbrir) {
    /* Também dentro dos players embutidos: lá o ; e os cliques chegam ao quadro */
    const marcar = () => { ultimaInteracao = Date.now(); };
    window.addEventListener('pointerdown', marcar, { capture: true, passive: true });
    window.addEventListener('keydown', marcar, { capture: true, passive: true });
  }

  function darPlay (semSom) {
    if (!alvo || !apagado) return;
    if (alvo.tagName === 'IFRAME') {
      enviarAoQuadro(alvo, { tipo: 'tocar', semSom: Boolean(semSom) });
      return;
    }
    tocarVideo(alvo, semSom);
  }

  /* Pausa logo depois de apagar, sem tecla nem clique seu: play de novo (uma vez) */
  function aoPausarDepoisDeApagar () {
    if (replayFeito || !apagado || Date.now() - apagouEm > VIGIA_PLAY || ultimaInteracao > apagouEm) return;
    replayFeito = true;
    log('pausado logo depois de apagar: play de novo');
    /* O navegador pausa o vídeo que liga o som sem um toque seu: a segunda tentativa vai no mudo */
    darPlay(true);
  }

  /* Pausa o vídeo (num player embutido, pede a pausa ao script de dentro dele) */
  function pausarVideo (v) {
    if (!v) return;
    if (v.tagName === 'IFRAME') {
      enviarAoQuadro(v, { tipo: 'pausar' });
      return;
    }
    if (v instanceof HTMLMediaElement && !v.paused) {
      try { v.pause(); } catch (err) { log('não consegui pausar', err); }
    }
  }

  function tocarAoApagar () {
    if (!OPCOES.tocarAoAbrir || EM_IFRAME || !alvo) return;
    apagouEm = Date.now();
    replayFeito = false;
    if (videoVigiado) videoVigiado.removeEventListener('pause', aoPausarDepoisDeApagar);
    videoVigiado = alvo instanceof HTMLMediaElement ? alvo : null;
    if (videoVigiado) videoVigiado.addEventListener('pause', aoPausarDepoisDeApagar);
    darPlay();
  }

  function apagar (elemento) {
    const escolhido = elemento || escolherAlvo(true);
    if (!escolhido) {
      log('nenhum vídeo encontrado');
      return false;
    }
    if (!camada) criarCamada();
    apagado = true;
    pausadoPeloVideo = false;
    pausadoPelaTelaCheia = false;
    foraDaTela = false;
    noMiniplayer = false;
    areaAoApagar = 0;
    buraco = null;
    corCache = '';
    ligarOuvintes(true);
    definirAlvo(escolhido);
    ultimoEstilo = '';
    document.documentElement.appendChild(camada);
    atualizar();
    /* Apagou já em tela cheia: as luzes ficam em pausa até sair dela */
    aoMudarTelaCheia();
    tocarAoApagar();
    return true;
  }

  function acender () {
    descentralizar();
    anguloCentro = 0;
    centroApagouAsLuzes = false;
    apagado = false;
    ligarOuvintes(false);
    clearTimeout(timerPausa);
    timerPausa = 0;
    clearTimeout(timerFim);
    timerFim = 0;
    ponteiroApertado = false;
    pausaAdiada = false;
    arrastandoBarra = false;
    clearTimeout(timerArrasto);
    timerArrasto = 0;
    pausadoPeloVideo = false;
    pausadoPelaTelaCheia = false;
    foraDaTela = false;
    noMiniplayer = false;
    centroNoMiniplayer = false;
    areaAoApagar = 0;
    buraco = null;
    if (alvo) escutarPausa(alvo, false);
    if (videoVigiado) videoVigiado.removeEventListener('pause', aoPausarDepoisDeApagar);
    videoVigiado = null;
    replayFeito = true;
    devolverPlayer();
    devolverRolagem();
    encaixado = false;
    usandoSubida = false;
    alvo = null;
    if (usaAmbiente) desligarAmbiente();
    if (camada) camada.remove();
  }

  /* ------------------------------------------------------------ apagar sozinho */

  /* O vídeo serve para apagar sozinho? Grande, na tela e fora da tela cheia */
  function servePraApagarSozinho (v) {
    if (!(v instanceof HTMLVideoElement) || !isPlaying(v) || document.hidden || fullscreenElement()) return false;
    return tamanhoServe(v);
  }

  /* O player embutido serve para apagar sozinho? Grande, na tela e fora da tela cheia */
  function quadroServePraApagarSozinho (f) {
    if (document.hidden || fullscreenElement()) return false;
    return tamanhoServe(f);
  }

  function tamanhoServe (el) {
    if (!grandeOBastante(el) || visibleArea(el) <= 0) return false;
    return !OPCOES.soVideoGrande || ocupaParteGrande(el);
  }

  /* Apaga sozinho, no modo lembrado (centralizado ou normal) */
  function apagarSozinho (el) {
    if (apagar(el) && modoCentralizado() && !pausadoPelaTelaCheia) centralizar();
  }

  function aoTocarComEscolhaLembrada (event) {
    if (apagado || !apagaSozinho() || suspensoNestaAba) return;
    const v = event.target;
    if (!servePraApagarSozinho(v)) return;
    log('apagando sozinho (escolha lembrada)', v);
    apagarSozinho(v);
  }

  /* Com uma escolha lembrada e as luzes acesas, apaga se já houver um vídeo que sirva */
  function apagarSeJaTocando () {
    if (!apagaSozinho() || apagado || suspensoNestaAba || document.visibilityState !== 'visible') return;
    const v = escolherAlvo(false);
    const serve = v && (v.tagName === 'IFRAME'
      ? quadrosTocando.get(v) === true && quadroServePraApagarSozinho(v)
      : servePraApagarSozinho(v));
    if (serve) apagarSozinho(v);
  }

  /* Aplica a escolha lida (na hora ou quando o AdGuard responde depois) */
  function aplicarEscolha (valor) {
    lembrado = valor;
    if (!apagaSozinho() && apagado) {
      acender();
      return;
    }
    apagarSeJaTocando();
  }

  /* Ao voltar para a aba, confere se a escolha mudou em outra aba do mesmo site */
  function conferirEscolha () {
    if (document.visibilityState !== 'visible' || reservaPendente) return;
    const lido = lerMemoria(aplicarEscolha);
    if (lido !== null) aplicarEscolha(lido);
  }

  if (OPCOES.lembrarEstado && !EM_IFRAME) {
    ouvintesDeInicio.push(lerReserva);
    ouvintesDeInicio.push(aoTocarComEscolhaLembrada);
    document.addEventListener('visibilitychange', conferirEscolha);
    /* Escolha mudada em outra aba do mesmo site: vale aqui na hora (o navegador avisa as outras abas) */
    window.addEventListener('storage', (event) => {
      if (event.newValue === null) return;
      if (event.key !== CHAVE_LOCAL) return;
      log('a escolha mudou em outra aba deste site');
      aplicarEscolha(paraSimNao(event.newValue));
    });
  }
  /* Com as luzes apagadas, o destaque passa para outro vídeo que começar a tocar */
  if (!EM_IFRAME) ouvintesDeInicio.push(aoTocar);

  /* ------------------------------------------------------------ avisos na tela */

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
  // para dentro do elemento em tela cheia (ou do shadow DOM dele, quando
  // houver). Altura fixa de 40px (48px com a moldura). Com a página invertida pelo Modo
  // Escuro, o aviso recebe o filtro inverso, para não sair com as cores trocadas.
  // Só há aviso ao apagar as luzes com ; (ao acender, nada aparece).
  const AVISO_TELA_CHEIA = 'Modo Teatro Indisponível em Tela Cheia';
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
  const CORES_AVISO = { fundo: '#28282c', texto: '#ffffff', moldura: '#9a9a9a', erro: '#e5484d' }; /* erro: moldura dos avisos de erro */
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
  const ICONE_DO_ESTADO = {
    'Mudo': '🔇', 'Som': '🔊', 'Pausado': '⏸', 'Reproduzindo': '⏵', 'Tela Cheia': '⛶', 'Picture in Picture': '⧉',
    'Modo Comum': '▭', 'Modo Centralizado': '◫', 'Modo Ambiente': '❂'
  };
  const ICONE_DO_VALOR = [['Velocidade: ', '⏩ '], ['Avanço: ', '↻ '], ['Retrocesso: ', '↺ '], ['Tamanho: ', '▣ '], ['Rotação: ', '◇ ']];

  /*
   * Erros e ausências: o ícone do recurso e um ponto de exclamação (ou de
   * interrogação, quando o dado não existe), com a moldura vermelha. O nome
   * por extenso continua sendo o que o leitor de tela lê.
   */
  const ERRO_DESENHADO = {
    'Modo Teatro Indisponível em Tela Cheia': '◫ !',
    'Modo Ambiente Indisponível': '❂ !',
    'Nenhum Vídeo Encontrado': '◫ ?'
  };
  const SEPARADOR_DESENHADO = ' \u2009·\u2009 ';

  function textoDesenhado (texto) {
    if (OPCOES.usarIcones && ERRO_DESENHADO[texto]) return ERRO_DESENHADO[texto];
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
      '▣': '#######|#.....#|#.###.#|#.###.#|#.###.#|#.....#|#######' /* tamanho: o vídeo dentro da tela (o mesmo do Controle de Vídeo) */,
      '◇': '...#...|..#.#..|.#...#.|#.....#|.#...#.|..#.#..|...#...' /* rotação: o quadro girado (o mesmo do Controle de Vídeo) */,
      /* Os três modos (v0.28): a tela com o vídeo no lugar, no meio e no meio com o brilho em volta */
      '▭': '###########|#.###.....#|#.###.....#|#.###.....#|#.........#|#.........#|###########' /* modo comum: o vídeo no canto, fora do meio */,
      '◫': '###########|#.........#|#...###...#|#...###...#|#...###...#|#.........#|###########' /* modo centralizado */,
      '❂': '###########|#..#.#.#..#|#...###...#|#..#####..#|#...###...#|#..#.#.#..#|###########' /* modo ambiente */,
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
    if (!aviso) criarAviso('modo-teatro-aviso');
    const cheia = fullscreenElement();
    const camadaDeCima = !!cheia && (cheia.tagName === 'VIDEO' || cheia.tagName === 'IFRAME');
    const pai = cheia && !camadaDeCima ? (cheia.shadowRoot || cheia) : document.body;
    fecharCamada();
    if (aviso.parentNode !== pai) pai.appendChild(aviso);
    const cores = CORES_AVISO;
    const f = fatorAviso();
    aviso.style.cssText = estiloAviso(f) + 'background:' + cores.fundo + ';color:' + cores.texto + ';' + moldura(ERRO_DESENHADO[texto] ? cores.erro : cores.moldura, 4 * f) + (!cheia && paginaInvertida() ? 'filter:hue-rotate(180deg) invert(1);' : '');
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

  /* Ao acender (ou desfazer o centro), nenhum aviso aparece; se o "Modo Teatro" ou o "Vídeo Centralizado" ainda estiver na tela, ele some na hora */
  function esconderAvisoDasLuzes () {
    if (aviso && legenda && /(Modo Teatro|Vídeo Centralizado|Modo Comum|Modo Centralizado|Modo Ambiente)$/.test(legenda.textContent)) esconderAviso();
  }

  /* ------------------------------------------------------------ teclado */

  let teclaFoiNossa = false;

  function parar (event) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  /* ⇧; : vale o caractere : digitado com Shift (sem ⌘, ⌃ ou ⌥) */
  function ehAtalhoDoCentro (event, semOutras) {
    const ligado = OPCOES.tresModos || (OPCOES.centralizarSempre ? OPCOES.modoAmbiente : OPCOES.centralizarComShift);
    return ligado && semOutras && event.shiftKey && event.key === ':';
  }

  /* ⇧;: desde a v0.17, troca o fundo (preto ou ambiente); com centralizarSempre desligado, liga e desliga o centro */
  function atalhoComShift (preferido) {
    if (TRES_MODOS) return ciclarModo(preferido);
    return OPCOES.centralizarSempre ? alternarAmbiente(preferido) : alternarCentro(preferido);
  }

  function guardarEscolha (valor) {
    reservaPendente = false;
    lembrado = valor;
    gravarMemoria(valor);
  }

  function onKeyDown (event) {
    const semOutras = !event.ctrlKey && !event.altKey && !event.metaKey;
    /* ; pelo caractere digitado (no teclado ABNT2 e em outros layouts ele pode exigir Shift) */
    const ehAtalho = event.key === ';' && semOutras;
    /* ⇧; : o caractere : com Shift (no teclado americano e no ABNT2, é o Shift da tecla do ;) */
    const ehCentro = ehAtalhoDoCentro(event, semOutras);
    /* Esc só conta com as luzes apagadas; nos outros casos fica com o site */
    /* No miniplayer (luzes acesas até o vídeo voltar), o Esc é do site: no YouTube, ele fecha o miniplayer */
    const ehEsc = OPCOES.sairComEsc && apagado && !(foraDaTela && noMiniplayer) && event.key === 'Escape' && !event.shiftKey && semOutras;
    /* ⇧↓ ⇧↑ (tamanho) e ⇧← ⇧→ (giro): só com o vídeo centralizado e as luzes apagadas; fora disso, a tecla segue para o site */
    const passo = passoDoTamanho(event, semOutras);
    const giro = passoDoGiro(event, semOutras);
    const noCentro = apagado && centralizado && !centroEmTelaCheia;
    const ehTamanho = passo !== 0 && noCentro;
    const ehGiro = giro !== 0 && noCentro;
    if (!ehAtalho && !ehCentro && !ehEsc && !ehTamanho && !ehGiro) return;
    if (event.isComposing) return;
    const origem = event.composedPath ? event.composedPath()[0] : event.target;
    if (isEditable(origem)) return;

    if (ehTamanho || ehGiro) {
      parar(event);
      if (event.repeat) return;
      if (ehTamanho) mudarTamanhoCentro(passo);
      else girarCentro(giro);
      return;
    }

    if (ehEsc) {
      /* Em tela cheia, o Esc é do navegador (sai da tela cheia) */
      if (fullscreenElement()) return;
      parar(event);
      guardarEscolha(false);
      acender();
      esconderAvisoDasLuzes();
      return;
    }

    /* Tecla segurada: não repete; só bloqueia se o primeiro toque foi nosso */
    if (event.repeat) {
      if (teclaFoiNossa) parar(event);
      return;
    }

    teclaFoiNossa = ehCentro ? atalhoComShift(null) : alternar(null);
    /* Sem vídeo e sem escolha lembrada: o atalho segue para o site (com o aviso "Nenhum Vídeo Encontrado") */
    if (!teclaFoiNossa) return;
    parar(event);
  }

  /*
   * Apaga ou acende, como o ;. preferido: o player embutido em que você
   * apertou ; (fica iluminado se estiver na tela). Devolve false quando não
   * havia nada a fazer (e mostra "Nenhum Vídeo Encontrado") ou quando há
   * algo em tela cheia (e mostra "Modo Teatro Indisponível em Tela Cheia").
   */
  function alternar (preferido) {
    /* Em tela cheia, o modo teatro não age: só avisa, e a tecla segue para o site */
    if (OPCOES.bloquearEmTelaCheia && emTelaCheia()) {
      mostrarAviso(AVISO_TELA_CHEIA);
      return false;
    }
    suspensoNestaAba = false;
    /* Modo Teatro em pausa (vídeo parado, luzes acesas por enquanto): o ; volta ao teatro e dá o play, em vez de desligar */
    if (apagado && pausadoPeloVideo && !pausadoPelaTelaCheia) {
      aoContinuarAlvo();
      tocarAoApagar();
      return true;
    }
    if (apagado) {
      const iluminado = alvo;
      guardarEscolha(false);
      acender();
      if (OPCOES.pausarAoAcender) pausarVideo(iluminado); /* desde a v0.30: o ; que acende também pausa */
      esconderAvisoDasLuzes();
      return true;
    }
    /* Confere o modo e o fundo no AdGuard (a resposta pode chegar depois e ajustar o centro ou o fundo) */
    lerModo();
    lerAmbiente();
    lerModos();
    if (apagar(preferido)) {
      guardarEscolha(true);
      /* No modo centralizado (desde a v0.17, o padrão), o vídeo já vai para o meio */
      const noCentro = modoCentralizado() && centralizar();
      mostrarAviso(TRES_MODOS ? avisoDoModo(noCentro || !modoCentralizado()) : noCentro ? avisoDoCentro() : 'Modo Teatro');
      return true;
    }
    if (apagaSozinho()) {
      /* Sem vídeo na página, mas com a escolha lembrada: ; desfaz a escolha */
      guardarEscolha(false);
      return true;
    }
    mostrarAviso('Nenhum Vídeo Encontrado');
    return false;
  }

  /* Aviso do modo atual (com tresModos); noLugarCerto = false: o vídeo não pôde ir para o meio, e as luzes apagaram com ele no lugar */
  const NOME_DO_MODO = { comum: 'Modo Comum', centralizado: 'Modo Centralizado', ambiente: 'Modo Ambiente' };
  function avisoDoModo (noLugarCerto) {
    if (noLugarCerto === false) return NOME_DO_MODO.comum;
    if (modoAtual === 'ambiente' && !(alvo instanceof HTMLVideoElement)) return 'Modo Ambiente Indisponível';
    return NOME_DO_MODO[modoAtual];
  }

  /*
   * ⇧; (desde a v0.28, com tresModos): passa para o próximo modo, em ciclo:
   * comum → centralizado → ambiente → comum. O modo fica lembrado, o mesmo em
   * todos os sites. Com as luzes apagadas, a tela muda na hora e o aviso mostra
   * o ícone do modo novo. Com as luzes acesas, o ⇧; apaga, como o ;, já no
   * modo novo. preferido: o player embutido em que você apertou ⇧;.
   */
  function ciclarModo (preferido) {
    if (OPCOES.bloquearEmTelaCheia && emTelaCheia()) {
      mostrarAviso(AVISO_TELA_CHEIA);
      return false;
    }
    const antes = modoAtual;
    const novo = MODOS[(MODOS.indexOf(antes) + 1) % MODOS.length];
    guardarModos(novo);
    if (!apagado) {
      if (alternar(preferido)) return true;
      /* Nada apagou (nenhum vídeo): o modo fica como estava */
      guardarModos(antes);
      return false;
    }
    suspensoNestaAba = false;
    ajustarAoModo();
    mostrarAviso(avisoDoModo(modoCentralizado() ? centralizado || pausadoPeloVideo : true));
    log('modo: ' + novo);
    return true;
  }

  /* Aviso do vídeo que acabou de ir para o meio: o nome do fundo */
  function avisoDoCentro () {
    if (!usaAmbiente || !ambienteLigado) return 'Vídeo Centralizado';
    return alvo instanceof HTMLVideoElement ? 'Modo Ambiente' : 'Modo Ambiente Indisponível';
  }

  /*
   * ⇧; (desde a v0.17): troca o fundo em volta do vídeo centralizado, entre o
   * preto e o modo ambiente, e a escolha fica lembrada em todos os sites. Com
   * as luzes apagadas, o fundo muda na hora ("Modo Ambiente" ao ligar; ao
   * voltar ao preto, nada aparece). Com as luzes acesas, o ⇧; apaga, como o
   * ;, já com o outro fundo. preferido: o player embutido em que você
   * apertou ⇧;.
   */
  function alternarAmbiente (preferido) {
    if (OPCOES.bloquearEmTelaCheia && emTelaCheia()) {
      mostrarAviso(AVISO_TELA_CHEIA);
      return false;
    }
    if (!apagado) {
      const antes = ambienteLigado;
      guardarAmbiente(!antes);
      if (alternar(preferido)) return true;
      /* Nada apagou (nenhum vídeo): o fundo fica como estava */
      guardarAmbiente(antes);
      return false;
    }
    guardarAmbiente(!ambienteLigado);
    ultimoEstilo = '';
    agendar();
    if (!ambienteLigado) {
      esconderAvisoDasLuzes();
    } else if (!(alvo instanceof HTMLVideoElement)) {
      mostrarAviso('Modo Ambiente Indisponível');
    } else {
      mostrarAviso('Modo Ambiente');
    }
    log('fundo: ' + (ambienteLigado ? 'ambiente' : 'preto'));
    return true;
  }

  /*
   * Liga e desliga o vídeo centralizado. preferido: o player embutido em que
   * você apertou ⇧;. Se as luzes estavam acesas, o ⇧; as apaga, e desfazer o
   * centro as acende de novo; se já estavam apagadas, continuam apagadas.
   * O ⇧; também troca o modo lembrado (centralizado ou normal), para todos
   * os sites.
   */
  function alternarCentro (preferido) {
    if (OPCOES.bloquearEmTelaCheia && emTelaCheia()) {
      mostrarAviso(AVISO_TELA_CHEIA);
      return false;
    }
    if (centralizado) {
      const acenderJunto = centroApagouAsLuzes;
      centroApagouAsLuzes = false;
      anguloCentro = 0;
      guardarModo(false);
      descentralizar();
      if (acenderJunto) acender();
      else agendar();
      esconderAvisoDasLuzes();
      return true;
    }
    suspensoNestaAba = false;
    let apagouAgora = false;
    if (!apagado) {
      if (!apagar(preferido)) {
        mostrarAviso('Nenhum Vídeo Encontrado');
        return false;
      }
      apagouAgora = true;
    }
    if (!centralizar()) {
      if (apagouAgora) acender();
      mostrarAviso('Nenhum Vídeo Encontrado');
      return false;
    }
    centroApagouAsLuzes = apagouAgora;
    guardarModo(true);
    mostrarAviso('Vídeo Centralizado');
    return true;
  }

  if (!EM_IFRAME) {
    lerTamanhoGM(false);
    /* De volta à aba: um tamanho trocado em outra aba vale aqui também (refaz o centro, se houver) */
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') lerTamanhoGM(true);
    });
    window.addEventListener('keydown', onKeyDown, true);
  }

  /* ------------------------------------------------------------ players embutidos: página principal */

  /*
   * A página principal recebe os avisos dos players embutidos (só de iframes
   * desta página) e manda de volta ao player iluminado se as luzes estão
   * apagadas, para ele esconder o cursor e aceitar o Esc.
   */
  const quadrosTocando = new WeakMap();  /* iframe → true (tocando) ou false (pausado) */
  const quadrosNaSombra = new Set();     /* players já encontrados dentro de shadow DOM (miruro, por exemplo) */
  const janelasDosQuadros = new WeakMap(); /* iframe → janela que mandou o aviso (pode ser um quadro dentro dele) */
  let quadroAvisado = null;

  /*
   * Os iframes da página, mais os players dentro de shadow DOM já encontrados.
   * procurarNaSombra = true varre também o shadow DOM (só ao usar o atalho ou
   * ao receber o aviso de um player desconhecido).
   */
  function listarQuadros (procurarNaSombra) {
    const lista = Array.from(document.getElementsByTagName('iframe'));
    if (procurarNaSombra) {
      for (const f of findInShadowRoots('iframe')) quadrosNaSombra.add(f);
    }
    for (const f of quadrosNaSombra) {
      if (!f.isConnected) quadrosNaSombra.delete(f);
      else if (!lista.includes(f)) lista.push(f);
    }
    return lista;
  }

  /* O iframe desta página de onde veio a mensagem (também de um quadro dentro de outro) */
  function quadroDaMensagem (origem) {
    let w = origem;
    try {
      for (let i = 0; w && w.parent !== window && i < 10; i++) w = w.parent;
      if (!w || w === window || w.parent !== window) return null;
    } catch (err) {
      return null;
    }
    for (const f of listarQuadros(false)) {
      if (f.contentWindow === w) return f;
    }
    /* Player desconhecido: procura também dentro de shadow DOM */
    for (const f of findInShadowRoots('iframe')) {
      if (f.contentWindow === w) {
        quadrosNaSombra.add(f);
        return f;
      }
    }
    return null;
  }

  function enviarAoQuadro (quadro, dados) {
    const janela = janelasDosQuadros.get(quadro) || quadro.contentWindow;
    if (!janela) return;
    try {
      janela.postMessage(Object.assign({ [MENSAGEM]: true }, dados), '*');
    } catch (err) {
      log('não consegui avisar o player', err);
    }
  }

  /* Conta ao player iluminado (e ao que deixou de ser) se as luzes estão apagadas */
  function sincronizarQuadro () {
    if (EM_IFRAME) return;
    const atual = apagado && alvo && alvo.tagName === 'IFRAME' ? alvo : null;
    if (quadroAvisado && quadroAvisado !== atual) {
      enviarAoQuadro(quadroAvisado, { tipo: 'luzes', apagadas: false, cursor: false });
    }
    if (atual) enviarAoQuadro(atual, { tipo: 'luzes', apagadas: true, cursor: !pausadoPeloVideo && !pausadoPelaTelaCheia && !foraDaTela });
    quadroAvisado = atual;
  }

  function aoQuadroTocar (quadro) {
    quadrosTocando.set(quadro, true);
    if (quadro === alvo) {
      aoContinuarAlvo();
      return;
    }
    if (apagado) {
      if (OPCOES.trocarParaVideoNovo && podeTrocarPara(quadro)) {
        definirAlvo(quadro);
        agendar();
      }
    } else if (apagaSozinho() && !suspensoNestaAba && quadroServePraApagarSozinho(quadro)) {
      log('apagando sozinho (escolha lembrada, player embutido)', quadro);
      apagarSozinho(quadro);
    }
  }

  function aoReceberMensagem (event) {
    const dados = event.data;
    if (!dados || typeof dados !== 'object' || dados[MENSAGEM] !== true) return;
    const quadro = quadroDaMensagem(event.source);
    if (!quadro) return;
    janelasDosQuadros.set(quadro, event.source);
    log('aviso do player embutido:', dados.tipo, quadro);

    if (dados.tipo === 'tocando') {
      aoQuadroTocar(quadro);
    } else if (dados.tipo === 'pausado') {
      quadrosTocando.set(quadro, false);
      if (quadro === alvo) {
        aoPausarAlvo();
        if (OPCOES.tocarAoAbrir) aoPausarDepoisDeApagar();
      }
    } else if (dados.tipo === 'terminou') {
      /* O vídeo do player embutido chegou ao fim (acenderAoTerminar) */
      quadrosTocando.set(quadro, false);
      if (quadro === alvo && OPCOES.acenderAoTerminar) aoTerminarAlvo();
    } else if (dados.tipo === 'tecla' || dados.tipo === 'centro') {
      const naTela = grandeOBastante(quadro) && visibleArea(quadro) > 0;
      if (dados.tipo === 'centro') {
        if (OPCOES.tresModos || (OPCOES.centralizarSempre ? OPCOES.modoAmbiente : OPCOES.centralizarComShift)) atalhoComShift(naTela ? quadro : null);
      } else {
        alternar(naTela ? quadro : null);
      }
    } else if (dados.tipo === 'telaCheia') {
      /* O ; ou ⇧; foi apertado num player embutido em tela cheia */
      if (OPCOES.bloquearEmTelaCheia) mostrarAviso(AVISO_TELA_CHEIA);
    } else if (dados.tipo === 'esc') {
      if (apagado && OPCOES.sairComEsc && !fullscreenElement()) {
        guardarEscolha(false);
        acender();
        esconderAvisoDasLuzes();
      }
    }
  }

  if (!EM_IFRAME && OPCOES.rodarEmIframes) window.addEventListener('message', aoReceberMensagem);

  /* ------------------------------------------------------------ players embutidos: dentro do quadro */

  /*
   * Dentro do iframe, o script não desenha nada: só avisa a página principal
   * quando um vídeo grande começa, pausa ou termina e quando você aperta ; ou Esc, e
   * esconde o cursor quando a página principal pede. Sem vídeo no quadro, o ;
   * segue para o site.
   */
  if (EM_IFRAME) {
    const avisarPagina = (tipo) => {
      try {
        window.top.postMessage({ [MENSAGEM]: true, tipo: tipo }, '*');
      } catch (err) {
        log('não consegui avisar a página principal', err);
      }
    };
    /*
     * Vídeos grandes do quadro: os comuns, mais os que já avisaram que tocaram
     * (também os de dentro de shadow DOM, como nos players feitos com
     * componentes). buscarNaSombra = true procura também no shadow DOM, só ao
     * apertar ; (custa uma varredura da página do player).
     */
    const vistosAqui = new Set();
    const videosGrandes = (buscarNaSombra) => {
      const lista = Array.from(document.getElementsByTagName('video'));
      for (const v of vistosAqui) {
        if (!v.isConnected) vistosAqui.delete(v);
        else if (!lista.includes(v)) lista.push(v);
      }
      if (buscarNaSombra && !lista.some(grandeOBastante)) {
        for (const v of findInShadowRoots('video')) {
          ouvirRaiz(v.getRootNode());
          lista.push(v);
        }
      }
      return lista.filter(grandeOBastante);
    };
    const escutandoPausa = new WeakSet();

    /*
     * Pausado só quando nenhum vídeo grande do quadro continua tocando (por
     * exemplo, um anúncio). Com o botão do mouse apertado (arrasto da barra de
     * progresso, que pausa o vídeo até soltar), espera soltar para avisar.
     */
    let ponteiroAqui = false;
    let pausaAdiadaAqui = false;
    let arrastandoAqui = false;
    let ultimaPausaAqui = 0;
    function aoPausarAqui () {
      ultimaPausaAqui = performance.now();
      if (ponteiroAqui || arrastandoAqui) {
        pausaAdiadaAqui = true;
        return;
      }
      if (!videosGrandes().some(isPlaying)) avisarPagina('pausado');
    }
    function aoMexerNoPonteiroAqui (event) {
      if (event.type === 'blur' && event.target !== window) return;
      ponteiroAqui = event.type === 'pointerdown';
      if (!ponteiroAqui && pausaAdiadaAqui) {
        pausaAdiadaAqui = false;
        setTimeout(aoPausarAqui, ESPERA_PAUSA);
      }
    }
    /* Controles nativos: a pausa do arrasto vem colada num seeking; vale até o play (ou 20 s) */
    function aoBuscarAqui (event) {
      if (arrastandoAqui || !event.target.paused || performance.now() - ultimaPausaAqui > 100) return;
      arrastandoAqui = true;
      setTimeout(() => {
        if (!arrastandoAqui) return;
        arrastandoAqui = false;
        if (pausaAdiadaAqui) {
          pausaAdiadaAqui = false;
          aoPausarAqui();
        }
      }, 20000);
    }
    function aoTocarDepoisAqui () {
      arrastandoAqui = false;
      pausaAdiadaAqui = false;
    }
    let ouvindoPonteiroAqui = false;

    /* Fim do vídeo (acenderAoTerminar): avisa quando nenhum vídeo grande do quadro continua tocando */
    function aoTerminarAqui () {
      if (!videosGrandes().some(isPlaying)) avisarPagina('terminou');
    }

    function aoTocarAqui (v) {
      if (!(v instanceof HTMLVideoElement) || !grandeOBastante(v)) return;
      vistosAqui.add(v);
      if (!escutandoPausa.has(v)) {
        escutandoPausa.add(v);
        if (!ouvindoPonteiroAqui && OPCOES.acenderAoPausar) {
          ouvindoPonteiroAqui = true;
          for (const tipo of ['pointerdown', 'pointerup', 'pointercancel', 'blur']) {
            window.addEventListener(tipo, aoMexerNoPonteiroAqui, { capture: true, passive: true });
          }
        }
        v.addEventListener('pause', aoPausarAqui);
        if (OPCOES.acenderAoPausar) {
          v.addEventListener('seeking', aoBuscarAqui);
          v.addEventListener('play', aoTocarDepoisAqui);
        }
        if (OPCOES.acenderAoTerminar) v.addEventListener('ended', aoTerminarAqui);
      }
      avisarPagina('tocando');
    }

    ouvintesDeInicio.push((event) => aoTocarAqui(event.target));

    /*
     * O script pode entrar no player depois que o vídeo já começou (o AdGuard
     * às vezes chega atrasado, sobretudo no Safari). Nesse caso, avisa a
     * página principal assim que a página do player termina de carregar.
     */
    const conferirVideoJaTocando = () => {
      const v = videosGrandes().find(isPlaying);
      if (v) aoTocarAqui(v);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', conferirVideoJaTocando, { once: true });
    else conferirVideoJaTocando();

    let teclaFoiNossaAqui = false;

    window.addEventListener('keydown', (event) => {
      const semOutras = !event.ctrlKey && !event.altKey && !event.metaKey;
      const ehAtalho = event.key === ';' && semOutras;
      const ehCentro = ehAtalhoDoCentro(event, semOutras);
      /* apagado aqui = este é o player iluminado e as luzes estão apagadas */
      const ehEsc = OPCOES.sairComEsc && apagado && event.key === 'Escape' && !event.shiftKey && semOutras;
      if (!ehAtalho && !ehCentro && !ehEsc) return;
      if (event.isComposing) return;
      const origem = event.composedPath ? event.composedPath()[0] : event.target;
      if (isEditable(origem)) return;

      if (ehEsc) {
        if (fullscreenElement()) return;
        parar(event);
        avisarPagina('esc');
        return;
      }

      if (event.repeat) {
        if (teclaFoiNossaAqui) parar(event);
        return;
      }

      teclaFoiNossaAqui = videosGrandes(true).length > 0;
      if (!teclaFoiNossaAqui) return;
      /* Player em tela cheia: a página principal só mostra o aviso, e a tecla segue para o player */
      if (OPCOES.bloquearEmTelaCheia && emTelaCheia()) {
        teclaFoiNossaAqui = false;
        avisarPagina('telaCheia');
        return;
      }
      parar(event);
      avisarPagina(ehCentro ? 'centro' : 'tecla');
    }, true);

    /* Pedido da página principal: luzes apagadas ou acesas, cursor escondido ou não */
    window.addEventListener('message', (event) => {
      if (event.source !== window.top) return;
      const dados = event.data;
      if (!dados || typeof dados !== 'object' || dados[MENSAGEM] !== true) return;
      /* A página apagou as luzes neste player: o maior vídeo parado recebe o play (tocarAoAbrir) */
      /* A página acendeu as luzes com ;: o vídeo que está tocando pausa (pausarAoAcender) */
      if (dados.tipo === 'pausar') {
        for (const x of videosGrandes(true)) if (!x.paused) x.pause();
        return;
      }
      if (dados.tipo === 'tocar') {
        if (!OPCOES.tocarAoAbrir) return;
        const grandes = videosGrandes(true).filter((x) => !x.ended).sort((a, b) => fullArea(b) - fullArea(a));
        const v = grandes.find(isPlaying) || grandes[0];
        if (!v) return;
        log('a página pediu o play', v);
        tocarVideo(v, Boolean(dados.semSom));
        return;
      }
      if (dados.tipo !== 'luzes') return;
      apagado = Boolean(dados.apagadas);
      ligarCursor(Boolean(dados.cursor));
    });
  }

  /*
   * O script pode entrar na página depois que o vídeo já começou a tocar (o
   * AdGuard às vezes chega atrasado, sobretudo no Safari, e o YouTube toca o
   * vídeo sozinho). Com a escolha lembrada, confere se já há um vídeo tocando.
   */
  if (!EM_IFRAME && OPCOES.lembrarEstado) {
    const conferirAoEntrar = () => {
      /* Vídeo que já tocava antes de o script chegar: a reserva do AdGuard passa a importar */
      if (Array.from(document.getElementsByTagName('video')).some(isPlaying)) {
        if (reservaPendente) lerReserva();
        if (usaModoAntigo) lerModoUmaVez();
        if (usaAmbienteAntigo) lerAmbienteUmaVez();
        if (TRES_MODOS) lerModosUmaVez();
      }
      if (apagaSozinho()) apagarSeJaTocando();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', conferirAoEntrar, { once: true });
    else conferirAoEntrar();
  }

  /* Site da aba, para a mensagem de diagnóstico dentro de um player embutido */
  function siteDaAba () {
    try {
      const origens = location.ancestorOrigins;
      const origem = origens && origens.length ? origens[origens.length - 1] : document.referrer;
      return origem ? new URL(origem).hostname : 'desconhecido';
    } catch (err) {
      return 'desconhecido';
    }
  }

  if (OPCOES.diagnostico) {
    log('carregado, versão ' + VERSAO + (EM_IFRAME
      ? ' (player embutido: ' + location.hostname + ', na aba de ' + siteDaAba() + ')'
      : ' (escolha guardada por site: ' + SITE + ')'));
  }
})();
