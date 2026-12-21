// ==UserScript==
// @name         Controle de Vídeo
// @namespace    controle-de-video
// @version      0.41
// @description  Atalhos de teclado para velocidade, volume (↑ ↓, de 10 em 10%, lembrado em todos os sites), avanço e retrocesso (de 10 s ou de um quadro), posição, rotação em tela cheia (Z/X ou ⇧←/⇧→), progresso fixo na tela, Picture in Picture, tela cheia nativa, vídeo com 90% a 10% da tela cheia, de 10 em 10% (⇧↓ diminui e ⇧↑ aumenta; o tamanho escolhido fica salvo e vale na próxima tela cheia), espaço (reproduzir/pausar) e ← → (10 s) em todos os sites quando não atrapalham o site, avisos dentro do vídeo, cursor escondido depois de 0,5 s parado em cima de qualquer vídeo, ⇧M (lembrar ou não o mudo), ⇧R (repetir trecho), ⇧C (capturar quadro), ⇧+ e ⇧- (zoom em tela cheia, com arrasto) e mudo em vídeos HTML5. No modo normal, a velocidade escolhida fica salva (um valor só, para todos os sites) e vale para os próximos vídeos. Nos sites escolhidos, usa um modo alternativo com os atalhos com Shift (sem Picture in Picture), em que a velocidade muda de 0,25x em 0,25x e não fica salva (cada vídeo começa como o site quiser), e o mudo fica sempre salvo num valor só para todos os sites desse modo. Funciona também nos players embutidos de outros sites (iframes).
// @author       vinivondegurechaff e Claude (Anthropic)
// @match        *://*/*
// @grant        GM_getValue
// @grant        GM_setValue
// @inject-into  auto
// @run-at       document-start
// @license      GPL
// @updateURL    https://raw.githubusercontent.com/vinivondegurechaff/userscripts/main/controle-de-video.user.js
// @downloadURL  https://raw.githubusercontent.com/vinivondegurechaff/userscripts/main/controle-de-video.user.js
// ==/UserScript==

/*
 * Controle de Vídeo, versão 0.41
 * Reescrita enxuta, inspirada no h5player (https://github.com/xxxily/h5player).
 *
 * Modo normal (todos os sites, menos os da lista do modo alternativo):
 *   A      Diminuir a velocidade em 0,2x
 *   S      Voltar a velocidade para 1x
 *   D      Aumentar a velocidade em 0,2x
 *   G      Alternar entre 1,8x e a velocidade anterior
 *   J      Voltar 10 s (segurar repete; toques seguidos somam no aviso)
 *   L      Avançar 10 s (segurar repete; toques seguidos somam no aviso)
 *   ⇧J     Voltar um quadro (pausa o vídeo; segurar repete)
 *   ⇧L     Avançar um quadro (pausa o vídeo; segurar repete)
 *   K      Reproduzir/pausar; segurado, dobra a velocidade atual enquanto a
 *          tecla estiver pressionada e, ao soltar, volta como estava. Desde a
 *          v0.28, quando o K dá play, o vídeo sempre começa com som (tira o
 *          mudo e, se o volume estava em zero, volta a 50%); pausar não mexe
 *          no som (opção kTiraMudo)
 *   ← →    Voltar e avançar 10 s (desde a v0.37; segurar repete; toques
 *          seguidos somam no aviso). Como o espaço, só funcionam quando não
 *          atrapalham o site: com um vídeo grande na tela e sem o foco num
 *          botão, link, campo, barra ou outro controle da página (opção
 *          setasPulam10s). No modo alternativo, elas já eram assim
 *   ↑ ↓    Aumentar e diminuir o volume de 10 em 10% (desde a v0.40, nos dois
 *          modos; segurar repete), com as mesmas regras das setas laterais.
 *          Com o vídeo mudo, o ↑ tira o mudo e o ↓ não faz nada. O volume fica lembrado, um só
 *          para todos os sites, e cada vídeo novo começa nele (opção setasVolume)
 *   Espaço O mesmo que o K (desde a v0.22), só quando não atrapalha o site:
 *          com um vídeo grande na tela (não as prévias pequenas) e sem o foco
 *          num botão, link, campo ou outro controle da página, onde o espaço
 *          é do próprio controle. Senão, o espaço segue para o site e rola
 *          a página como sempre (opção espacoPausa)
 *   F      Tela cheia no modo escolhido com ⇧F (de início, a padrão, a do
 *          player do site, com os controles do site); dentro da tela cheia, sai
 *   ⇧F     Escolhe o modo da tela cheia, sem abri-la: nativa (o player do
 *          próprio navegador) ou padrão (a do site). A escolha fica salva. Na
 *          nativa, os controles do navegador ficam escondidos (use os atalhos)
 *   M      Mudo: liga e desliga
 *   ⇧M     Lembrar ou não o mudo (desde a v0.37): ligado, o M passa a guardar o
 *          mudo (o mesmo valor para todos os sites) e cada vídeo novo começa
 *          com ele; desligado, o M vale só para o vídeo atual. A escolha fica
 *          salva, uma para cada modo (normal: desligado de início; alternativo:
 *          ligado de início). Ao ligar, o mudo do vídeo atual já fica guardado.
 *          Aviso nos dois sentidos ("Lembrar Mudo: Sim" / "Lembrar Mudo: Não")
 *   P      Picture in Picture
 *   ⇧R     Repetir trecho (desde a v0.39, nos dois modos): 1º toque marca o
 *          início, 2º marca o fim e o trecho passa a repetir, 3º desliga
 *   ⇧C     Capturar o quadro atual como imagem PNG (desde a v0.39, nos dois modos)
 *   ⇧+ ⇧-  Só em tela cheia: zoom de 125% a 400% e de volta a 100%; com zoom,
 *          arrastar o vídeo com o mouse mostra outra parte (desde a v0.39, nos dois modos)
 *   V      Mostrar o progresso do vídeo até apertar V de novo, no modo escolhido
 *          com ⇧V: barra fina embaixo do vídeo (padrão, desde a v0.31, como a
 *          dos Shorts do YouTube) ou texto (só quanto falta, "-1:19", no
 *          canto). Fica lembrado: quando o vídeo fecha, o progresso some e
 *          volta no próximo vídeo que tocar, até nas outras páginas
 *   ⇧V     Alternar o modo do progresso entre a barra fina e o texto (a
 *          escolha fica salva). Com o progresso desligado, liga já no modo novo
 *   0–9    Ir para 0%, 10%… 90% do vídeo
 *   Z ou ⇧←  Só em tela cheia: girar o vídeo 90° para a esquerda
 *   X ou ⇧→  Só em tela cheia: girar o vídeo 90° para a direita
 *          (desde a v0.29, o giro dá a volta inteira: normal, 90°, de cabeça
 *          para baixo (180°), -90° e normal de novo, nos dois sentidos)
 *          (fora da tela cheia, Z, X, ⇧← e ⇧→ seguem para o site; ao sair
 *          da tela cheia, o vídeo volta ao normal)
 *   ⇧↓     Só em tela cheia: diminuir o vídeo um degrau de 10% (100% → 90% →
 *          80% … → 10% do tamanho da tela, como no Modo Teatro, desde a v0.39;
 *          antes, até 20%; antes da v0.32, de 20 em 20%),
 *          sempre no centro (da v0.37 à v0.40, as duas teclas estiveram trocadas)
 *   ⇧↑     Só em tela cheia: aumentar o vídeo um degrau de 10% (10% → 20% →
 *          40% … → 100%)
 *          (fora da tela cheia, ⇧↓ e ⇧↑ seguem para o site; ao sair da tela
 *          cheia, o vídeo volta ao normal fora dela). Desde a v0.27, o tamanho
 *          escolhido fica salvo, um só para todos os sites e nos dois modos:
 *          na próxima vez que um vídeo entrar em tela cheia (por F, pelo
 *          botão do site ou por duplo clique), ele já abre nesse tamanho, com
 *          o aviso ("Tamanho: 80%"). ⇧↑ até 100% volta ao normal e salva
 *          100%. Chave "tamanho-tela-cheia".
 * No MEGA, A e D passam pelas velocidades do próprio player, e K também
 * funciona antes do primeiro play; as setas ← e → ficam com o MEGA
 * (SITES_COM_SETAS_PROPRIAS). ⇧P e ⇧N ficam livres para o MEGA
 * (mídia anterior e próxima).
 *
 * Modo alternativo (sites da lista SITES_MODO_ALTERNATIVO): quase todos os
 * atalhos usam Shift, para as letras sem Shift ficarem com o site; as exceções
 * são as setas, o espaço, a vírgula e o ponto, o F, o M, o V (também com Shift) e os números. Sem Picture in Picture, sem
 * voltar para 1x. ⇧P e ⇧N ficam livres para o Reddit (vídeo anterior e próximo).
 * O mudo é sempre lembrado, num valor só para todos os sites do modo
 * alternativo. A velocidade não é lembrada (desde a v0.30): cada vídeo novo
 * começa como o site quiser, e o que se muda aqui não mexe na velocidade salva
 * do modo normal.
 *   ,      Diminuir a velocidade em 0,25x, sem Shift (desde a v0.38; antes <,
 *          com Shift); de 1,8x vai para 1,75x: os valores são sempre
 *          múltiplos de 0,25. Só com um vídeo na tela
 *   .      Aumentar a velocidade em 0,25x, sem Shift (desde a v0.38; antes >);
 *          de 1,8x vai para 2x. Só com um vídeo na tela
 *   ←      Voltar 10 s, sem Shift (segurar repete; só com um vídeo na tela;
 *          toques seguidos somam no aviso)
 *   →      Avançar 10 s, sem Shift (segurar repete; só com um vídeo na tela;
 *          toques seguidos somam no aviso)
 *   Espaço Reproduzir/pausar; segurado, dobra a velocidade (como o K); só com um
 *          vídeo na tela, senão o espaço rola a página como sempre
 *   ⇧G     Alternar entre 1,8x e a velocidade anterior (só no vídeo atual)
 *   ⇧J     Voltar um quadro (pausa o vídeo; segurar repete; só com um vídeo na tela)
 *   ⇧L     Avançar um quadro (pausa o vídeo; segurar repete; só com um vídeo na tela)
 *   F      Tela cheia no player do próprio navegador, sem Shift (só com um
 *          vídeo na tela; logo depois de um G, o F fica com o site)
 *   M      Mudo: liga e desliga, sem Shift (só com um vídeo na tela; logo
 *          depois de um G, o M fica com o site, para não atrapalhar o G, M do X)
 *   ⇧M     Lembrar ou não o mudo, como no modo normal (só com um vídeo na tela;
 *          de início, lembrar: ligado). Sem trava depois do G
 *   0–9    Ir para 0%, 10%… 90% do vídeo, sem Shift (só com um vídeo na tela)
 *   V      Mostrar o progresso do vídeo até apertar V de novo, sem Shift
 *          (só com um vídeo na tela; logo depois de um G, o V fica com o
 *          site; fica lembrado, como o V do modo normal; usa o último modo
 *          escolhido com o ⇧V: barra fina ou texto)
 *   ⇧V     Alternar o modo do progresso entre a barra fina e o texto, como no modo
 *          normal (a escolha fica salva). Com o progresso desligado, liga já
 *          no modo novo. Sem trava depois do G
 *   ⇧Z ou ⇧←  Só em tela cheia: girar o vídeo 90° para a esquerda
 *   ⇧X ou ⇧→  Só em tela cheia: girar o vídeo 90° para a direita
 *   ⇧↓     Só em tela cheia: diminuir o vídeo (100% → 90% → 80% … → 10%, de 10 em 10%), no centro
 *   ⇧↑     Só em tela cheia: aumentar o vídeo (10% → 20% → 30% … → 100%)
 *
 * Nos dois modos:
 *   ⌘⌃V    Ativar/desativar o script nesta página
 *
 * Velocidade salva (só no modo normal, desde a v0.30; antes valia também no
 * alternativo): a velocidade escolhida pelos atalhos fica guardada num
 * valor só, para todos os sites do modo normal (nada é guardado por site),
 * no armazenamento do próprio AdGuard (o navegador não o apaga e ele vale
 * também nos players embutidos), mesmo depois de fechar a aba ou o navegador,
 * até você mudar. Cada vídeo novo que começa a tocar recebe essa
 * velocidade e, se ela não for 1x, mostra um aviso (menos nos vídeos pequenos,
 * como as prévias das miniaturas do YouTube: eles recebem a velocidade, mas
 * sem aviso, e não levam o progresso fixo do V). Chave "velocidade-geral".
 * S (modo normal) volta para 1x e salva 1x.
 *
 * Pausa: pausar ou dar play não fica lembrado; cada vídeo novo começa como o
 * site quiser. A memória do mudo (⇧M, desde a v0.37) começa ligada no modo
 * alternativo e desligada no modo normal, e cada modo guarda a sua escolha.
 *
 * Mudo salvo (modo alternativo, desde a v0.11; no modo normal só com o ⇧M
 * ligado, desde a v0.37): o mudo (ligado ou desligado) escolhido com M fica
 * guardado numa escolha só, para todos os sites, como o volume da TV, que é o
 * mesmo em qualquer canal. Cada vídeo novo que começa a tocar recebe esse
 * estado. Com a memória desligada (⇧M), o M vale só para o vídeo atual, e o
 * mudo salvo não é aplicado. Só o atalho conta: o botão de mudo do próprio site
 * não muda o que está salvo. Se o navegador não deixar um vídeo começar com
 * som (bloqueio de reprodução automática), ele continua tocando sem som.
 *
 * Economia de bateria: o script só registra os ouvintes de teclado e um ouvinte
 * do início dos vídeos. Não observa a página inteira e não varre a página com
 * timers: os únicos vigias (o tamanho e o estilo do vídeo girado ou reduzido,
 * e uma conferência por segundo do vídeo do progresso fixo) só existem
 * enquanto esses recursos estão ligados. O vídeo dos atalhos é procurado
 * apenas no momento em que um atalho é usado. Teclas que não são atalhos saem
 * logo na primeira conferência, sem olhar a página. Os avisos só reescrevem o
 * que mudou (estilo, tamanho do desenho), e o progresso fixo não mede a página
 * a cada atualização do tempo.
 * Dentro de iframes (anúncios, botões de redes sociais…), as escolhas salvas só
 * são lidas quando aparece um vídeo. Com J/L (ou as setas) segurados, os pulos
 * são agrupados: o vídeo só pula de novo quando o pulo anterior terminou.
 *
 * Avisos só quando algo é ativado: Mudo, Pausado, Tela Cheia, Picture in
 * Picture e Script Ativado aparecem ao ligar; ao desligar, nada aparece, e o
 * aviso que ainda estiver na tela some na hora. Exceções, a pedido: dar play
 * (K, ou espaço no modo alternativo) mostra "Reproduzindo" (ícone de play) e
 * tirar o mudo (M) mostra "Som" (alto-falante com ondas). Velocidade, avanço,
 * retrocesso, posição e os erros continuam com aviso. Os avisos do K
 * (pausado, reproduzindo e K segurado) mostram só o ícone e a velocidade.
 *
 * Avisos na tela: visual de videogame antigo de 16 bits, com moldura em
 * degraus, uma setinha ▶ e letras de pixels desenhadas pelo próprio script
 * (nenhuma fonte é baixada). As cores são as mesmas nos temas claro e escuro do
 * sistema: fundo grafite, letras brancas e moldura cinza-clara.
 * Com a opção usarIcones, os estados e as mudanças de valor aparecem como
 * ícones de pixels: ⏩ velocidade, ↻ avanço, ↺ retrocesso, ❚❚ pausado, ⏵
 * reproduzindo, alto-falante riscado (mudo), alto-falante com ondas (som),
 * cantos (tela cheia), janelinha (Picture in Picture), botão de ligar (Script
 * Ativado), mini barra (posição), quadro (tamanho) e losango (rotação). Estados
 * levam só o ícone; valores levam ícone e valor ("⏩ 3,2x", "↻ 10 s", "◇ -90°");
 * "Tela Cheia: Padrão/Nativa" leva o ícone e a palavra. Erros mostram o ícone do
 * recurso com "!" (ou "?") e a moldura vermelha. O leitor de tela continua
 * lendo o texto por extenso.
 * Posição dos avisos (desde a v0.37, opção avisoNoVideo): ficam dentro do vídeo
 * em que você agiu, a 24 px (DISTANCIA_DO_VIDEO) da borda de cima e da borda da
 * esquerda da imagem (sem as faixas pretas do vídeo, e só a parte que está na
 * tela). Se a imagem visível for pequena (menos de 360 px de largura ou 120 px
 * de altura, como uma prévia ou um vídeo reduzido a 20%) ou se não houver vídeo
 * (como no "Script Ativado" sem vídeo), o aviso volta ao canto da janela, a
 * 40 px do topo e da esquerda, como até a v0.36. A posição é calculada quando o
 * aviso aparece; se você rolar a página com ele na tela, ele não acompanha.
 * Os avisos têm a caixa (fundo e
 * moldura), no tamanho padrão (pixels de 2 px e 40 px de altura; constante
 * ESCALA_AVISO). Em janelas muito largas (2.500 px ou mais, como um monitor
 * grande em tela cheia), o aviso fica 1,5 vez maior (pixels de 3 px), com a
 * opção avisoMaiorEmTelaGrande.
 * Progresso do V (desde a v0.31): por padrão é uma barra fina de 3 px colada
 * na borda de baixo da imagem do vídeo, como a dos Shorts do YouTube: trilho
 * grafite (#28282c, um pouco transparente) e preenchimento branco, as cores
 * dos avisos, sem cantos arredondados. Acompanha o vídeo ao rolar a página, ao
 * redimensionar a janela e em tela cheia, e fica escondida em vídeos sem
 * duração (ao vivo). No modo texto (⇧V), o progresso fica a 40 px do canto
 * superior direito, numa caixa própria, só com as letras (sem fundo e sem
 * moldura, com um contorno grafite): quanto falta ("-1:19"). Nos dois modos ele
 * continua na tela quando aparece um aviso à esquerda. A barra de pixels do
 * ⇧V (até a v0.30) saiu.
 * Os avisos ficam 1,25 s na tela; o da velocidade dobrada (K segurado) fica
 * fixo enquanto a tecla estiver pressionada e some ao soltar. Enquanto isso,
 * o progresso do V (a barra fina, ou quanto falta no modo texto) aparece e também
 * some ao soltar (se o V ou o ⇧V já estiver ligado, nada muda). Os avisos de
 * avanço, retrocesso, posição e quadro a quadro mostram só o valor ("↻ 10 s").
 *
 * Cursor em cima do vídeo (desde a v0.37, opção esconderCursorSobreVideo):
 * em qualquer vídeo, dentro ou fora da tela cheia, o cursor do mouse some
 * depois de 0,5 s parado em cima do player (o vídeo e os controles do site em
 * volta dele) e volta ao mexer o mouse. Prévias pequenas (as miniaturas que
 * tocam ao passar o mouse) não contam. O Modo Teatro deixou de esconder o
 * cursor em cima do vídeo: quem faz isso é este script.
 * Cursor em tela cheia: quando um vídeo entra em tela cheia (pelo F, pelo
 * botão do site ou de qualquer outro jeito), o cursor do mouse some na hora.
 * Mexer o mouse traz o cursor de volta; depois de 0,5 s parado (1 s até a
 * v0.36), ele some de novo. Ao sair da tela cheia, tudo volta ao normal (opção
 * esconderCursorEmTelaCheia). Vale também quando a página principal põe o
 * quadro do player (iframe) em tela cheia: dentro do quadro, o script percebe
 * que a janela passou a ter o tamanho da tela inteira.
 *
 * Players embutidos (iframes): em sites como o animepahe, o vídeo fica num
 * quadro de outro site. O script roda também dentro desses quadros, mas só age
 * quando há um vídeo neles. Clique no player antes do primeiro atalho, para o
 * teclado chegar até ele. O modo (normal ou alternativo) segue o site da aba.
 */
(function () {
  'use strict';

  /* ------------------------------------------------------------ opções */

  const OPCOES = {
    /* ----- Modo alternativo ----- */
    modoAlternativo: true, // true = nos sites de SITES_MODO_ALTERNATIVO, os atalhos mudam (Shift, setas e M; veja acima)

    /* ----- Velocidade ----- */
    lembrarVelocidade: true, // modo normal: a velocidade escolhida fica salva e vale para os próximos vídeos, num valor só para todos os sites (S volta para 1x). O modo alternativo (X e Reddit) nunca lembra a velocidade (desde a v0.30)
    avisarVelocidadeNova: true, // ao começar um vídeo novo, mostra a velocidade se ela não for 1x
    ignorarVideosPequenos: true, // vídeos pequenos (menos de 8% da janela), como as prévias que tocam ao passar o mouse numa miniatura do YouTube, não mostram o aviso de vídeo novo (velocidade, mudo) nem levam o progresso fixo do V; a velocidade e o mudo salvos continuam valendo neles, e os atalhos agem neles normalmente (false = como até a v0.7)
    fTelaCheiaDoSite: true, // F (modo normal) abre e fecha a tela cheia, no modo escolhido com ⇧F (de início, a do site); false = o F fica com o site
    esconderCursorEmTelaCheia: true, // com um vídeo em tela cheia (de qualquer jeito: F, botão do site, duplo clique), o cursor do mouse some na hora; mexer o mouse traz o cursor de volta, e ele some de novo depois de 0,5 s parado. Ao sair da tela cheia, volta ao normal (false = o cursor fica como o site quiser)
    esconderCursorSobreVideo: true, // fora da tela cheia também: o cursor some depois de 0,5 s parado em cima de qualquer vídeo (o vídeo e os controles do site em volta); mexer o mouse traz o cursor de volta. Prévias pequenas, como as miniaturas do YouTube, não contam (false = o cursor fica como o site quiser)
    setasVolume: true, // ↑ e ↓ (desde a v0.40), nos dois modos: aumentam e diminuem o volume de 10 em 10% ("Volume: 70%"), com as mesmas regras do espaço e das setas laterais (vídeo grande na tela e foco fora de botões, campos e barras; no MEGA ficam com o site). O volume fica lembrado, um só para todos os sites, e cada vídeo novo começa nele (false = as setas ficam com o site)
    setasPulam10s: true, // modo normal: ← e → voltam e avançam 10 s (segurar repete), como o espaço, só com um vídeo grande na tela e sem o foco num botão, link, campo, barra ou outro controle da página; senão, seguem para o site (false = as setas ficam sempre com o site). No modo alternativo, as setas já faziam isso
    avisoNoVideo: true, // os avisos aparecem dentro do vídeo em que você agiu, a 24 px do canto superior esquerdo da imagem; sem vídeo, ou com a imagem pequena, ficam a 40 px do canto da janela (false = sempre a 40 px do canto da janela, como até a v0.36)
    legendasEmTelaCheiaNativa: true, // na tela cheia nativa só com a imagem (sem os controles), as legendas que o próprio site desenha por cima do vídeo (YouTube, video.js, Plyr, JW Player, Shaka) continuam visíveis; antes da v0.18 elas sumiam junto com os controles (false = somem, como na v0.17)
    espacoPausa: true, // modo normal: o espaço também reproduz/pausa (e, segurado, dobra a velocidade), como o K, só com um vídeo grande na tela e sem o foco num botão, link, campo de texto ou outro controle (onde o espaço é do próprio controle); senão, segue para o site e rola a página (false = só o K). No modo alternativo, o espaço já fazia isso
    kTiraMudo: true, // modo normal: quando o K (ou o espaço) dá play, o vídeo sempre começa com som: tira o mudo (pelo botão do próprio player, se houver) e, com o volume em zero, volta a 50%; o aviso fica "Reproduzindo · Som". Pausar não mexe no som. No modo alternativo (X e Reddit) vale o mudo salvo (false = o K não mexe no som, como até a v0.27)
    segurarKDobra: true, // segurar K (espaço no modo alternativo) dobra a velocidade atual até soltar (1,5x vira 3x; no máximo 16x); com isso, o toque rápido age ao soltar a tecla
    usarIcones: true, // true = avisos de estado e de valor com ícones de pixels ("⏩ 3,2x", "↻ 10 s", ❚❚ no lugar de "Pausado"); erros e posição continuam em texto (false = tudo em texto, como antes)
    avisoMaiorEmTelaGrande: true, // true = em janelas com 2.500 px de largura ou mais, o aviso fica 1,5 vez maior (pixels de 3 px), para não ficar pequeno em monitores grandes
    progressoFixo: true, // V (nos dois modos) mostra o progresso do vídeo, que fica na tela até apertar a tecla de novo: uma barra fina embaixo do vídeo (padrão) ou, com ⇧V, quanto falta em texto no canto
    progressoDoVAoSegurarK: true, // enquanto K (o espaço no modo alternativo) fica segurado, o progresso do V (no modo escolhido com ⇧V: barra fina ou texto) aparece e some ao soltar; se o V ou o ⇧V já estiver ligado, nada muda

    /* ----- Avanço e retrocesso ----- */
    telaCheiaReduzida: true, // só em tela cheia: ⇧↓ diminui o vídeo um degrau (100% → 90% → 80% … → 10% do tamanho da tela, de 10 em 10%, no centro, como o Modo Teatro; "Tamanho: 80%" etc.) e ⇧↑ aumenta um degrau (até "Tamanho: 100%"; da v0.37 à v0.40 as duas teclas estiveram trocadas); no último degrau, só repete o aviso; ao sair da tela cheia, volta ao normal sozinho. Fora da tela cheia, as teclas seguem para o site
    lembrarTamanho: true, // com telaCheiaReduzida: o tamanho escolhido com ⇧↑ e ⇧↓ fica salvo (um só, para todos os sites e nos dois modos) e o próximo vídeo que entrar em tela cheia já abre nele, com o aviso "Tamanho: 80%" (false = cada tela cheia começa em 100%, como até a v0.26)
    girarVideo: true, // só em tela cheia (fora dela, as teclas seguem para o site): Z e X (⇧Z e ⇧X no modo alternativo), ou ⇧← e ⇧→ nos dois modos, giram o vídeo atual 90° para a esquerda e para a direita, dando a volta inteira (desde a v0.29: -90°, 0°, 90° e 180°, de cabeça para baixo); aviso "Rotação: -90°", "Rotação: 0°", "Rotação: 90°" ou "Rotação: 180°"; a imagem girada preenche o player (ou a tela, em tela cheia) até as bordas, sem cortar; um vídeo novo começa normal
    quadroAQuadro: true, // ⇧J e ⇧L voltam e avançam um quadro (pausam o vídeo; segurar repete); para saber o tamanho do quadro, o script observa os primeiros quadros de cada vídeo novo (se não der, usa 30 quadros por segundo)
    repetirTrecho: true, // ⇧R (desde a v0.39): 1º toque marca o início do trecho, 2º marca o fim e o vídeo passa a repetir esse trecho, 3º desliga ("Início do Trecho: 1:20", "Repetindo: 1:20 - 1:45"); um vídeo novo desliga
    capturarQuadro: true, // ⇧C (desde a v0.39): salva o quadro atual como imagem PNG nos downloads, no tamanho original do vídeo ("Quadro Capturado"; vídeos protegidos ou de outro site sem permissão: "Captura Indisponível")
    zoomEmTelaCheia: true, // ⇧+ e ⇧- (desde a v0.39), só em tela cheia: aproximam (125%, 150%, 200%, 300%, 400%) e afastam o vídeo ("Zoom: 150%"); com zoom, arrastar com o mouse mostra outra parte; volta a 100% ao sair da tela cheia

    /* ----- Mudo ----- */

    /* ----- Players embutidos ----- */
    rodarEmIframes: true, // true = funciona também nos players que ficam dentro de iframes de outros sites

    /* ----- Avançado ----- */
    diagnostico: false // true = mostra mensagens no console
  };

  /* Sites que usam o modo alternativo (vale também para os subdomínios) */
  const SITES_MODO_ALTERNATIVO = ['x.com', 'reddit.com'];

  /*
   * Sites onde as setas ← e → ficam sempre com o player do site, no modo normal
   * (desde a v0.37; o MEGA usa as setas no visualizador dele). Vale também para os
   * subdomínios. Para o script não pegar as setas em mais algum site (ele já
   * não as pega com o foco num botão, campo ou barra), acrescente o site aqui.
   */
  const SITES_COM_SETAS_PROPRIAS = ['mega.nz'];

  /* Sites cujo player fica dentro de shadow DOM: os vídeos são procurados lá também */
  const SITES_COM_SHADOW = ['reddit.com'];

  const log = (...args) => { if (OPCOES.diagnostico) console.log('[Controle de Vídeo]', ...args); };

  /* Dentro de um iframe (player embutido), só roda se a opção estiver ligada */
  const EM_IFRAME = window.top !== window.self;
  if (EM_IFRAME && !OPCOES.rodarEmIframes) return;

  /*
   * Site da aba (a página principal). Dentro de um iframe de outro site, o
   * navegador não deixa ler o endereço da página principal, mas informa a
   * origem dela (location.ancestorOrigins, no Safari e no Brave).
   */
  function hostDaAba () {
    if (!EM_IFRAME) return location.hostname;
    try { return window.top.location.hostname; } catch (err) { /* outro site */ }
    try {
      const origens = location.ancestorOrigins;
      if (origens && origens.length) return new URL(origens[origens.length - 1]).hostname;
    } catch (err) { /* sem a informação */ }
    try {
      if (document.referrer) return new URL(document.referrer).hostname;
    } catch (err) { /* sem a informação */ }
    return location.hostname;
  }

  const host = location.hostname.toLowerCase(); /* site deste quadro (o do player) */
  const hostAba = (hostDaAba() || host).toLowerCase(); /* site da aba */
  const naLista = (h, lista) => lista.some((item) => h === item || h.endsWith('.' + item));
  const noSite = (lista) => naLista(host, lista);
  const naAba = (lista) => naLista(hostAba, lista);

  /* O modo segue o site da aba: um vídeo do YouTube embutido no Reddit usa o modo alternativo */
  const MODO_ALT = OPCOES.modoAlternativo && naAba(SITES_MODO_ALTERNATIVO);
  /* A velocidade é lembrada só no modo normal (desde a v0.30; antes, também no alternativo). O modo alternativo não lê, não grava nem aplica a velocidade salva */
  const LEMBRAR_VELOCIDADE = OPCOES.lembrarVelocidade && !MODO_ALT;
  /*
   * Memória do mudo: sempre ligada no modo alternativo (desde a v0.30, sem
   * opção para desligar) e nunca no modo normal (desde a v0.11). A escolha
   * que o ⇧M gravava até a v0.9 (chave "lembrar-mudo") fica no armazenamento,
   * mas é ignorada.
   */
  let lembrarMudoAtivo = MODO_ALT; /* ⇧M liga e desliga (desde a v0.37); de início, ligado só no modo alternativo */
  const IS_YOUTUBE = noSite(['youtube.com']);
  const IS_MEGA = noSite(['mega.nz']);
  const BUSCAR_SHADOW = noSite(SITES_COM_SHADOW);

  const RATE_STEP = MODO_ALT ? 0.25 : 0.2; /* o modo alternativo anda de 0,25x em 0,25x (desde a v0.30) */
  const RATE_MIN = MODO_ALT ? 0.25 : 0.2;
  const RATE_MAX = 16;
  const RATE_PRESET = 1.8;
  const FATOR_SEGURAR = 2; /* Enquanto K fica pressionado, a velocidade atual é multiplicada por este número */
  const TEMPO_SEGURAR = 300; /* A partir de quantos ms o toque no K conta como segurar */
  const SEEK_STEP = 10;
  const TIP_DURATION = 1250; /* Tempo do aviso na tela, em ms (1,25 s) */
  /* A busca no shadow DOM percorre a página inteira: o resultado vale por 1 s */
  const SHADOW_RETRY = 1000;
  /* Volume usado ao tirar o mudo de um vídeo que estava com volume zero (0 a 1) */
  const MUTE_RESTORE_VOLUME = 0.5;

  /*
   * Escolhas salvas do site da aba (velocidade e mudo), que continuam depois de
   * fechar a aba ou o navegador. Ficam no armazenamento do próprio AdGuard
   * (GM_getValue / GM_setValue): o Safari e o Brave isolam e às vezes apagam o
   * armazenamento dos players embutidos, mas não esse. Uma cópia fica também no
   * localStorage do site, que responde na hora quando a página abre (o AdGuard
   * pode responder com atraso) e serve de reserva se faltarem as funções GM_.
   */
  const temGM = typeof GM_getValue === 'function' && typeof GM_setValue === 'function';

  /*
   * Lê um valor do AdGuard. Se a resposta vier depois (de forma assíncrona),
   * devolve null agora e entrega o valor a aoChegar quando ele chegar.
   */
  function lerGM (chave, aoChegar) {
    if (!temGM) return null;
    try {
      const r = GM_getValue(chave, null);
      if (r && typeof r.then === 'function') {
        r.then((valor) => { if (valor !== null && valor !== undefined) aoChegar(valor); },
          (err) => log('não consegui ler o armazenamento do AdGuard', err));
        return null;
      }
      return r;
    } catch (err) {
      log('não consegui ler o armazenamento do AdGuard', err);
      return null;
    }
  }

  /* Lê do AdGuard; sem resposta na hora, usa o localStorage */
  function lerSalvo (chaveGM, chaveLocal, aoChegar) {
    let bruto = lerGM(chaveGM, aoChegar);
    if (bruto === null || bruto === undefined) {
      try { bruto = localStorage.getItem(chaveLocal); } catch (err) { /* sem armazenamento */ }
    }
    return bruto;
  }

  /*
   * Grava no AdGuard e também no localStorage: o localStorage responde na hora
   * quando a página abre, e o AdGuard pode responder com atraso (no Safari).
   */
  function gravarSalvo (chaveGM, chaveLocal, valor) {
    if (temGM) {
      try {
        const r = GM_setValue(chaveGM, valor);
        if (r && typeof r.catch === 'function') r.catch((err) => log('não consegui gravar no armazenamento do AdGuard', err));
      } catch (err) { log('não consegui gravar no armazenamento do AdGuard', err); }
    }
    try { localStorage.setItem(chaveLocal, valor); } catch (err) { /* ignora */ }
  }

  /* Velocidade salva: 1 quando não há nada salvo */
  /* Uma velocidade só, para todos os sites e nos dois modos (nenhum registro por site) */
  const CHAVE_VELOCIDADE = 'controle-de-video:velocidade-geral';
  const CHAVE_GM = 'velocidade-geral';
  const lerNumero = (bruto) => { const v = parseFloat(bruto); return v > 0 ? v : 1; };
  let velocidadeMudou = false; /* true depois de um atalho: a leitura atrasada não sobrescreve */
  let velocidadeSalva = 1;

  /*
   * Mudo salvo, um só para todos os sites (chave sem o site no AdGuard), com
   * cópia no localStorage do site da aba (chave nova, para não usar o mudo por
   * site guardado até a v5.86).
   * true = mudo ligado, false = som ligado, null = nada salvo (o script não mexe).
   */
  const CHAVE_MUDO = 'controle-de-video:mudo-geral';
  const CHAVE_GM_MUDO = 'mudo';
  const lerMudo = (bruto) => (bruto === '1' ? true : bruto === '0' ? false : null);
  let mudoMudou = false;
  let mudoSalvo = null;

  /*
   * ⇧M: lembrar ou não o mudo (desde a v0.37). A escolha fica salva, uma para
   * cada modo (normal e alternativo), no AdGuard, com cópia no localStorage do
   * site. Sem nada salvo: ligado no modo alternativo, desligado no normal.
   */
  const CHAVE_LEMBRAR_MUDO = 'controle-de-video:lembrar-mudo-' + (MODO_ALT ? 'alt' : 'normal');
  const CHAVE_GM_LEMBRAR_MUDO = 'lembrar-mudo-' + (MODO_ALT ? 'alt' : 'normal');
  const lerLembrarMudo = (bruto) => (bruto === '1' ? true : bruto === '0' ? false : MODO_ALT);
  let lembrarMudoMudou = false; /* true depois do ⇧M: a leitura atrasada não sobrescreve */

  function alternarLembrarMudo (media) {
    lembrarMudoAtivo = !lembrarMudoAtivo;
    lembrarMudoMudou = true;
    gravarSalvo(CHAVE_GM_LEMBRAR_MUDO, CHAVE_LEMBRAR_MUDO, lembrarMudoAtivo ? '1' : '0');
    if (lembrarMudoAtivo) salvarMudo(isSilent(media)); /* ao ligar, o mudo do vídeo atual já fica guardado */
    showTip('Lembrar Mudo: ' + (lembrarMudoAtivo ? 'Sim' : 'Não'));
    log('lembrar o mudo:', lembrarMudoAtivo);
  }

  function salvarMudo (mudo) {
    if (!lembrarMudoAtivo) return;
    mudoSalvo = mudo;
    mudoMudou = true;
    gravarSalvo(CHAVE_GM_MUDO, CHAVE_MUDO, mudo ? '1' : '0');
  }

  /*
   * Volume salvo (↑ e ↓, desde a v0.40): um só para todos os sites e os dois
   * modos (chave sem o site no AdGuard; a cópia no localStorage é do site da
   * aba). null = nada salvo (o script não mexe no volume). Só o volume (0 a 1):
   * o mudo continua sendo do M e da memória do ⇧M.
   */
  const CHAVE_VOLUME = 'controle-de-video:volume';
  const CHAVE_GM_VOLUME = 'volume';
  const lerVolume = (bruto) => { const n = parseFloat(bruto); return n >= 0 && n <= 1 ? Math.round(n * 10) / 10 : null; };
  let volumeSalvo = null;
  let volumeMudou = false; /* true depois de um ↑ ou ↓: a leitura atrasada não sobrescreve */

  function salvarVolume (vol) {
    if (!OPCOES.setasVolume) return;
    volumeSalvo = Math.round(vol * 10) / 10;
    volumeMudou = true;
    gravarSalvo(CHAVE_GM_VOLUME, CHAVE_VOLUME, String(volumeSalvo));
  }

  /*
   * Progresso fixo (V) ligado ou desligado, para todos os sites (chave sem o
   * site no AdGuard); a cópia no localStorage é do site da aba.
   */
  const CHAVE_PROGRESSO = 'controle-de-video:progresso-fixo';
  const CHAVE_GM_PROGRESSO = 'progresso-fixo';
  let progressoLigado = false; /* o V está ligado (mesmo em pausa, sem vídeo) */
  let progressoLigadoMudou = false; /* true depois do V: a leitura atrasada não sobrescreve */
  /* Modo do progresso: false = barra fina embaixo do vídeo (V), true = quanto falta, em texto, no canto (⇧V); também lembrado para todos os sites */
  /* Desde a v0.31: false = barra fina embaixo do vídeo (padrão), true = quanto falta no canto. Chaves novas: a escolha antiga (texto ou barra de pixels) não vale mais */
  const CHAVE_PROGRESSO_TEXTO = 'controle-de-video:progresso-texto';
  const CHAVE_GM_PROGRESSO_TEXTO = 'progresso-texto';
  let progressoComTexto = false;

  /*
   * Modo da tela cheia do F, escolhido com ⇧F: 'site' (padrão) ou 'nativa'.
   * Vale para todos os sites (chave sem o site no AdGuard); a cópia no
   * localStorage é do site da aba.
   */
  const CHAVE_MODO_TELA_CHEIA = 'controle-de-video:modo-tela-cheia';
  const CHAVE_GM_MODO_TELA_CHEIA = 'modo-tela-cheia';
  let modoTelaCheia = 'site';
  let modoTelaCheiaMudou = false;
  const lerModoTelaCheia = (bruto) => (bruto === 'nativa' ? 'nativa' : 'site');

  function salvarModoTelaCheia () {
    modoTelaCheiaMudou = true;
    gravarSalvo(CHAVE_GM_MODO_TELA_CHEIA, CHAVE_MODO_TELA_CHEIA, modoTelaCheia);
  }

  /*
   * Tamanho da tela cheia (⇧↑ e ⇧↓), salvo desde a v0.27: um só para todos os
   * sites e nos dois modos (chave sem o site no AdGuard; a cópia no
   * localStorage é do site da aba). 1 = tamanho normal (nada a fazer).
   * É lido de novo a cada entrada na tela cheia, para valer também o tamanho
   * escolhido em outra aba ou em outro site depois que esta página abriu.
   */
  const TAMANHOS = [1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1]; /* desde a v0.39 vai até 10%, como o Modo Teatro;  degraus do ⇧↑ (do maior para o menor), de 10 em 10% desde a v0.32 (antes, de 20 em 20%); o mínimo continua 20% */
  const CHAVE_TAMANHO = 'controle-de-video:tamanho-tela-cheia';
  const CHAVE_GM_TAMANHO = 'tamanho-tela-cheia';
  const LEMBRAR_TAMANHO = OPCOES.telaCheiaReduzida && OPCOES.lembrarTamanho;
  const lerTamanho = (bruto) => { const n = parseFloat(bruto); return TAMANHOS.includes(n) ? n : 1; };
  let tamanhoSalvo = 1;
  let trocasDoTamanho = 0; /* conta os ⇧↑ e ⇧↓: uma resposta lenta do AdGuard, pedida antes, não desfaz a troca */

  function lerTamanhoSalvo () {
    if (!LEMBRAR_TAMANHO) return;
    const trocasAoPedir = trocasDoTamanho;
    tamanhoSalvo = lerTamanho(lerSalvo(CHAVE_GM_TAMANHO, CHAVE_TAMANHO, (valor) => {
      if (trocasDoTamanho !== trocasAoPedir) return;
      const n = lerTamanho(valor);
      if (n === tamanhoSalvo) return;
      tamanhoSalvo = n;
      try { localStorage.setItem(CHAVE_TAMANHO, String(n)); } catch (err) { /* sem cópia neste site */ }
      aplicarTamanhoSalvo();
    }));
  }

  function salvarTamanho (fator) {
    if (!LEMBRAR_TAMANHO) return;
    trocasDoTamanho++;
    tamanhoSalvo = fator;
    gravarSalvo(CHAVE_GM_TAMANHO, CHAVE_TAMANHO, String(fator));
  }

  /*
   * Lê as escolhas salvas uma vez só. Na página principal, logo ao carregar;
   * dentro de iframes (anúncios, botões de redes sociais…), só quando aparece
   * um vídeo ou um atalho é usado, para os quadros sem vídeo não consultarem o
   * armazenamento a cada página. Se a resposta do AdGuard chegar com atraso, o
   * valor é aplicado também aos vídeos que já começaram a tocar.
   */
  let salvosLidos = false;

  function carregarSalvos () {
    if (salvosLidos) return;
    salvosLidos = true;
    if (LEMBRAR_VELOCIDADE) {
      velocidadeSalva = lerNumero(lerSalvo(CHAVE_GM, CHAVE_VELOCIDADE, (valor) => {
        if (velocidadeMudou) return;
        const antes = velocidadeSalva;
        velocidadeSalva = lerNumero(valor);
        if (Math.abs(antes - velocidadeSalva) > 0.01) reaplicarSalvos(antes, undefined);
      }));
    }
    /* Lembrar o mudo (⇧M) e o mudo salvo */
    {
      lembrarMudoAtivo = lerLembrarMudo(lerSalvo(CHAVE_GM_LEMBRAR_MUDO, CHAVE_LEMBRAR_MUDO, (valor) => {
        if (!lembrarMudoMudou) lembrarMudoAtivo = lerLembrarMudo(valor);
      }));
      mudoSalvo = lerMudo(lerSalvo(CHAVE_GM_MUDO, CHAVE_MUDO, (valor) => {
        if (mudoMudou) return;
        const antes = mudoSalvo;
        mudoSalvo = lerMudo(valor);
        if (antes !== mudoSalvo) reaplicarSalvos(undefined, antes);
      }));
    }
    if (OPCOES.setasVolume) {
      volumeSalvo = lerVolume(lerSalvo(CHAVE_GM_VOLUME, CHAVE_VOLUME, (valor) => {
        if (volumeMudou) return;
        const antes = volumeSalvo;
        volumeSalvo = lerVolume(valor);
        if (volumeSalvo !== null && volumeSalvo !== antes) reaplicarVolume(antes);
      }));
    }
    if (OPCOES.progressoFixo) lerProgressoLigado();
    lerTamanhoSalvo();
    if (!MODO_ALT) {
      modoTelaCheia = lerModoTelaCheia(lerSalvo(CHAVE_GM_MODO_TELA_CHEIA, CHAVE_MODO_TELA_CHEIA, (valor) => {
        if (!modoTelaCheiaMudou) modoTelaCheia = lerModoTelaCheia(valor);
      }));
    }
  }
  if (!EM_IFRAME) carregarSalvos();

  let enabled = true;
  let lastMedia = null;
  let shadowVideos = [];
  let shadowAt = -Infinity;
  /* Velocidade anterior ao 1,8x, guardada só na memória e por vídeo */
  const prevRates = new WeakMap();

  /* ------------------------------------------------------------ utilidades */

  const formatRate = (rate) => String(Math.round(rate * 100) / 100).replace('.', ',') + 'x';
  const roundRate = (rate) => Math.min(RATE_MAX, Math.max(RATE_MIN, Math.round(rate * 10) / 10));
  /* Modo alternativo: o próximo múltiplo de 0,25x na direção escolhida (de 1,8x, > vai para 2x e < vai para 1,75x) */
  const proximaVelocidadeAlt = (rate, direction) => {
    const n = rate / RATE_STEP;
    const alvo = direction > 0 ? Math.floor(n + 0.001) + 1 : Math.ceil(n - 0.001) - 1;
    return Math.min(RATE_MAX, Math.max(RATE_MIN, Math.round(alvo * RATE_STEP * 100) / 100));
  };

  /*
   * Campos que não são de texto (barra de progresso, caixa de marcar, botão…):
   * as letras e os números continuam sendo atalhos; só o espaço, o Enter e as
   * setas ficam com o campo, que é para o que elas servem nele.
   */
  const TIPOS_SEM_TEXTO = /^(range|checkbox|radio|button|submit|reset|color|file|image)$/;
  const TECLAS_DO_CAMPO = /^(Space|Enter|NumpadEnter|Arrow|Home$|End$|Page)/;

  /* true = a tecla é do campo em foco (digitação), não do script */
  function isEditable (el, code) {
    if (!el || el.nodeType !== 1) return false;
    if (el.isContentEditable) return true;
    const tag = el.tagName;
    if (tag === 'INPUT') {
      if (TIPOS_SEM_TEXTO.test(String(el.type).toLowerCase())) return TECLAS_DO_CAMPO.test(code || '');
      return true;
    }
    if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
    return el.getAttribute('role') === 'textbox';
  }

  function fullscreenElement () {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }

  /*
   * Tela cheia para o tamanho (⇧↑ e ⇧↓) e o giro (Z e X): a tela cheia deste
   * documento ou, dentro de um quadro (iframe) que a página principal pôs em
   * tela cheia (document.fullscreenElement fica vazio), o quadro que ocupa a
   * tela inteira (veja quadroEmTelaCheia). Desde a v0.33; antes, players
   * embutidos que entram em tela cheia por fora, como o do reanime.cz, não
   * aceitavam essas teclas.
   */
  function telaCheiaAtual () {
    return fullscreenElement() || quadroEmTelaCheia();
  }

  function visibleArea (el) {
    const r = el.getBoundingClientRect();
    const w = Math.min(r.right, window.innerWidth) - Math.max(r.left, 0);
    const h = Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0);
    return w > 0 && h > 0 ? w * h : 0;
  }

  const isPlaying = (m) => !m.paused && !m.ended;

  function fullArea (el) {
    const r = el.getBoundingClientRect();
    return r.width * r.height;
  }

  function isInPip (v) {
    return document.pictureInPictureElement === v || v.webkitPresentationMode === 'picture-in-picture';
  }

  /* Vídeos dentro de shadow DOM aberto, inclusive um dentro do outro */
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

  /*
   * Vídeos da página. O shadow DOM só é varrido quando não há vídeo comum ou
   * nos sites de SITES_COM_SHADOW, e o resultado vale por 1 s (evita varrer a
   * página a cada repetição de tecla).
   */
  function findVideos () {
    const list = Array.from(document.getElementsByTagName('video'));
    if (BUSCAR_SHADOW || !list.length) {
      const now = Date.now();
      if (now - shadowAt >= SHADOW_RETRY || shadowVideos.some((v) => !v.isConnected)) {
        shadowVideos = findInShadowRoots('video');
        shadowAt = now;
      }
      for (const v of shadowVideos) if (!list.includes(v)) list.push(v);
    }
    if (lastMedia && lastMedia.isConnected && !list.includes(lastMedia)) {
      list.push(lastMedia);
    }
    return list;
  }

  /* ------------------------------------------------------------ MEGA */

  /*
   * No MEGA, o script age só no vídeo do visualizador (nunca no vídeo de
   * anúncio) e usa os botões do próprio player para reproduzir, pausar, tirar
   * o som e mudar a velocidade, para os ícones do MEGA ficarem certos.
   */
  const MEGA_SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 3];

  function megaViewer () {
    return document.querySelector('.media-viewer-container:not(.hidden)');
  }

  function megaVideoPrincipal (v) {
    return v instanceof HTMLVideoElement &&
      !!v.closest('.media-viewer') &&
      !v.closest('.vad') &&            /* durante o anúncio de vídeo */
      v.style.zIndex !== '9';          /* o próprio vídeo do anúncio */
  }

  function megaMedia () {
    const viewer = megaViewer();
    if (!viewer || !viewer.classList.contains('video')) return null;
    const v = Array.from(viewer.querySelectorAll('video')).find(megaVideoPrincipal);
    return v && !v.classList.contains('hidden') ? v : null;
  }

  /* Antes do primeiro play, o MEGA mostra só o botão grande e esconde os controles */
  function megaIniciado () {
    const viewer = megaViewer();
    const controles = viewer && viewer.querySelector('.video-controls');
    return !!controles && !controles.classList.contains('hidden');
  }

  function megaBotao (seletor) {
    const viewer = megaViewer();
    const btn = viewer && viewer.querySelector(seletor);
    return btn && !btn.classList.contains('hidden') && !btn.hasAttribute('disabled') ? btn : null;
  }

  /* Dados do arquivo (duração) guardados pelo MEGA */
  function megaDados () {
    try {
      const id = window.slideshowid;
      const n = id && window.M && window.M.getNodeByHandle(String(id).slice(-8));
      const data = n && typeof window.MediaAttribute === 'function' ? window.MediaAttribute(n).data : null;
      return data || {};
    } catch (err) {
      return {};
    }
  }

  /* Usa os botões + e − do player do MEGA para o ícone de velocidade ficar certo */
  function megaSetSpeed (v, rate) {
    const root = v.closest('.media-viewer-container') || v.closest('.media-viewer') || document;
    const slider = root.querySelector('.speed-slider') || document.querySelector('.playback-speed .speed-slider');
    if (slider) {
      const valueEl = slider.querySelector('.value');
      const current = parseFloat(valueEl && valueEl.textContent) || v.playbackRate || 1;
      const from = MEGA_SPEEDS.indexOf(current);
      const to = MEGA_SPEEDS.indexOf(rate);
      const btn = slider.querySelector(to > from ? '.plus' : '.minus');
      if (from >= 0 && to >= 0 && btn) {
        for (let i = 0; i < Math.abs(to - from); i++) btn.click();
        return;
      }
    }
    v.playbackRate = rate;
  }

  /* ------------------------------------------------------------ escolha do vídeo */

  /*
   * Ordem de preferência:
   * 1. vídeo em Picture in Picture ou em tela cheia;
   * 2. vídeo tocando: o último usado; senão o de maior área visível (mesmo fora da tela,
   *    por exemplo quando você rola até os comentários do YouTube);
   * 3. último vídeo usado, se estiver visível;
   * 4. vídeo visível de maior área;
   * 5. último vídeo usado, mesmo fora da tela;
   * 6. maior vídeo com tamanho na página.
   */
  function getMedia () {
    if (IS_MEGA) return megaMedia();

    const videos = findVideos();

    const pip = videos.find(isInPip);
    if (pip) return pip;

    const fs = fullscreenElement();
    if (fs) {
      if (fs.tagName === 'VIDEO') return fs;
      const inside = videos.filter((v) => fs.contains(v));
      if (inside.length) return pickLargest(inside);
      /* Player embutido em tela cheia: o vídeo está no iframe; não age num vídeo escondido atrás dele */
      if (fs.tagName === 'IFRAME') return null;
    }

    const playing = videos.filter(isPlaying);
    if (playing.length) {
      return playing.includes(lastMedia) ? lastMedia : pickLargest(playing);
    }

    const visible = videos.filter((v) => visibleArea(v) > 0);
    if (lastMedia && visible.includes(lastMedia)) return lastMedia;
    if (visible.length) return pickLargest(visible);
    if (lastMedia && lastMedia.isConnected) return lastMedia;

    const sized = videos.filter((v) => fullArea(v) > 0);
    return sized.length ? pickLargest(sized) : null;
  }

  /* Maior área visível; em empate (por exemplo, todos fora da tela), maior tamanho */
  /*
   * Vídeo pequeno: a parte visível ocupa menos de 8% da janela (as prévias das
   * miniaturas do YouTube ficam com uns 5% ou 6%; um vídeo num feed, com 11% ou
   * mais). Em tela cheia ou no Picture in Picture, nunca é pequeno. Dentro de
   * um player embutido, a "janela" é a área do player.
   */
  const AREA_VIDEO_PEQUENO = 0.08;
  function videoPequeno (v) {
    if (!OPCOES.ignorarVideosPequenos) return false;
    if (fullscreenElement() === v || isInPip(v)) return false;
    return visibleArea(v) < window.innerWidth * window.innerHeight * AREA_VIDEO_PEQUENO;
  }

  function pickLargest (list) {
    let best = null;
    let bestVisible = -1;
    let bestFull = -1;
    for (const v of list) {
      const vis = visibleArea(v);
      const full = fullArea(v);
      if (vis > bestVisible || (vis === bestVisible && full > bestFull)) {
        best = v;
        bestVisible = vis;
        bestFull = full;
      }
    }
    return best;
  }

  /* ------------------------------------------------------------ avisos na tela */

  /*
   * Um só aviso, criado uma vez e reaproveitado, a 40 px do topo e 40 px da
   * esquerda da janela (também em tela grande), contando do canto superior
   * esquerdo da moldura. O progresso do V e do ⇧V fica no canto superior
   * direito, a 40 px do topo e da direita. Em pixels fixos, e não em porcentagem, para ficar
   * sempre à mesma distância do canto, em qualquer tamanho de janela.
   * Visual de videogame antigo (16 bits): moldura em degraus, setinha ▶ e
   * letras de pixels desenhadas pelo próprio script num canvas (um "quadro de
   * desenho" da página), sem baixar fonte nenhuma. O alfabeto só é montado no
   * primeiro aviso, e um aviso igual ao anterior não é desenhado de novo. Se o
   * texto tiver um caractere fora do alfabeto de pixels, ou não couber na
   * tela, o aviso usa a fonte monoespaçada do sistema, com a mesma moldura.
   * Estilo inline, para funcionar também dentro do player em tela cheia. Com o
   * próprio vídeo ou um player embutido (iframe) em tela cheia, o aviso entra na
   * camada de cima da página (popover), a única que aparece sobre eles; nos
 * outros casos, vai para dentro do elemento em tela cheia (ou do shadow DOM
 * dele, quando houver). Altura fixa de 40px (48px com a moldura). Com a
 * página invertida (como pelo Modo Escuro), o aviso recebe o filtro inverso,
 * para manter as cores certas. As cores
   * são as mesmas nos temas claro e escuro (tema único).
   */
  /*
   * Tamanho do aviso: o padrão dos outros scripts (40px de altura e pixels de
   * 2 px). Janela muito larga (monitor grande em tela cheia): 1,5 vez.
   * ESCALA_AVISO aumenta todos os avisos por igual (1,25 = pixels de 2,5 px,
   * nítidos só em telas Retina; 1 = o padrão dos outros scripts).
   */
  const LARGURA_GRANDE = 2500;
  const ESCALA_AVISO = 1; /* a v0.19 e a v0.20 usaram 1,25; voltou a 1 na v0.21 */
  const fatorAviso = () => (OPCOES.avisoMaiorEmTelaGrande && window.innerWidth >= LARGURA_GRANDE ? 1.5 : ESCALA_AVISO);
  /* f = 1: 40px de altura (48px com a moldura de 4px); f = 1,5: 60px (72px com a moldura) */
  const DISTANCIA_DO_CANTO = 40; /* px do topo e da esquerda da janela até a moldura, em todos os avisos (também em tela grande) */
  /*
   * Avisos dentro do vídeo (desde a v0.37): px do topo e da esquerda da imagem
   * do vídeo até a moldura. 24 px: perto o bastante do canto para parecer
   * parte do vídeo e longe o bastante para a moldura (4 px) e o título que
   * muitos players põem no topo não se encostarem. Vale também em tela grande.
   */
  const DISTANCIA_DO_VIDEO = 24;
  const LARGURA_MINIMA_NO_VIDEO = 360; /* a imagem visível precisa ter pelo menos isto de largura (× fator do aviso) e a altura abaixo; senão, o aviso fica no canto da janela */
  const ALTURA_MINIMA_NO_VIDEO = 120;
  /* topo e larguraMax (opcionais): o aviso dentro do vídeo; sem eles, a distância do canto vale para o topo e para o lado */
  const estiloAviso = (f, distancia, direita, topo, larguraMax) => 'all:initial;position:fixed;top:' + (topo === undefined ? distancia : topo) + 'px;' + (direita ? 'right:' : 'left:') + distancia + 'px;margin:' + 4 * f + 'px;' +
    'z-index:2147483647;display:flex;align-items:center;gap:16px;box-sizing:border-box;height:' + 40 * f + 'px;max-width:' + (larguraMax ? larguraMax + 'px' : 'calc(90vw - ' + 8 * f + 'px)') + ';' +
    'padding:' + 7 * f + 'px ' + 14 * f + 'px ' + 9 * f + 'px;border-radius:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;' +
    'font:600 ' + 14 * f + 'px/' + 24 * f + 'px ui-monospace,Menlo,monospace;pointer-events:none;';
  /* Moldura em degraus: quatro sombras sem desfoque, uma de cada lado, deixam os cantos recortados */
  const moldura = (cor, l) => 'box-shadow:0 -' + l + 'px 0 0 ' + cor + ',0 ' + l + 'px 0 0 ' + cor + ',-' + l + 'px 0 0 0 ' + cor + ',' + l + 'px 0 0 0 ' + cor + ';';
  /* Tema único dos avisos (desde 14/12/2026): fundo grafite, letras brancas e moldura cinza-clara,
   * iguais no tema claro e no escuro do sistema. O aviso fica sobre o vídeo ou a página, que podem ser
   * claros ou escuros em qualquer tema: o fundo escuro destaca o aviso nas cenas claras, e a moldura
   * clara, nas escuras. */
  const CORES_AVISO = { fundo: '#28282c', texto: '#ffffff', moldura: '#9a9a9a', erro: '#e5484d' }; /* erro: moldura dos avisos de erro */
  /* Texto escondido para leitores de tela quando o aviso é desenhado em pixels */
  const LEGENDA_OCULTA = 'all:initial;position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;pointer-events:none;';
  const LEGENDA_VISIVEL = 'all:initial;display:block;min-width:0;font:inherit;color:inherit;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none;';
  const SETINHA = '▶ ';

  /*
   * Texto desenhado no aviso: com usarIcones, cada parte (separada por " · ")
   * que tem ícone vira o ícone; as outras ficam como estão. A setinha só
   * aparece quando o aviso começa com texto. O texto original continua sendo o
   * nome do aviso e o que o leitor de tela lê.
   */
  const ICONE_DO_ESTADO = { 'Mudo': '🔇', 'Som': '🔊', 'Pausado': '⏸', 'Reproduzindo': '⏵', 'Tela Cheia': '⛶', 'Picture in Picture': '⧉', 'Script Ativado': '⏻' };
  const ICONE_DO_VALOR = [['Velocidade: ', '⏩ '], ['Avanço: ', '↻ '], ['Retrocesso: ', '↺ '], ['Posição: ', '⌖ '], ['Tamanho: ', '▣ '], ['Volume: ', '🔊 '], ['Rotação: ', '◇ '], ['Tela Cheia: ', '⛶ '], ['Progresso: ', '']]; /* o progresso aparece só com os números, sem setinha */

  /*
   * Erros: o ícone do recurso e um ponto de exclamação (ou de interrogação, quando
   * o dado não existe), com a moldura vermelha. O nome por extenso continua sendo
   * o que o leitor de tela lê.
   */
  const ERRO_DESENHADO = {
    'Picture in Picture Indisponível': '⧉ !',
    'Tela Cheia Não Permitida': '⛶ !',
    'Duração Desconhecida': '⌖ ?'
  };

  /* Separador desenhado com um espaço fino a mais de cada lado, para separar melhor as partes */
  const SEPARADOR_DESENHADO = ' \u2009·\u2009 ';

  /*
   * Barra de progresso do V, desenhada como um "caractere" a mais do alfabeto
   * de pixels: 60 colunas por 7 linhas (120 px de largura com pixels de 2 px),
   * com moldura, 1 pixel de folga e o preenchimento por dentro. Cada nível de
   * preenchimento (0 a 56 colunas) é um caractere da área de uso privado do
   * Unicode (U+E000 em diante), montado só quando é usado pela primeira vez.
   */
  const BARRA_COLUNAS = 60;
  const BARRA_MIOLO = BARRA_COLUNAS - 4; /* moldura e folga dos dois lados */
  const BARRA_BASE = 0xE000;

  function glifoDaBarra (n) {
    const borda = '#'.repeat(BARRA_COLUNAS);
    const folga = '#' + '.'.repeat(BARRA_COLUNAS - 2) + '#';
    const miolo = '#.' + '#'.repeat(n) + '.'.repeat(BARRA_MIOLO - n) + '.#';
    /* trilho: com o contorno, o lado de dentro da moldura da barra é pintado na cor do contorno */
    return { linhas: [borda, folga, miolo, miolo, miolo, folga, borda], acento: null, maiuscula: false, trilho: true };
  }

  /* Segundos de um tempo m:ss ou h:mm:ss */
  function segundosDe (t) {
    return t.split(':').reduce((acc, p) => acc * 60 + (parseInt(p, 10) || 0), 0);
  }

  /*
   * Um tempo "1:21 / -1:19" vira a barra de progresso; comTexto = true (o V)
   * vira só quanto falta ("-1:19"). Sem duração (ao vivo, só "1:21"), devolve
   * null e o tempo fica em texto.
   */
  const TEMPO_COM_DURACAO = /^\d+(?::\d{2}){1,2} \/ -?\d+(?::\d{2}){1,2}$/;

  function tempoEmBarra (tempo, comTexto) {
    if (!TEMPO_COM_DURACAO.test(tempo)) return null;
    const t = tempo.split(' / ');
    const atual = segundosDe(t[0]);
    const restante = t[1].startsWith('-');
    const falta = restante ? segundosDe(t[1].slice(1)) : Math.max(0, segundosDe(t[1]) - atual);
    const total = atual + falta;
    const n = total > 0 ? Math.round(Math.min(1, atual / total) * BARRA_MIOLO) : 0;
    const barra = String.fromCharCode(BARRA_BASE + n);
    return comTexto ? '-' + formatarTempo(falta) : barra; /* V: só quanto falta; ⇧V: a barra */
  }

  /* O progresso ("Progresso: 1:21 / -1:19") vira a barra (⇧V) ou só quanto falta (V), conforme o modo escolhido */
  function textoDesenhado (text) {
    if (text.startsWith('Progresso: ')) {
      const barra = tempoEmBarra(text.slice('Progresso: '.length), progressoComTexto);
      if (barra) return barra;
    }
    if (OPCOES.usarIcones && ERRO_DESENHADO[text]) return ERRO_DESENHADO[text];
    if (!OPCOES.usarIcones) return SETINHA + text.split(' · ').join(SEPARADOR_DESENHADO);
    let comIcone = false;
    const partes = text.split(' · ').map((parte, i) => {
      let nova = ICONE_DO_ESTADO[parte];
      if (!nova) {
        const par = ICONE_DO_VALOR.find(([nome]) => parte.startsWith(nome));
        if (par) nova = par[1] + parte.slice(par[0].length);
      }
      if (nova && i === 0) comIcone = true;
      return nova || parte;
    });
    return (comIcone ? '' : SETINHA) + partes.join(SEPARADOR_DESENHADO);
  }
  let aviso = null;
  let quadro = null; /* canvas com as letras de pixels */
  let legenda = null; /* texto do aviso (escondido, ou visível na fonte do sistema) */
  let textoAviso = ''; /* texto do aviso atual, sem a setinha */
  let desenhado = ''; /* texto, cor e tamanho do último desenho */
  let timerAviso = 0;

  /* --- alfabeto de pixels */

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
      '▶': '#...|##..|###.|####|###.|##..|#...'
    };

    /* Ícones (só no Controle de Vídeo, por enquanto), na altura das maiúsculas */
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
      '⏻': '...#...|.#.#.#.|#..#..#|#..#..#|#.....#|.#...#.|..###..', /* script ativado: botão de ligar */
      '▣': '#######|#.....#|#.###.#|#.###.#|#.###.#|#.....#|#######', /* tamanho do vídeo na tela cheia: o vídeo dentro da tela */
      '⌖': '###########|#.........#|#.####....#|#.####....#|#.####....#|#.........#|###########', /* posição: a barra de progresso, em miniatura */
      '◇': '...#...|..#.#..|.#...#.|#.....#|.#...#.|..#.#..|...#...', /* rotação: o quadro girado (losango) */
      '\u2009': '.|.|.|.|.|.|.' /* espaço fino: dá mais respiro em volta do " · " */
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
  const TOPO_LETRAS = 3; /* linha do quadro onde fica o topo das maiúsculas */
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

  /*
   * Acende os pixels de uma grade (1 = aceso), juntando os vizinhos de cada
   * linha num retângulo só: menos chamadas de desenho.
   */
  function acenderGrade (ctx, grade, colunas, linhas, escala) {
    for (let y = 0; y < linhas; y++) {
      const base = y * colunas;
      let inicio = -1;
      for (let c = 0; c <= colunas; c++) {
        if (c < colunas && grade[base + c]) {
          if (inicio < 0) inicio = c;
        } else if (inicio >= 0) {
          ctx.fillRect(inicio * escala, y * escala, (c - inicio) * escala, escala);
          inicio = -1;
        }
      }
    }
  }

  /*
   * Estilo inline dos elementos do aviso: só é reescrito quando muda. Reescrever
   * o mesmo estilo a cada toque (J/L segurados, por exemplo) faz o navegador
   * refazer o estilo do aviso à toa.
   */
  const estilosAplicados = new WeakMap();
  function definirEstilo (el, css) {
    if (estilosAplicados.get(el) === css) return;
    el.style.cssText = css;
    estilosAplicados.set(el, css);
  }
  function esconderElemento (el) {
    el.style.display = 'none';
    estilosAplicados.delete(el);
  }

  /*
   * Desenha o texto em pixels no canvas cv. Devolve a chave do desenho, ou ''
   * se não der. Um texto igual ao anterior não é redesenhado.
   * contorno (uma cor, opcional): cada pixel aceso ganha em volta um pixel
   * dessa cor (nos oito vizinhos), como o contorno das letras de um jogo
   * antigo, e o lado de dentro da barra de progresso é pintado com ela. Serve
   * para o texto sem caixa ser lido sobre qualquer imagem. O quadro ganha 1
   * pixel de folga de cada lado, para o contorno caber.
   */
  function desenharEm (cv, texto, cor, anterior, contorno) {
    const dpr = Math.max(1, Math.round(window.devicePixelRatio || 1));
    const chave = texto + '|' + cor + '|' + (contorno || '') + '|' + window.innerWidth + '|' + dpr;
    if (chave === anterior) return chave;
    if (!glifos) montarGlifos();

    const lista = [];
    let colunas = 0;
    for (const ch of texto) {
      let g = glifos.get(ch);
      const codigo = ch.charCodeAt(0);
      if (!g && codigo >= BARRA_BASE && codigo <= BARRA_BASE + BARRA_MIOLO) {
        g = glifoDaBarra(codigo - BARRA_BASE);
        glifos.set(ch, g);
      }
      if (!g) {
        log('caractere fora do alfabeto de pixels:', ch);
        return '';
      }
      lista.push(g);
      colunas += g.linhas[0].length + 1; /* 1 coluna de espaço entre as letras */
    }
    colunas -= 1;
    const folga = contorno ? 1 : 0; /* pixels a mais de cada lado, para o contorno */
    colunas += 2 * folga;
    const linhasQuadro = LINHAS_PIXEL + 2 * folga;

    /*
     * Tamanho do pixel: 2 × o fator do aviso (2 px; 3 px em janela muito
     * larga); se o texto não couber (player pequeno), 2 px e depois 1 px; se
     * nem assim, fonte do sistema. O pixel é arredondado para os pixels reais
     * da tela, para as letras ficarem nítidas (com ESCALA_AVISO 1,25, 2,5 px
     * viram 5 pixels reais numa tela Retina e 2 px numa tela comum).
     */
    const f = fatorAviso();
    const livre = window.innerWidth * 0.9 - 36 * f;
    const desejado = [2 * f, 2, 1].find((t) => colunas * t <= livre) || 0;
    if (!desejado) return '';

    const escala = Math.max(1, Math.floor(desejado * dpr + 1e-6)); /* pixels reais da tela por pixel do alfabeto */
    const tamanho = escala / dpr;
    const largura = colunas * escala;
    const altura = linhasQuadro * escala;
    let ctx = null;
    try { ctx = cv.getContext('2d'); } catch (err) { /* sem canvas */ }
    if (!ctx) return '';
    /* Mudar o tamanho do canvas refaz a área de desenho inteira: só quando o tamanho muda de fato */
    if (cv.width !== largura || cv.height !== altura) {
      cv.width = largura;
      cv.height = altura;
    } else {
      ctx.clearRect(0, 0, largura, altura);
    }

    /* Primeiro, a grade com os pixels acesos (1 = aceso), numa lista só; depois, o contorno e o texto */
    const grade = new Uint8Array(linhasQuadro * colunas);
    const trilhos = []; /* [coluna, linha, largura, altura] do lado de dentro de cada barra */
    const marcar = (linha, x0, y0) => {
      if (y0 < 0 || y0 >= linhasQuadro) return;
      const base = y0 * colunas;
      for (let c = 0; c < linha.length; c++) {
        if (linha.charCodeAt(c) === 35 /* # */ && x0 + c < colunas) grade[base + x0 + c] = 1;
      }
    };
    let x = folga;
    for (const g of lista) {
      g.linhas.forEach((linha, r) => marcar(linha, x, folga + TOPO_LETRAS + r));
      if (g.acento) {
        const dx = Math.floor((g.linhas[0].length - g.acento[0].length) / 2);
        const topo = folga + TOPO_LETRAS + (g.maiuscula ? -3 : -1);
        g.acento.forEach((linha, r) => marcar(linha, x + dx, topo + r));
      }
      if (g.trilho) trilhos.push([x + 1, folga + TOPO_LETRAS + 1, g.linhas[0].length - 2, g.linhas.length - 2]);
      x += g.linhas[0].length + 1;
    }
    if (contorno) {
      ctx.fillStyle = contorno;
      for (const [tx, ty, tw, th] of trilhos) ctx.fillRect(tx * escala, ty * escala, tw * escala, th * escala);
      /* Contorno: cada pixel aceso acende também os oito vizinhos */
      const halo = new Uint8Array(grade.length);
      for (let y = 0; y < linhasQuadro; y++) {
        for (let c = 0; c < colunas; c++) {
          if (!grade[y * colunas + c]) continue;
          for (let dy = -1; dy <= 1; dy++) {
            const yy = y + dy;
            if (yy < 0 || yy >= linhasQuadro) continue;
            const base = yy * colunas;
            if (c > 0) halo[base + c - 1] = 1;
            halo[base + c] = 1;
            if (c + 1 < colunas) halo[base + c + 1] = 1;
          }
        }
      }
      acenderGrade(ctx, halo, colunas, linhasQuadro, escala);
    }
    ctx.fillStyle = cor;
    acenderGrade(ctx, grade, colunas, linhasQuadro, escala);

    definirEstilo(cv, 'all:initial;display:block;flex:none;pointer-events:none;filter:none !important;width:' + colunas * tamanho + 'px;height:' + linhasQuadro * tamanho + 'px;');
    return chave;
  }


  /*
   * Página invertida por um filtro no <html> (como o do Modo Escuro): o aviso
   * recebe o filtro inverso, para manter as cores certas. Ler o estilo
   * calculado obriga o navegador a refazer o estilo da página, se algo mudou;
   * por isso a resposta vale por 1 s (J/L segurados mostram dezenas de avisos
   * por segundo).
   */
  let invertidaEm = -Infinity;
  let invertidaValor = false;
  function paginaInvertida () {
    const agora = Date.now();
    if (agora - invertidaEm < 1000) return invertidaValor;
    invertidaEm = agora;
    try {
      invertidaValor = /invert\(/.test(getComputedStyle(document.documentElement).filter || '');
    } catch (err) {
      invertidaValor = false;
    }
    return invertidaValor;
  }


  function fecharCamadaDe (el) {
    try {
      if (el.matches(':popover-open')) el.hidePopover();
    } catch (err) { /* navegador sem popover */ }
  }

  function fecharCamada () {
    fecharCamadaDe(aviso);
  }

  function esconderAviso () {
    if (!aviso) return;
    fecharCamada();
    esconderElemento(aviso);
  }

  /* Ao desligar algo, nenhum aviso aparece; se o aviso de ligado ainda estiver na tela, ele some na hora */
  /* Esconde o aviso com esse texto, também quando ele vem seguido de mais partes ("Velocidade: 2x · Mudo") */
  function esconderAvisoDe (texto) {
    if (aviso && (textoAviso === texto || textoAviso.startsWith(texto + ' · '))) {
      clearTimeout(timerAviso);
      esconderAviso();
    }
  }

  /* fixo = true: o aviso fica na tela até ser escondido (usado com o K segurado) */
  /*
   * Coloca a caixa el (com o canvas cv e a legenda leg) no lugar certo e
   * desenha o texto. Usada pelo aviso principal e pela caixa própria do
   * progresso fixo. soLetras = true (o progresso): sem o fundo e sem a moldura,
   * só as letras com um contorno na cor do fundo, no canto superior direito.
   * Devolve o desenho feito, para a próxima troca de texto.
   */
  /*
   * Onde o aviso fica dentro do vídeo: o canto superior esquerdo da imagem
   * visível (a parte na tela, sem as faixas pretas), mais DISTANCIA_DO_VIDEO.
   * Devolve null (o aviso fica no canto da janela) sem vídeo, com a opção
   * desligada ou com a imagem visível pequena demais.
   */
  function posicaoNoVideo (media, f) {
    if (!OPCOES.avisoNoVideo || !media || !media.isConnected) return null;
    try {
      let r = media.getBoundingClientRect();
      let girado = false;
      try { girado = getComputedStyle(media).transform !== 'none'; } catch (err) { /* sem estilo */ }
      if (!girado) r = retanguloDaImagem(media); /* girado ou reduzido por transform: vale a caixa já transformada */
      const esq = Math.max(r.left, 0);
      const topo = Math.max(r.top, 0);
      const dir = Math.min(r.left + r.width, window.innerWidth);
      const baixo = Math.min(r.top + r.height, window.innerHeight);
      const w = dir - esq;
      const h = baixo - topo;
      if (!(w >= LARGURA_MINIMA_NO_VIDEO * f && h >= ALTURA_MINIMA_NO_VIDEO * f)) return null;
      return { esquerda: Math.round(esq + DISTANCIA_DO_VIDEO), topo: Math.round(topo + DISTANCIA_DO_VIDEO), larguraMax: Math.floor(w - DISTANCIA_DO_VIDEO - 8 * f - 8) };
    } catch (err) {
      return null;
    }
  }

  function pintarCaixa (el, cv, leg, text, anterior, soLetras, ancora) {
    /* Em tela cheia do player do site, a caixa precisa estar dentro do elemento em tela cheia */
    const fs = fullscreenElement();
    const midiaEmTelaCheia = Boolean(fs) && (fs.tagName === 'VIDEO' || fs.tagName === 'IFRAME');
    const parent = fs && !midiaEmTelaCheia ? (fs.shadowRoot || fs) : document.documentElement;
    fecharCamadaDe(el);
    if (el.parentNode !== parent) parent.appendChild(el);

    const cores = CORES_AVISO;
    el.removeAttribute('aria-live');
    const f = fatorAviso();
    /* Só as letras: o mesmo lugar e o mesmo espaço interno, mas sem fundo e sem moldura */
    const noVideo = soLetras ? null : posicaoNoVideo(ancora, f);
    definirEstilo(el, (noVideo ? estiloAviso(f, noVideo.esquerda, false, noVideo.topo, noVideo.larguraMax) : estiloAviso(f, DISTANCIA_DO_CANTO, soLetras)) + 'color:' + cores.texto + ';' +
      (soLetras ? 'background:transparent;box-shadow:none;' : 'background:' + cores.fundo + ';' + moldura(ERRO_DESENHADO[text] ? cores.erro : cores.moldura, 4 * f)) + (!fs && paginaInvertida() ? 'filter:hue-rotate(180deg) invert(1);' : ''));
    let desenho = desenharEm(cv, textoDesenhado(text), cores.texto, anterior, soLetras ? cores.fundo : '');
    if (!desenho) {
      desenho = '';
      definirEstilo(cv, 'all:initial;display:none;');
    }
    definirEstilo(leg, desenho ? LEGENDA_OCULTA : LEGENDA_VISIVEL);
    leg.textContent = desenho ? text : SETINHA + text;

    if (midiaEmTelaCheia && typeof el.showPopover === 'function') {
      try {
        el.setAttribute('popover', 'manual');
        el.showPopover();
      } catch (err) {
        log('aviso fora da camada de cima', err);
      }
    } else if (el.hasAttribute('popover')) {
      el.removeAttribute('popover');
    }
    return desenho;
  }

  /* media (opcional): o vídeo em que o aviso aparece; sem ele, o do último atalho (lastMedia) */
  function showTip (text, fixo, media) {
    if (!aviso) {
      aviso = document.createElement('div');
      aviso.id = 'controle-de-video-aviso';
      aviso.setAttribute('role', 'status');
      quadro = document.createElement('canvas');
      quadro.setAttribute('aria-hidden', 'true');
      legenda = document.createElement('span');
      aviso.append(quadro, legenda);
    }
    desenhado = pintarCaixa(aviso, quadro, legenda, text, desenhado, false, media || lastMedia);
    textoAviso = text;

    clearTimeout(timerAviso);
    if (!fixo) timerAviso = setTimeout(esconderAviso, TIP_DURATION);
  }

  /* Tempo em m:ss ou h:mm:ss */
  /*
   * Tempo atual e quanto falta ("2:20 / -0:20"); só o tempo atual quando a
   * duração é desconhecida. O que falta é arredondado para cima, para as duas
   * partes somarem a duração.
   */
  function textoTempo (media, atual) {
    const d = duracao(media);
    if (!d) return formatarTempo(atual);
    const falta = Math.max(0, Math.ceil(Math.floor(d) - (atual || 0) - 1e-6));
    return formatarTempo(atual) + ' / -' + formatarTempo(falta);
  }

  function formatarTempo (segundos) {
    const total = Math.max(0, Math.floor(segundos || 0));
    const h = Math.floor(total / 3600);
    const m = Math.floor(total / 60) % 60;
    const ss = String(total % 60).padStart(2, '0');
    return h ? h + ':' + String(m).padStart(2, '0') + ':' + ss : m + ':' + ss;
  }

  /* ------------------------------------------------------------ ações */

  /* Duração do vídeo; sem ela, o fim do trecho que já dá para buscar */
  function duracao (media) {
    if (Number.isFinite(media.duration) && media.duration > 0) return media.duration;
    if (IS_MEGA) {
      const d = megaDados().playtime;
      if (d > 0) return d;
    }
    if (media.seekable && media.seekable.length) {
      const end = media.seekable.end(media.seekable.length - 1);
      if (Number.isFinite(end) && end > 0) return end;
    }
    return 0;
  }

  function setRate (media, rate) {
    if (IS_MEGA) megaSetSpeed(media, rate);
    else media.playbackRate = rate;
    showTip('Velocidade: ' + formatRate(rate));
    salvarVelocidade(rate);
  }

  function salvarVelocidade (rate) {
    if (!LEMBRAR_VELOCIDADE) return;
    velocidadeSalva = rate;
    velocidadeMudou = true;
    gravarSalvo(CHAVE_GM, CHAVE_VELOCIDADE, String(rate));
  }

  /* Passos de 0,2x (0,25x no modo alternativo); no MEGA, as velocidades do próprio player (para o ícone ficar certo) */
  function changeRate (media, direction) {
    if (IS_MEGA) {
      /* Próxima velocidade da lista acima ou abaixo da atual (vale também para 1,8x) */
      const atual = media.playbackRate || 1;
      const lista = direction > 0 ? MEGA_SPEEDS.filter((v) => v > atual + 0.01) : MEGA_SPEEDS.filter((v) => v < atual - 0.01);
      const nova = lista.length ? (direction > 0 ? lista[0] : lista[lista.length - 1]) : atual;
      setRate(media, nova);
      return;
    }
    setRate(media, MODO_ALT ? proximaVelocidadeAlt(media.playbackRate, direction) : roundRate(media.playbackRate + direction * RATE_STEP));
  }

  function togglePresetRate (media) {
    if (Math.abs(media.playbackRate - RATE_PRESET) < 0.01) {
      setRate(media, prevRates.get(media) || 1);
    } else {
      prevRates.set(media, media.playbackRate);
      setRate(media, RATE_PRESET);
    }
  }

  /*
   * Soma dos saltos seguidos: cada toque na mesma direção,
   * enquanto o aviso ainda está na tela, soma no total mostrado. A soma recomeça
   * depois que o aviso some, ao trocar de direção ou de vídeo.
   */
  const soma = { media: null, direcao: 0, total: 0, ate: 0, unidade: '' }; /* unidade: 's' (10 s) ou 'quadro' */

  /*
   * Busca agrupada: com J/L (ou as setas) segurados, a tecla se repete mais
   * rápido do que o vídeo consegue pular. Enquanto um pulo ainda está em
   * andamento, o próximo destino fica guardado e é aplicado quando ele termina
   * (evento seeked). Cada toque continua valendo 10 s, mas o vídeo faz bem
   * menos buscas (menos trabalho de decodificação e de rede).
   */
  const destinoPendente = new WeakMap(); /* vídeo → próximo destino, ainda não aplicado */

  /* Onde o vídeo está, ou para onde ele vai assim que o pulo atual terminar */
  function posicaoAtual (media) {
    const p = destinoPendente.get(media);
    return p === undefined ? media.currentTime : p;
  }

  function aplicarDestinoPendente (event) {
    const media = event.currentTarget;
    const a = destinoPendente.get(media);
    destinoPendente.delete(media);
    if (a !== undefined) media.currentTime = a;
  }

  /*
   * O site trocou o arquivo do vídeo no meio de um pulo (o YouTube reaproveita
   * o mesmo vídeo ao passar para o próximo): o pulo antigo não termina, e o
   * destino guardado era do arquivo anterior. Sem isto, o próximo J/L partiria
   * desse destino velho.
   */
  function esquecerDestinoPendente (event) {
    destinoPendente.delete(event.currentTarget);
  }

  function irPara (media, alvo) {
    if (media.seeking) {
      if (!destinoPendente.has(media)) {
        media.addEventListener('seeked', aplicarDestinoPendente, { once: true });
        media.addEventListener('emptied', esquecerDestinoPendente, { once: true });
      }
      destinoPendente.set(media, alvo);
      return;
    }
    destinoPendente.delete(media);
    media.currentTime = alvo;
  }

  function seek (media, delta) {
    const inicio = posicaoAtual(media);
    let target = inicio + delta;
    const end = duracao(media) || target;
    target = Math.min(Math.max(target, 0), end);
    irPara(media, target);
    /* O aviso mostra o quanto o vídeo andou de fato: perto do começo ou do fim, menos de 10 s */
    let total = Math.round(Math.abs(target - inicio));
    const agora = Date.now();
    const direcao = delta < 0 ? -1 : 1;
    if (soma.media === media && soma.direcao === direcao && soma.unidade === 's' && agora < soma.ate) total += soma.total;
    Object.assign(soma, { media, direcao, total, ate: agora + TIP_DURATION, unidade: 's' });
    showTip((delta < 0 ? 'Retrocesso: ' : 'Avanço: ') + total + ' s');
  }

  /*
   * Quadro a quadro (⇧J e ⇧L). Pense no vídeo como um bloco de desenhos
   * animados: cada folha é um quadro. O navegador não diz quantas folhas por
   * segundo o vídeo tem; então, quando um vídeo novo começa, o script olha a
   * hora de algumas folhas seguidas (requestVideoFrameCallback, no Safari e
   * nos navegadores Chromium) e guarda a distância entre elas. Sem essa
   * medida, usa 1/30 s. O passo pausa o vídeo, porque com ele tocando o
   * quadro mudaria sozinho logo em seguida.
   */
  const QUADRO_PADRAO = 1 / 30;
  const duracaoDoQuadro = new WeakMap(); /* vídeo → duração de um quadro, em segundos */

  /* Observa até 8 quadros seguidos e guarda a menor distância entre eles (quadros pulados não atrapalham) */
  function medirQuadros (v) {
    if (!OPCOES.quadroAQuadro || typeof v.requestVideoFrameCallback !== 'function') return;
    let anterior = null;
    let menor = Infinity;
    let vistos = 0;
    const aoMostrarQuadro = (agora, meta) => {
      const t = meta && meta.mediaTime;
      if (typeof t === 'number') {
        if (anterior !== null) {
          const d = t - anterior;
          if (d > 1 / 150 && d < menor) menor = d;
        }
        anterior = t;
      }
      if (++vistos < 8 && !v.paused) {
        try { v.requestVideoFrameCallback(aoMostrarQuadro); } catch (err) { /* ignora */ }
        return;
      }
      if (menor <= 0.2) {
        duracaoDoQuadro.set(v, menor);
        log('duração do quadro medida', menor.toFixed(4), 's', v);
      }
    };
    try { v.requestVideoFrameCallback(aoMostrarQuadro); } catch (err) { /* ignora */ }
  }

  function passoDeQuadro (media, direcao) {
    if (!media.paused) reproduzirOuPausar(media, false);
    const quadro = duracaoDoQuadro.get(media) || QUADRO_PADRAO;
    const inicio = posicaoAtual(media);
    const end = duracao(media) || inicio + quadro;
    const target = Math.min(Math.max(inicio + direcao * quadro, 0), end);
    irPara(media, target);
    let total = Math.round(Math.abs(target - inicio) / quadro);
    const agora = Date.now();
    if (soma.media === media && soma.direcao === direcao && soma.unidade === 'quadro' && agora < soma.ate) total += soma.total;
    Object.assign(soma, { media, direcao, total, ate: agora + TIP_DURATION, unidade: 'quadro' });
    showTip((direcao < 0 ? 'Retrocesso: ' : 'Avanço: ') + total + (total === 1 ? ' Quadro' : ' Quadros'));
  }

  /*
   * Progresso fixo (V, nos dois modos). Como o placar de um estádio:
   * fica aceso no canto até você apertar V de novo. Na prática, o aviso
   * "1:21 / -1:19" fica na tela sem temporizador e é atualizado quando o
   * segundo muda (evento timeupdate do vídeo, só enquanto está ligado). Se
   * outro atalho mostrar um aviso, o progresso continua no canto direito, na
   * caixa própria dele, só com as letras (sem o fundo e sem a moldura).
   *
   * O ligado/desligado fica salvo, como o placar que continua ligado entre um
   * jogo e outro. Quando o vídeo fecha (sai da
   * página, fica sem tamanho ou perde o arquivo), o aviso entra em pausa: some,
   * mas o progresso continua ligado. Quando outro vídeo começa a tocar na
   * tela, nesta página ou em outra, o aviso volta, agora com esse vídeo. Só o
   * V (ou o ⇧V) desliga de vez. Vale para todos os sites e também dentro dos
   * players embutidos (fica no armazenamento do AdGuard).
   */
  /* Enquanto há um vídeo no aviso, confere a cada segundo se ele fechou (só esse vídeo, sem varrer a página) */
  const CONFERIR_FECHADO = 1000;
  let progressoFixo = null; /* { media, texto } — o vídeo que está no aviso agora */
  let timerFechado = 0;

  /*
   * Caixa própria do progresso: um segundo elemento, só para o progresso, preso no canto
   * superior direito. Como um placar com telão próprio: os avisos da esquerda
   * aparecem e somem sem apagá-lo. É a única exceção à regra de um único
   * elemento de aviso. Sem role="status" nas trocas de texto: o leitor de tela
   * lê só o primeiro texto, como antes.
   */
  const caixaProgresso = { el: null, quadro: null, legenda: null, texto: '', desenhado: '' };

  function textoNaTela () {
    return Boolean(caixaProgresso.el) && caixaProgresso.el.style.display !== 'none' && caixaProgresso.el.isConnected;
  }

  function progressoNaTela () {
    return progressoComTexto ? textoNaTela() : barraNaTela();
  }

  /*
   * Barra fina embaixo do vídeo (modo padrão do V, desde a v0.31), como a dos
   * Shorts do YouTube: uma linha de 3 px colada na borda de baixo da imagem do
   * vídeo, com o trilho grafite e o preenchimento branco das cores dos avisos
   * (sem cantos arredondados, no estilo de pixels). Um elemento só, criado uma
   * vez. A posição é medida só ao ligar, ao rolar ou redimensionar a janela
   * (uma vez por quadro), a cada segundo e ao entrar ou sair da tela cheia; a
   * cada atualização do tempo (timeupdate) só muda a largura do preenchimento,
   * sem medir a página. Sem duração (ao vivo), a barra fica escondida.
   */
  const ALTURA_BARRA = 3;
  const TRILHO_BARRA = 'rgba(40,40,44,.75)'; /* o grafite dos avisos (#28282c), um pouco transparente */
  const caixaBarra = { el: null, preench: null, media: null, ouvindo: false, raf: 0 };

  function barraNaTela () {
    const c = caixaBarra;
    return Boolean(c.el) && c.el.style.display !== 'none' && c.el.isConnected;
  }

  /* A imagem do vídeo dentro do elemento: com object-fit contain (o padrão), sem as faixas pretas dos lados ou de cima e de baixo */
  function retanguloDaImagem (media) {
    const r = media.getBoundingClientRect();
    const vw = media.videoWidth;
    const vh = media.videoHeight;
    let fit = 'contain';
    try { fit = getComputedStyle(media).objectFit || 'contain'; } catch (err) { /* usa o padrão */ }
    if (!vw || !vh || !r.width || !r.height || (fit !== 'contain' && fit !== 'scale-down')) return r;
    let escala = Math.min(r.width / vw, r.height / vh);
    if (fit === 'scale-down') escala = Math.min(1, escala);
    const w = vw * escala;
    const h = vh * escala;
    return { left: r.left + (r.width - w) / 2, top: r.top + (r.height - h) / 2, width: w, height: h, bottom: r.top + (r.height + h) / 2 };
  }

  function posicionarBarra () {
    const c = caixaBarra;
    if (!c.el || !c.media || !c.el.isConnected) return;
    const fs = fullscreenElement();
    const r = retanguloDaImagem(c.media);
    const visivel = r.width >= 1 && duracao(c.media) > 0;
    definirEstilo(c.el, 'all:initial;display:block;position:fixed;pointer-events:none;margin:0;padding:0;border:0;overflow:hidden;z-index:2147483647;background:' + TRILHO_BARRA + ';' +
      'left:' + r.left.toFixed(1) + 'px;top:' + (r.bottom - ALTURA_BARRA).toFixed(1) + 'px;width:' + Math.max(0, r.width).toFixed(1) + 'px;height:' + ALTURA_BARRA + 'px;' +
      (visivel ? '' : 'visibility:hidden;') + (!fs && paginaInvertida() ? 'filter:hue-rotate(180deg) invert(1);' : ''));
  }

  function reposicionarBarra () {
    const c = caixaBarra;
    if (c.raf) return;
    c.raf = requestAnimationFrame(() => { c.raf = 0; posicionarBarra(); });
  }

  function atualizarBarra (media) {
    const c = caixaBarra;
    if (!c.preench) return;
    const d = duracao(media);
    const f = d > 0 ? Math.min(1, Math.max(0, (media.currentTime || 0) / d)) : 0;
    c.preench.style.transform = 'scaleX(' + f.toFixed(4) + ')';
  }

  function mostrarBarra (media) {
    const c = caixaBarra;
    if (!c.el) {
      c.el = document.createElement('div');
      c.el.id = 'controle-de-video-barra';
      c.el.setAttribute('aria-hidden', 'true'); /* só visual: o leitor de tela não anuncia */
      c.preench = document.createElement('div');
      c.preench.style.cssText = 'all:initial;display:block;width:100%;height:100%;background:' + CORES_AVISO.texto + ';transform-origin:0 50%;transform:scaleX(0);will-change:transform;pointer-events:none;';
      c.el.append(c.preench);
    }
    c.media = media;
    const fs = fullscreenElement();
    const midiaEmTelaCheia = Boolean(fs) && (fs.tagName === 'VIDEO' || fs.tagName === 'IFRAME');
    const parent = fs && !midiaEmTelaCheia ? (fs.shadowRoot || fs) : document.documentElement;
    fecharCamadaDe(c.el);
    if (c.el.parentNode !== parent) parent.appendChild(c.el);
    c.preench.style.transition = 'none';
    atualizarBarra(media);
    posicionarBarra();
    if (midiaEmTelaCheia && typeof c.el.showPopover === 'function') {
      try {
        c.el.setAttribute('popover', 'manual');
        c.el.showPopover();
      } catch (err) {
        log('barra fora da camada de cima', err);
      }
    } else if (c.el.hasAttribute('popover')) {
      c.el.removeAttribute('popover');
    }
    /* O deslize suave só começa depois do primeiro quadro, para a barra não correr desde o zero ao ligar */
    requestAnimationFrame(() => { if (c.preench) c.preench.style.transition = 'transform .25s linear'; });
    if (!c.ouvindo) {
      c.ouvindo = true;
      window.addEventListener('scroll', reposicionarBarra, { capture: true, passive: true });
      window.addEventListener('resize', reposicionarBarra, { passive: true });
    }
  }

  function esconderBarra () {
    const c = caixaBarra;
    if (c.ouvindo) {
      c.ouvindo = false;
      window.removeEventListener('scroll', reposicionarBarra, { capture: true });
      window.removeEventListener('resize', reposicionarBarra);
    }
    if (!c.el) return;
    fecharCamadaDe(c.el);
    esconderElemento(c.el);
  }

  function mostrarCaixaProgresso (texto, media) {
    const c = caixaProgresso;
    if (!progressoComTexto) { /* barra fina embaixo do vídeo */
      esconderCaixaTexto();
      mostrarBarra(media);
      return;
    }
    esconderBarra();
    if (!c.el) {
      c.el = document.createElement('div');
      c.el.id = 'controle-de-video-progresso';
      c.el.setAttribute('role', 'status');
      c.quadro = document.createElement('canvas');
      c.quadro.setAttribute('aria-hidden', 'true');
      c.legenda = document.createElement('span');
      c.el.append(c.quadro, c.legenda);
    }
    c.desenhado = pintarCaixa(c.el, c.quadro, c.legenda, texto, c.desenhado, true);
    c.texto = texto;
  }

  /* Troca só o texto (a cada segundo), sem mudar o lugar; o leitor de tela não anuncia */
  function trocarTextoDaCaixaProgresso (texto) {
    const c = caixaProgresso;
    if (!c.el || texto === c.texto) return;
    c.el.setAttribute('aria-live', 'off');
    c.texto = texto;
    let desenho = desenharEm(c.quadro, textoDesenhado(texto), CORES_AVISO.texto, c.desenhado, CORES_AVISO.fundo);
    if (!desenho) {
      desenho = '';
      definirEstilo(c.quadro, 'all:initial;display:none;');
    }
    c.desenhado = desenho;
    definirEstilo(c.legenda, desenho ? LEGENDA_OCULTA : LEGENDA_VISIVEL);
    c.legenda.textContent = desenho ? texto : SETINHA + texto;
  }

  function esconderCaixaTexto () {
    const c = caixaProgresso;
    if (!c.el) return;
    fecharCamadaDe(c.el);
    esconderElemento(c.el);
  }

  function esconderCaixaProgresso () {
    esconderCaixaTexto();
    esconderBarra();
  }

  /*
   * K segurado (espaço no modo alternativo): enquanto a tecla fica
   * pressionada, o progresso do V (quanto falta, "-1:19") aparece no canto
   * direito, como um placar que acende só durante a jogada, e some ao soltar.
   * Se o progresso fixo já estiver ligado, ele continua como está. Opção
   * progressoDoVAoSegurarK.
   */
  let progressoDoK = null; /* { media } enquanto o progresso do K está na tela */

  function atualizarProgressoDoK () {
    const k = progressoDoK;
    if (!k || progressoFixo) return; /* o progresso fixo foi ligado: ele manda */
    if (progressoComTexto) trocarTextoDaCaixaProgresso(textoProgresso(k.media));
    else atualizarBarra(k.media);
  }

  function mostrarProgressoDoK (media) {
    if (!OPCOES.progressoDoVAoSegurarK || progressoFixo || progressoDoK) return;
    progressoDoK = { media };
    media.addEventListener('timeupdate', atualizarProgressoDoK);
    mostrarCaixaProgresso(textoProgresso(media), media); /* no modo escolhido com ⇧V */
  }

  function esconderProgressoDoK () {
    const k = progressoDoK;
    if (!k) return;
    progressoDoK = null;
    k.media.removeEventListener('timeupdate', atualizarProgressoDoK);
    if (!progressoFixo) esconderCaixaProgresso();
  }

  function lerProgressoLigado () {
    const modo = lerMudo(lerSalvo(CHAVE_GM_PROGRESSO_TEXTO, CHAVE_PROGRESSO_TEXTO, (valor) => {
      const v = lerMudo(valor);
      if (!progressoLigadoMudou && v !== null && v !== progressoComTexto) {
        progressoComTexto = v;
        redesenharProgresso();
      }
    }));
    if (modo !== null) progressoComTexto = modo;
    progressoLigado = lerMudo(lerSalvo(CHAVE_GM_PROGRESSO, CHAVE_PROGRESSO, (valor) => {
      if (progressoLigadoMudou) return;
      const antes = progressoLigado;
      progressoLigado = lerMudo(valor) === true;
      if (progressoLigado && !antes) retomarComVideoTocando();
      else if (!progressoLigado && antes) pausarProgressoFixo();
    })) === true;
  }

  function salvarProgressoLigado () {
    progressoLigadoMudou = true;
    gravarSalvo(CHAVE_GM_PROGRESSO, CHAVE_PROGRESSO, progressoLigado ? '1' : '0');
    gravarSalvo(CHAVE_GM_PROGRESSO_TEXTO, CHAVE_PROGRESSO_TEXTO, progressoComTexto ? '1' : '0');
  }

  /* O modo mudou, ou entrou/saiu da tela cheia, com o progresso na tela: desenha de novo (o texto é o mesmo; muda só o desenho e a camada) */
  function redesenharProgresso () {
    const p = progressoFixo;
    if (p && (textoNaTela() || barraNaTela())) mostrarCaixaProgresso(p.texto, p.media); /* qualquer um dos dois modos que esteja na tela */
  }

  function textoProgresso (media) {
    return 'Progresso: ' + textoTempo(media, media.currentTime);
  }

  /* O vídeo fechou: saiu da página, ficou sem tamanho (escondido) ou perdeu o arquivo */
  function videoFechou (media) {
    if (!media.isConnected) return true;
    if (fullscreenElement() === media || isInPip(media)) return false;
    if (!media.getClientRects().length || fullArea(media) === 0) return true;
    return !(media.currentSrc || media.src) && media.readyState === 0;
  }

  /* Vídeo que pode receber o progresso: está na tela (ou em tela cheia, ou no Picture in Picture) */
  function podeMostrarProgresso (v) {
    return v instanceof HTMLVideoElement && !videoFechou(v) &&
      (visibleArea(v) > 0 || fullscreenElement() === v || isInPip(v)) &&
      !(IS_MEGA && !megaVideoPrincipal(v));
  }

  /*
   * O vídeo do progresso fechou: o aviso solta esse vídeo e, se outro vídeo
   * estiver tocando na tela, passa para ele na hora (por exemplo, quando a
   * prévia de um vídeo, que tinha levado o progresso, some e o vídeo
   * principal continua tocando). Sem outro vídeo, o aviso some e espera.
   */
  function soltarVideoFechado () {
    pausarProgressoFixo();
    retomarComVideoTocando();
  }

  /* A cada segundo (e quando o vídeo perde o arquivo): é aqui que a página é medida, e não a cada atualização do tempo */
  function conferirSeFechou () {
    const p = progressoFixo;
    if (p && videoFechou(p.media)) soltarVideoFechado();
    else if (p && !progressoComTexto && barraNaTela()) posicionarBarra(); /* a barra acompanha o vídeo (layout que muda sem rolar) */
  }

  /*
   * Atualização do tempo (timeupdate, umas 4 vezes por segundo): não mede a
   * página. Medir o vídeo aqui obrigaria o navegador a recalcular o layout a
   * cada atualização; a conferência de 1 s (conferirSeFechou) já cuida dos
   * vídeos escondidos. Aqui, só o caso barato: o vídeo saiu da página.
   */
  function atualizarProgressoFixo () {
    const p = progressoFixo;
    if (!p || !enabled) return;
    if (!p.media.isConnected) { soltarVideoFechado(); return; }
    if (!progressoComTexto) { /* barra fina: acompanha o tempo a cada atualização, sem medir a página */
      if (barraNaTela()) atualizarBarra(p.media);
      else mostrarBarra(p.media);
      return;
    }
    const texto = textoProgresso(p.media);
    if (texto === p.texto && progressoNaTela()) return; /* o segundo não mudou: nada a fazer */
    if (!progressoNaTela()) mostrarCaixaProgresso(texto, p.media);
    else trocarTextoDaCaixaProgresso(texto);
    p.texto = texto;
  }

  /* Liga o aviso num vídeo (troca de vídeo, se já estava em outro) */
  function prenderProgresso (media) {
    if (progressoFixo && progressoFixo.media === media) return;
    pausarProgressoFixo();
    progressoFixo = { media, texto: textoProgresso(media) };
    media.addEventListener('timeupdate', atualizarProgressoFixo);
    media.addEventListener('emptied', conferirSeFechou);
    document.addEventListener('fullscreenchange', redesenharProgresso);
    document.addEventListener('webkitfullscreenchange', redesenharProgresso);
    timerFechado = setInterval(conferirSeFechou, CONFERIR_FECHADO);
    mostrarCaixaProgresso(progressoFixo.texto, media);
    log('progresso fixo no vídeo', media);
  }

  /* Pausa: o aviso some e solta o vídeo, mas o progresso continua ligado */
  function pausarProgressoFixo () {
    const p = progressoFixo;
    if (!p) return;
    progressoFixo = null;
    clearInterval(timerFechado);
    p.media.removeEventListener('timeupdate', atualizarProgressoFixo);
    p.media.removeEventListener('emptied', conferirSeFechou);
    document.removeEventListener('fullscreenchange', redesenharProgresso);
    document.removeEventListener('webkitfullscreenchange', redesenharProgresso);
    esconderCaixaProgresso();
    log('progresso fixo em pausa');
  }

  /* Área do vídeo para o progresso: em tela cheia ou no Picture in Picture, vale mais que qualquer outro */
  function areaParaProgresso (v) {
    return fullscreenElement() === v || isInPip(v) ? Infinity : visibleArea(v);
  }

  /*
   * Um vídeo começou a tocar: com o progresso ligado, o aviso passa para ele,
   * menos quando o vídeo atual do aviso continua tocando na tela e é maior.
   * Como o placar que fica no jogo principal: a prévia pequena de outro vídeo
   * (ao passar o mouse numa miniatura) não leva o placar embora. Num feed
   * (X, Reddit), o vídeo anterior já saiu da tela, e o placar passa para o novo.
   */
  function retomarProgressoFixo (v) {
    if (!OPCOES.progressoFixo || !enabled) return;
    carregarSalvos(); /* dentro de iframes, as escolhas só são lidas quando aparece um vídeo */
    if (!progressoLigado || !podeMostrarProgresso(v) || videoPequeno(v)) return;
    const atual = progressoFixo && progressoFixo.media;
    if (atual && atual !== v && isPlaying(atual) && !videoFechou(atual) && areaParaProgresso(atual) > areaParaProgresso(v)) return;
    prenderProgresso(v);
  }

  /*
   * O ligado chegou depois (AdGuard atrasado), o script foi reativado ou o
   * vídeo do aviso fechou: procura o maior vídeo tocando na tela.
   */
  function retomarComVideoTocando () {
    if (!progressoLigado || progressoFixo || !enabled) return;
    let melhor = null;
    let maior = 0;
    for (const v of findVideos()) {
      if (!isPlaying(v) || !podeMostrarProgresso(v) || videoPequeno(v)) continue;
      const area = areaParaProgresso(v);
      if (area > maior) { melhor = v; maior = area; }
    }
    if (melhor) prenderProgresso(melhor);
  }

  /*
   * V (nos dois modos): liga e desliga o progresso no modo escolhido.
   * comTexto (opcional): liga já nesse modo (true = texto, false = barra).
   */
  function alternarProgressoFixo (media, comTexto) {
    const trocaDeModo = comTexto !== undefined && comTexto !== progressoComTexto;
    if (progressoLigado && !trocaDeModo) {
      progressoLigado = false;
      salvarProgressoLigado();
      pausarProgressoFixo();
      return;
    }
    if (comTexto !== undefined) progressoComTexto = comTexto;
    if (progressoLigado) {
      salvarProgressoLigado();
      if (progressoFixo) redesenharProgresso();
      else prenderProgresso(media);
      return;
    }
    progressoLigado = true;
    salvarProgressoLigado();
    prenderProgresso(media);
  }

  /*
   * ⇧V (modo normal): alterna o modo do progresso entre texto (quanto falta)
   * e barra, como trocar o placar do estádio entre números e gráfico. Com o
   * progresso ligado, só redesenha; desligado, liga já no modo novo (trocar
   * algo que não aparece não serviria para nada). A escolha fica salva.
   */
  function alternarModoProgresso (media) {
    alternarProgressoFixo(media, !progressoComTexto);
  }

  /* 0 a 9: vai para 0% a 90% do vídeo */
  function jumpToPercent (media, tenth) {
    const d = duracao(media);
    if (!d) {
      showTip('Duração Desconhecida');
      return;
    }
    irPara(media, d * tenth / 10);
    showTip('Posição: ' + tenth * 10 + '%');
  }

  /*
   * Avisa o vídeo, logo antes do play, que ele veio de um atalho deste
   * script. O script do X usa o aviso para não confundir esse play com o
   * autoplay e pausar o vídeo (o X pausa os vídeos fora do post ativo).
   * O evento não leva dado nenhum e não borbulha.
   */
  function avisarPlay (media) {
    try { media.dispatchEvent(new CustomEvent('controle-de-video-tocar')); } catch (err) { /* ignora */ }
  }

  function togglePlay (media) {
    const play = media.paused || media.ended;
    /* Play pelo K no modo normal: sempre com som (no alternativo, vale o mudo salvo) */
    const tirouMudo = play && OPCOES.kTiraMudo && !MODO_ALT && tirarMudo(media);
    const avisoPlay = tirouMudo ? 'Reproduzindo · Som' : 'Reproduzindo';

    if (IS_MEGA) {
      const btn = megaIniciado() ? megaBotao('.video-controls .playpause') : megaBotao('.play-video-button');
      if (btn) {
        btn.click();
        if (play) showTip(avisoPlay);
        else showTip('Pausado');
        return;
      }
    }

    if (play) {
      avisarPlay(media);
      const p = media.play();
      if (p && p.catch) p.catch((err) => log('falha ao reproduzir', err));
      showTip(avisoPlay);
    } else {
      media.pause();
      showTip('Pausado');
    }
  }

  /*
   * Segurar K: um toque rápido reproduz ou pausa (ao soltar a tecla); segurar
   * por mais de TEMPO_SEGURAR ms dobra a velocidade atual sem salvá-la. Ao
   * soltar, a velocidade anterior volta e, se o vídeo estava pausado, ele pausa
   * de novo.
   */
  let segurando = null; /* { media, code, timer, ativo, rateAntes, rateSegurando, pausadoAntes, aviso } */

  /* Velocidade dobrada; no MEGA, a velocidade mais próxima da lista do player (para o ícone ficar certo) */
  function velocidadeDobrada (rate) {
    const alvo = Math.min(RATE_MAX, rate * FATOR_SEGURAR);
    if (IS_MEGA) return MEGA_SPEEDS.reduce((a, b) => (Math.abs(b - alvo) < Math.abs(a - alvo) ? b : a));
    return roundRate(alvo);
  }

  function trocarVelocidadeSemSalvar (media, rate) {
    if (IS_MEGA) megaSetSpeed(media, rate);
    else media.playbackRate = rate;
  }

  function reproduzirOuPausar (media, tocar) {
    if (IS_MEGA) {
      const btn = megaBotao('.video-controls .playpause');
      if (btn) {
        if (tocar === (media.paused || media.ended)) btn.click();
        return;
      }
    }
    if (tocar) {
      avisarPlay(media);
      const p = media.play();
      if (p && p.catch) p.catch((err) => log('falha ao reproduzir', err));
    } else {
      media.pause();
    }
  }

  /* Texto do aviso com o K segurado */
  const textoSegurando = (s) => 'Velocidade: ' + formatRate(s.rateSegurando);

  function comecarSegurar (media, code) {
    terminarSegurar(false);
    segurando = { media, code, ativo: false, rateAntes: 1, rateSegurando: FATOR_SEGURAR, pausadoAntes: false };
    segurando.timer = setTimeout(() => {
      const s = segurando;
      if (!s) return;
      if (!s.media.isConnected) { segurando = null; return; } /* o vídeo saiu da página: soltar não faz nada */
      s.ativo = true;
      s.rateAntes = s.media.playbackRate || 1;
      s.rateSegurando = velocidadeDobrada(s.rateAntes);
      s.pausadoAntes = s.media.paused || s.media.ended;
      trocarVelocidadeSemSalvar(s.media, s.rateSegurando);
      if (s.pausadoAntes) reproduzirOuPausar(s.media, true);
      s.aviso = textoSegurando(s);
      showTip(s.aviso, true);
      mostrarProgressoDoK(s.media);
      log('segurando K:', s.rateSegurando, s.media);
    }, TEMPO_SEGURAR);
  }

  /* soltou = true: a tecla foi solta; false: cancelado (troca de janela, por exemplo) */
  function terminarSegurar (soltou) {
    const s = segurando;
    if (!s) return;
    segurando = null;
    clearTimeout(s.timer);
    if (s.ativo) {
      esconderProgressoDoK();
      trocarVelocidadeSemSalvar(s.media, s.rateAntes);
      if (s.pausadoAntes) reproduzirOuPausar(s.media, false);
      /* A velocidade dobrada desliga: o aviso fixo some; só avisa se o vídeo voltou a ficar pausado */
      if (s.pausadoAntes) showTip('Pausado');
      else esconderAvisoDe(s.aviso);
      log('soltou K: volta para', s.rateAntes, s.media);
    } else if (soltou) {
      togglePlay(s.media);
    }
  }

  function aoSoltarTecla (event) {
    if (!segurando || event.code !== segurando.code) return;
    stop(event);
    terminarSegurar(true);
  }

  function togglePip (media) {
    const ativado = () => showTip('Picture in Picture');
    const desativado = () => esconderAvisoDe('Picture in Picture');
    const falhou = (err) => {
      log('falha no Picture in Picture', err);
      showTip('Picture in Picture Indisponível');
    };

    if (document.pictureInPictureElement) {
      document.exitPictureInPicture().then(desativado, falhou);
      return;
    }

    /* Safari: API própria do WebKit quando a padrão não está disponível */
    const webkitPip = typeof media.webkitSetPresentationMode === 'function' &&
      (!media.webkitSupportsPresentationMode || media.webkitSupportsPresentationMode('picture-in-picture'));
    if (webkitPip && (!document.pictureInPictureEnabled || media.webkitPresentationMode === 'picture-in-picture')) {
      const sair = media.webkitPresentationMode === 'picture-in-picture';
      media.webkitSetPresentationMode(sair ? 'inline' : 'picture-in-picture');
      if (sair) desativado();
      else ativado();
      return;
    }

    if (media.requestPictureInPicture) {
      if (media.disablePictureInPicture) media.disablePictureInPicture = false;
      media.requestPictureInPicture().then(ativado, falhou);
    } else {
      falhou('sem suporte');
    }
  }

  function youtubeButton (media, selector) {
    if (!IS_YOUTUBE) return null;
    const player = media.closest('.html5-video-player');
    const btn = player && player.querySelector(selector);
    return btn && btn.offsetParent !== null ? btn : null;
  }

  /* Botão de mudo do próprio player (YouTube e MEGA), que também devolve o volume anterior */
  function muteButton (media) {
    if (IS_YOUTUBE) return youtubeButton(media, '.ytp-mute-button');
    if (IS_MEGA && megaIniciado()) return megaBotao('.video-controls .v-btn.mute');
    return null;
  }

  /* Sem som: mudo ligado ou volume em zero */
  const isSilent = (m) => m.muted || m.volume === 0;

  /*
   * M: alterna, como no YouTube. Sem som → liga o
   * som (tira o mudo e, se o volume estiver em zero, sobe para
   * MUTE_RESTORE_VOLUME); com som → mudo.
   */
  /* Tira o mudo (pelo botão do player, se houver, para o site acompanhar). Devolve true se o vídeo estava sem som */
  function tirarMudo (media) {
    if (!isSilent(media)) return false;
    const btn = muteButton(media);
    if (btn) btn.click();
    if (isSilent(media)) {
      media.muted = false;
      if (media.volume === 0) {
        media.volume = MUTE_RESTORE_VOLUME;
        if (volumeSalvo === 0) salvarVolume(MUTE_RESTORE_VOLUME); /* o volume salvo em 0% não deixa o próximo vídeo mudo de novo */
      }
    }
    log('play pelo K: mudo desligado', media);
    return true;
  }

  function toggleMute (media) {
    const wantSound = isSilent(media);
    /* Aviso nos dois sentidos: "Mudo" (alto-falante riscado) e "Som" (alto-falante com ondas) */
    const tip = () => {
      salvarMudo(isSilent(media));
      showTip(isSilent(media) ? 'Mudo' : 'Som');
    };

    const btn = muteButton(media);
    if (btn) {
      btn.click();
      setTimeout(tip, 150);
      return;
    }

    if (wantSound) {
      media.muted = false;
      if (media.volume === 0) {
        media.volume = MUTE_RESTORE_VOLUME;
        if (volumeSalvo === 0) salvarVolume(MUTE_RESTORE_VOLUME); /* o volume salvo em 0% não deixa o próximo vídeo mudo de novo */
      }
    } else {
      media.muted = true;
    }
    tip();
  }

  /*
   * ↑ e ↓ (desde a v0.40): volume de 10 em 10%, de 0% a 100%. Com o vídeo sem
   * som (mudo), o ↑ tira o mudo e sobe a partir de 0%. No YouTube, usa o
   * próprio player (setVolume), quando ele está ao alcance do script, para a
   * barra de volume do site acompanhar; senão, muda o volume do vídeo direto.
   */
  function playerDoYouTube (media) {
    if (!IS_YOUTUBE) return null;
    const p = media.closest('.html5-video-player');
    return p && typeof p.setVolume === 'function' ? p : null;
  }

  function definirVolume (media, vol) {
    const yt = playerDoYouTube(media);
    if (yt) {
      try {
        yt.setVolume(Math.round(vol * 100));
        if (vol > 0 && typeof yt.unMute === 'function' && media.muted) yt.unMute();
      } catch (err) { log('o player do YouTube recusou o volume', err); }
    }
    if (Math.abs(media.volume - vol) > 0.005) media.volume = vol;
    if (vol > 0 && media.muted) media.muted = false;
  }

  function mudarVolume (media, direcao) {
    if (media.muted) {
      /* Mudo: o ↓ não mexe (nem no volume salvo); o ↑ tira o mudo no volume que o vídeo já tinha (0% vira 10%) */
      if (direcao < 0) {
        showTip('Mudo');
        return;
      }
      const vol = Math.max(0.1, Math.round(media.volume * 10) / 10);
      definirVolume(media, vol);
      salvarVolume(vol);
      salvarMudo(false); /* com a memória do ⇧M ligada, o som fica guardado */
      showTip('Volume: ' + Math.round(vol * 100) + '%');
      return;
    }
    const atual = Math.round(media.volume * 10) / 10;
    const novo = Math.max(0, Math.min(1, Math.round((atual + direcao * 0.1) * 10) / 10));
    if (novo !== atual) definirVolume(media, novo);
    salvarVolume(novo);
    showTip('Volume: ' + Math.round(novo * 100) + '%');
  }

  /* Vídeo novo: recebe o volume salvo (sem aviso; o mudo não muda) */
  function aplicarVolumeSalvo (v) {
    if (!OPCOES.setasVolume || volumeSalvo === null || (IS_MEGA && !megaVideoPrincipal(v))) return;
    if (Math.abs(v.volume - volumeSalvo) < 0.005) return;
    definirVolume(v, volumeSalvo);
    log('volume salvo aplicado', volumeSalvo, v);
  }

  /* A resposta do AdGuard chegou depois: vale para os vídeos que já começaram com o volume de antes */
  function reaplicarVolume (antes) {
    if (!enabled) return;
    for (const v of document.getElementsByTagName('video')) {
      if (!fontesVistas.has(v) || v.ended) continue;
      if (antes !== null && Math.abs(v.volume - antes) > 0.005) continue; /* você (ou o site) mudou nesse meio-tempo */
      aplicarVolumeSalvo(v);
    }
  }

  /* --- F: tela cheia no player do site */

  /*
   * 1. Procura o botão de tela cheia do próprio player, começando pelo que está
   *    mais perto do vídeo, e clica nele (o site continua no controle).
   * 2. Sem botão, ou se o botão não abrir a tela cheia, põe em tela cheia a
   *    caixa do player (o elemento em volta do vídeo, do mesmo tamanho dele).
   * 3. Sem caixa, usa a tela cheia nativa (a mesma do ⇧F).
   */
  const TEXTO_TELA_CHEIA = /full[\s-]?screen|tela cheia|ecr[ãa] inteiro|plein[\s-][ée]cran|pantalla completa|vollbild/i;
  const MARCA_TELA_CHEIA = 'data-controle-de-video-tela-cheia';

  /*
   * Estilos do script (tela cheia, tela cheia sem controles e cursor). Pense
   * num aviso colado com fita própria em vez de pregado na parede do site: a
   * regra vai numa folha construída (new CSSStyleSheet + adoptedStyleSheets),
   * que a proteção de estilos de alguns sites (CSP sem 'unsafe-inline' em
   * style-src) não bloqueia; um <style> comum, nesses sites, seria ignorado
   * em silêncio. Sem esse recurso no navegador, vai um <style> comum de
   * reserva, com id "controle-de-video-…" (o Modo Escuro reconhece os estilos
   * dos scripts pelo id e não mexe neles). Cada folha é montada uma vez por
   * raiz (a página ou um shadow DOM); a cada uso, só confere se continua
   * adotada, porque o site pode trocar a lista de folhas.
   */
  const folhasPorRaiz = new WeakMap(); /* raiz → Map(nome → { folha, estilo }) */

  function usarEstilo (nome, css, raiz) {
    raiz = raiz || document;
    try {
      let daRaiz = folhasPorRaiz.get(raiz);
      if (!daRaiz) { daRaiz = new Map(); folhasPorRaiz.set(raiz, daRaiz); }
      let e = daRaiz.get(nome);
      if (!e) {
        e = { folha: null, estilo: null };
        try {
          if (typeof CSSStyleSheet === 'function' && 'adoptedStyleSheets' in raiz) {
            e.folha = new CSSStyleSheet();
            e.folha.replaceSync(css);
          }
        } catch (err) {
          e.folha = null;
          log('folha construída indisponível; vai o <style> comum', err);
        }
        daRaiz.set(nome, e);
      }
      if (e.folha) {
        try {
          const atuais = Array.from(raiz.adoptedStyleSheets || []);
          if (!atuais.includes(e.folha)) raiz.adoptedStyleSheets = atuais.concat(e.folha);
          return;
        } catch (err) {
          log('não consegui usar a folha construída; vai o <style> comum', err);
          e.folha = null;
        }
      }
      if (!e.estilo) {
        e.estilo = document.createElement('style');
        e.estilo.id = 'controle-de-video-' + nome;
        e.estilo.textContent = css;
      }
      if (!e.estilo.isConnected) (raiz === document ? (document.head || document.documentElement) : raiz).appendChild(e.estilo);
    } catch (err) {
      log('não consegui pôr o estilo ' + nome, err);
    }
  }

  function ehBotaoTelaCheia (el) {
    if (el === aviso || (aviso && aviso.contains(el))) return false;
    if (caixaProgresso.el && (el === caixaProgresso.el || caixaProgresso.el.contains(el))) return false;
    if (caixaBarra.el && (el === caixaBarra.el || caixaBarra.el.contains(el))) return false;
    const texto = [el.getAttribute('aria-label'), el.getAttribute('title'), el.getAttribute('data-title'),
      el.getAttribute('data-tooltip'), typeof el.className === 'string' ? el.className : ''].join(' ');
    if (!TEXTO_TELA_CHEIA.test(texto)) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  function botaoTelaCheiaDoSite (media) {
    let el = media.parentElement;
    for (let n = 0; el && el !== document.body && el !== document.documentElement && n < 8; n++, el = el.parentElement) {
      const candidatos = el.querySelectorAll('button, [role="button"], [class*="fullscreen" i], [class*="full-screen" i]');
      for (const c of candidatos) {
        if (ehBotaoTelaCheia(c)) return c;
      }
    }
    return null;
  }

  /* Caixa do player: o elemento mais alto em volta do vídeo com quase o mesmo tamanho dele */
  function caixaDoPlayer (media) {
    const rv = media.getBoundingClientRect();
    if (!rv.width || !rv.height) return null;
    let caixa = null;
    let el = media.parentElement;
    while (el && el !== document.body && el !== document.documentElement) {
      const r = el.getBoundingClientRect();
      if (r.width > rv.width * 1.25 + 4 || r.height > rv.height * 1.25 + 4) break;
      caixa = el;
      el = el.parentElement;
    }
    return caixa;
  }

  function prepararEstiloTelaCheia () {
    usarEstilo('tela-cheia',
      '[' + MARCA_TELA_CHEIA + ']:fullscreen { background: #000 !important; width: 100% !important; height: 100% !important; }' +
      '[' + MARCA_TELA_CHEIA + ']:fullscreen video { width: 100% !important; height: 100% !important; max-width: none !important; max-height: none !important; object-fit: contain !important; }');
  }

  function aoSairTelaCheiaDaCaixa () {
    if (fullscreenElement()) return;
    document.querySelectorAll('[' + MARCA_TELA_CHEIA + ']').forEach((el) => el.removeAttribute(MARCA_TELA_CHEIA));
    document.removeEventListener('fullscreenchange', aoSairTelaCheiaDaCaixa);
    document.removeEventListener('webkitfullscreenchange', aoSairTelaCheiaDaCaixa);
  }

  function telaCheiaDaCaixa (media) {
    const caixa = caixaDoPlayer(media);
    const request = caixa && (caixa.requestFullscreen || caixa.webkitRequestFullscreen);
    if (!request) {
      toggleFullscreen(media);
      return;
    }
    prepararEstiloTelaCheia();
    caixa.setAttribute(MARCA_TELA_CHEIA, '');
    document.addEventListener('fullscreenchange', aoSairTelaCheiaDaCaixa);
    document.addEventListener('webkitfullscreenchange', aoSairTelaCheiaDaCaixa);
    depoisDaTroca(request.call(caixa), 'Tela Cheia', () => caixa.removeAttribute(MARCA_TELA_CHEIA));
  }

  function toggleTelaCheiaDoSite (media) {
    if (fullscreenElement() || media.webkitDisplayingFullscreen) {
      toggleFullscreen(media); /* sair funciona igual nos dois casos */
      return;
    }
    const botao = botaoTelaCheiaDoSite(media);
    if (!botao) {
      telaCheiaDaCaixa(media);
      return;
    }
    log('botão de tela cheia do site', botao);
    botao.click();
    setTimeout(() => {
      if (fullscreenElement() || media.webkitDisplayingFullscreen) showTip('Tela Cheia');
      else telaCheiaDaCaixa(media);
    }, 400);
  }

  /* --- tela cheia no player do próprio navegador */

  /*
   * Tela cheia nativa, só com a imagem: o Safari, quando o próprio vídeo vai para
   * a tela cheia, usa o player do sistema, com uma barra que nem o atributo
   * controls nem o CSS alcançam. Por isso, quem vai para a tela cheia é o
   * elemento logo em volta do vídeo (a "moldura"), como um quadro na parede:
   * tudo o que está na moldura fica invisível (os controles do site também),
   * menos o vídeo, que ocupa a tela inteira sobre fundo preto, sem controles.
   * Ao sair, os controles voltam como estavam.
   */
  let controlesDesligados = null; /* vídeo em que o script tirou os controles */
  const MARCA_SEM_CONTROLES = 'data-controle-de-video-sem-controles';
  const MARCA_MOLDURA = 'data-controle-de-video-so-o-video';
  let cssSemControles = null; /* montado no primeiro uso */

  /*
   * Legendas que o site desenha por cima do vídeo (fora do <video>). Não há um
   * jeito geral de reconhecê-las, então a lista é de players conhecidos. As
   * legendas do próprio navegador (faixas <track>) ficam dentro do vídeo e
   * nunca sumiram.
   */
  const LEGENDAS_DO_SITE = [
    '.ytp-caption-window-container', /* YouTube */
    '.vjs-text-track-display', /* video.js */
    '.plyr__captions', /* Plyr */
    '.jw-captions', /* JW Player */
    '.shaka-text-container' /* Shaka Player */
  ];
  const SELETOR_LEGENDAS = LEGENDAS_DO_SITE.join(', ');

  /* Prepara a moldura e devolve o elemento que vai para a tela cheia (a moldura ou, sem ela, o vídeo) */
  function esconderControles (media) {
    if (!cssSemControles) {
      const m = '[' + MARCA_MOLDURA + ']:fullscreen';
      /* As legendas e o que há dentro delas ficam de fora da regra que esconde */
      const semLegendas = OPCOES.legendasEmTelaCheiaNativa
        ? LEGENDAS_DO_SITE.map((l) => ':not(' + l + '):not(' + l + ' *)').join('') : '';
      const mostrarLegendas = OPCOES.legendasEmTelaCheiaNativa
        ? LEGENDAS_DO_SITE.map((l) => m + ' ' + l + ', ' + m + ' ' + l + ' *').join(', ') + ' { visibility: visible !important; }' +
          m + ' ' + LEGENDAS_DO_SITE.join(', ' + m + ' ') + ' { z-index: 2147483647 !important; }' : ''; /* acima do vídeo, que fica em z-index 2147483646 */
      cssSemControles =
        m + ' { background: #000 !important; }' +
        m + ' *:not(video):not(#controle-de-video-aviso):not(#controle-de-video-aviso *):not(#controle-de-video-progresso):not(#controle-de-video-progresso *):not(#controle-de-video-barra):not(#controle-de-video-barra *)' + semLegendas + ' { visibility: hidden !important; }' +
        mostrarLegendas +
        m + ' video[' + MARCA_SEM_CONTROLES + '] { visibility: visible !important; position: fixed !important; inset: 0 !important;' +
        ' width: 100vw !important; height: 100vh !important; max-width: none !important; max-height: none !important; margin: 0 !important;' +
        ' transform: none !important; object-fit: contain !important; background: #000 !important; z-index: 2147483646 !important; }';
    }
    usarEstilo('sem-controles', cssSemControles);
    media.setAttribute(MARCA_SEM_CONTROLES, '');
    if (media.controls) {
      media.controls = false;
      controlesDesligados = media;
    }
    let moldura = media.parentElement;
    /*
     * Se o player desenha as legendas fora do elemento em volta do vídeo (no
     * YouTube, a caixa das legendas é vizinha da caixa do vídeo), a moldura
     * sobe até o primeiro elemento que também contém as legendas; senão elas
     * nem entrariam na tela cheia.
     */
    if (OPCOES.legendasEmTelaCheiaNativa && moldura) {
      try {
        const caixa = caixaDoPlayer(media) || moldura;
        const legendas = caixa.querySelector(SELETOR_LEGENDAS);
        if (legendas && !moldura.contains(legendas)) {
          let el = moldura;
          while (el && !el.contains(legendas)) el = el.parentElement;
          if (el && el !== document.body && el !== document.documentElement) moldura = el;
        }
      } catch (err) { /* sem legendas: moldura como antes */ }
    }
    if (!moldura || moldura === document.body || moldura === document.documentElement ||
      !(moldura.requestFullscreen || moldura.webkitRequestFullscreen)) return media;
    moldura.setAttribute(MARCA_MOLDURA, '');
    return moldura;
  }

  function restaurarControles () {
    if (controlesDesligados) {
      controlesDesligados.controls = true;
      controlesDesligados = null;
    }
    document.querySelectorAll('[' + MARCA_SEM_CONTROLES + '], [' + MARCA_MOLDURA + ']').forEach((el) => {
      el.removeAttribute(MARCA_SEM_CONTROLES);
      el.removeAttribute(MARCA_MOLDURA);
    });
  }

  function onFullscreenChange () {
    if (fullscreenElement()) return;
    restaurarControles();
    document.removeEventListener('fullscreenchange', onFullscreenChange);
    document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
  }

  /* O aviso só aparece depois que a troca aconteceu de fato; sem texto (ao sair), só avisa se falhar */
  function depoisDaTroca (resultado, texto, aoFalhar) {
    if (resultado && resultado.then) {
      resultado.then(() => { if (texto) setTimeout(() => showTip(texto), 100); }, (err) => {
        log('tela cheia recusada', err);
        if (aoFalhar) aoFalhar();
        showTip('Tela Cheia Não Permitida');
      });
    } else {
      if (texto) setTimeout(() => showTip(texto), 300); /* Safari antigo não devolve promessa */
    }
  }

  function toggleFullscreen (media) {
    if (fullscreenElement()) {
      esconderAvisoDe('Tela Cheia');
      depoisDaTroca(sairDeTudo(), '');
      return;
    }
    if (media.webkitDisplayingFullscreen && media.webkitExitFullscreen) {
      esconderAvisoDe('Tela Cheia');
      media.webkitExitFullscreen();
      return;
    }

    const alvo = esconderControles(media);

    const request = alvo.requestFullscreen || alvo.webkitRequestFullscreen;
    if (request) {
      document.addEventListener('fullscreenchange', onFullscreenChange);
      document.addEventListener('webkitfullscreenchange', onFullscreenChange);
      depoisDaTroca(request.call(alvo), 'Tela Cheia', restaurarControles);
      return;
    }

    /* Safari sem a API padrão: tela cheia própria do vídeo (sem avisos durante ela) */
    if (media.webkitEnterFullscreen) {
      media.addEventListener('webkitendfullscreen', restaurarControles, { once: true });
      media.webkitEnterFullscreen();
    } else {
      restaurarControles();
    }
  }


  /* Sai de todos os níveis de tela cheia de uma vez */
  function sairDeTudo () {
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    if (!exit) return Promise.resolve();
    let voltas = 0;
    const sair = () => {
      if (!fullscreenElement() || voltas++ > 3) return Promise.resolve();
      let r;
      try { r = exit.call(document); } catch (err) { return Promise.reject(err); }
      return (r && r.then ? r : new Promise((ok) => setTimeout(ok, 300))).then(sair);
    };
    return sair();
  }

  /*
   * ⇧F escolhe o modo da tela cheia, sem abrir a tela cheia; o F abre no modo
   * escolhido. Como escolher o uniforme antes de entrar em campo: o ⇧F só troca
   * o uniforme, e quem entra em campo é o F. Modo "site": os controles do site
   * (o botão de tela cheia do player ou a caixa em volta do vídeo). Modo
   * "nativa": o próprio vídeo, com os controles do navegador.
   */
  function abrirTelaCheiaNoModo (media) {
    if (fullscreenElement() || media.webkitDisplayingFullscreen) {
      toggleFullscreen(media); /* sair funciona igual nos dois modos */
      return;
    }
    if (modoTelaCheia === 'nativa') toggleFullscreen(media);
    else toggleTelaCheiaDoSite(media);
  }

  function escolherModoTelaCheia () {
    modoTelaCheia = modoTelaCheia === 'nativa' ? 'site' : 'nativa'; /* 'site' continua sendo o nome guardado; no aviso, "Padrão" */
    salvarModoTelaCheia();
    esconderAvisoDe('Tela Cheia: Nativa');
    esconderAvisoDe('Tela Cheia: Padrão');
    showTip(modoTelaCheia === 'nativa' ? 'Tela Cheia: Nativa' : 'Tela Cheia: Padrão');
  }

  /* ------------------------------------------------------------ girar */

  /*
   * Z gira o vídeo 90° para a esquerda e X, 90° para a direita (⇧Z e ⇧X no
   * modo alternativo). Quatro posições, em volta (desde a v0.29; antes, só
   * -90°, 0° e 90°): virado à esquerda (-90°), normal (0°), virado à direita
   * (90°) e de cabeça para baixo (180°). X a partir de 90° vai para 180°, e
   * de 180° para -90°; Z faz o caminho inverso.
   * Como virar um porta-retratos na mesa: a imagem é a mesma, só muda a
   * posição. Na prática, o vídeo recebe transform: rotate() e uma escala que
   * faz a imagem girada preencher o espaço do player (ou a tela, em tela
   * cheia) até encostar nas bordas, sem cortar nada. A escala usa o formato
   * da própria imagem do vídeo (videoWidth × videoHeight), e não só o da caixa
   * do player: um vídeo em pé, mostrado com faixas pretas dos lados, deitado
   * passa a ocupar a largura toda. Enquanto girado, o vídeo é recortado na
   * área da imagem (clip-path) e o fundo dele fica transparente, para as
   * faixas e a caixa aumentada não cobrirem a página fora do player. Vale só para
   * o vídeo atual: um vídeo novo começa normal. Os controles do site não
   * giram; o Picture in Picture mostra o vídeo sem girar.
   */
  const rotacoes = new Map(); /* vídeo → { graus, transformAntes, prioridadeAntes, fundoAntes, fundoPrioridadeAntes } */

  /*
   * Escala para a imagem girada caber no espaço W × H: a imagem (vw × vh) hoje
   * aparece com a escala s0 (object-fit: contain, o padrão; cover usa a maior);
   * girada, ela vira vh × vw e cabe com s1. A escala do transform é s1 / s0.
   */
  /*
   * Devolve o transform e o recorte. O recorte (clip-path) deixa só a área da
   * imagem, para a caixa do vídeo aumentada não cobrir (nem bloquear os
   * cliques de) o que fica acima e abaixo do player.
   * Espaço que a imagem girada preenche: em tela cheia, a tela inteira (alguns
   * sites, na tela cheia deles, deixam o vídeo menor que a tela, para os
   * controles); dentro de um player embutido (iframe), a área do player; nos
   * outros casos, a caixa do próprio vídeo. Quando o espaço é a tela, o vídeo
   * também é levado ao centro dela.
   */
  function medidasDaRotacao (media) {
    const W = media.offsetWidth;
    const H = media.offsetHeight;
    const vw = media.videoWidth || W;
    const vh = media.videoHeight || H;
    if (!W || !H || !vw || !vh) return { transform: '', recorte: 'none' };
    /* Enquanto girado, o vídeo fica com object-fit: contain (a imagem inteira, sem cortes), mesmo em sites que usam cover, como o YouTube */
    const caber = Math.min;

    /* Centro do vídeo sem o nosso transform (mede com o transform desligado por um instante) */
    const antes = media.style.getPropertyValue('transform');
    const prioridade = media.style.getPropertyPriority('transform');
    const r = semReducao(media, () => {
      media.style.setProperty('transform', 'none', 'important');
      const caixa = media.getBoundingClientRect();
      media.style.setProperty('transform', antes, prioridade);
      return caixa;
    });
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;

    const usarTela = Boolean(fullscreenElement()) || EM_IFRAME;
    const aw = usarTela ? window.innerWidth : W;
    const ah = usarTela ? window.innerHeight : H;
    const dx = usarTela ? window.innerWidth / 2 - cx : 0;
    const dy = usarTela ? window.innerHeight / 2 - cy : 0;

    const s0 = caber(W / vw, H / vh); /* escala da imagem hoje, dentro da caixa do vídeo */
    /* Deitada (±90°), a imagem troca largura e altura; de cabeça para baixo (180°), não */
    const deitado = Math.abs((rotacoes.get(media) || {}).graus || 0) === 90;
    const s1 = deitado ? caber(aw / vh, ah / vw) : caber(aw / vw, ah / vh); /* escala da imagem girada, dentro do espaço */
    const lado = Math.max(0, (W - vw * s0) / 2);
    const topo = Math.max(0, (H - vh * s0) / 2);
    const mover = Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5 ? 'translate(' + dx.toFixed(1) + 'px, ' + dy.toFixed(1) + 'px) ' : '';
    return {
      transform: mover + 'rotate(%Gdeg) scale(' + (s1 / s0).toFixed(4) + ')',
      recorte: 'inset(' + topo.toFixed(1) + 'px ' + lado.toFixed(1) + 'px)'
    };
  }

  function aplicarRotacao (media) {
    const r = rotacoes.get(media);
    if (!r) return;
    const m = medidasDaRotacao(media);
    if (!m.transform) return;
    media.style.setProperty('object-fit', 'contain', 'important');
    media.style.setProperty('transform', m.transform.replace('%G', String(r.graus)), 'important');
    /* Guarda o valor como o navegador o escreveu (ele normaliza números: "21.0px" vira "21px"); senão a vigia acharia que o giro sumiu e aplicaria de novo sem parar */
    r.esperado = media.style.getPropertyValue('transform');
    media.style.setProperty('background-color', 'transparent', 'important');
    media.style.setProperty('clip-path', m.recorte, 'important');
    /* Girado em tela cheia, a imagem muda de tamanho: a redução é medida de novo */
    if (reduzidos.has(media)) aplicarReducao(media);
  }

  /*
   * Alguns sites reescrevem o estilo do vídeo e apagam o giro (o YouTube, ao
   * trocar o modo do player). Como um árbitro que recoloca a bola no lugar:
   * enquanto o vídeo estiver girado, se o giro sumir, ele é aplicado de novo.
   */
  let vigiaRotacao = null;
  function vigiarEstilo (media, ligar) {
    if (typeof MutationObserver !== 'function') return;
    if (!vigiaRotacao) {
      vigiaRotacao = new MutationObserver((registros) => {
        const vistos = new Set();
        for (const reg of registros) {
          const v = reg.target;
          if (vistos.has(v)) continue;
          vistos.add(v);
          const r = rotacoes.get(v);
          if (!r || !r.esperado) continue;
          if (v.style.getPropertyValue('transform') !== r.esperado || v.style.getPropertyPriority('transform') !== 'important' ||
            v.style.getPropertyValue('object-fit') !== 'contain') {
            log('o site apagou o giro: aplicado de novo', v);
            aplicarRotacao(v);
          }
        }
      });
    }
    if (ligar) vigiaRotacao.observe(media, { attributes: true, attributeFilter: ['style'] });
  }

  function reaplicarRotacoes () {
    for (const [v] of rotacoes) {
      if (!v.isConnected) zerarRotacao(v);
      else aplicarRotacao(v);
    }
  }

  /* Na troca de tela cheia, o site pode redimensionar o vídeo logo depois: mede de novo no quadro seguinte também */
  function aoTrocarTelaCheiaGirado () {
    /*
     * Saiu da tela cheia: o giro só é feito nela (Z e X não agem fora), então o
     * vídeo volta ao normal, como o tamanho do ⇧↑.
     */
    if (!telaCheiaAtual()) {
      for (const [v] of rotacoes) zerarRotacao(v);
      return;
    }
    reaplicarRotacoes();
    requestAnimationFrame(reaplicarRotacoes);
  }

  /* O site mudou o tamanho da caixa do vídeo (por exemplo, ao entrar na tela cheia dele): mede de novo */
  let observadorRotacao = null;
  function observarTamanho (media, ligar) {
    if (typeof ResizeObserver !== 'function') return;
    if (!observadorRotacao) {
      observadorRotacao = new ResizeObserver((entradas) => {
        for (const e of entradas) aplicarRotacao(e.target);
      });
    }
    if (ligar) observadorRotacao.observe(media);
    else observadorRotacao.unobserve(media);
  }

  function aoMudarTamanhoDaImagem (event) {
    aplicarRotacao(event.target);
  }

  let ouvindoRotacao = false;
  function ouvirRotacao (ligar) {
    if (ligar === ouvindoRotacao) return;
    ouvindoRotacao = ligar;
    const metodo = ligar ? 'addEventListener' : 'removeEventListener';
    /* Mede de novo só quando o tamanho pode ter mudado: janela redimensionada ou tela cheia */
    /* Em quadro (iframe), a tela cheia posta pela página principal só aparece como mudança de tamanho */
    window[metodo]('resize', EM_IFRAME ? aoTrocarTelaCheiaGirado : reaplicarRotacoes);
    document[metodo]('fullscreenchange', aoTrocarTelaCheiaGirado);
    document[metodo]('webkitfullscreenchange', aoTrocarTelaCheiaGirado);
  }

  function zerarRotacao (media) {
    const r = rotacoes.get(media);
    if (!r) return;
    rotacoes.delete(media);
    media.removeEventListener('resize', aoMudarTamanhoDaImagem);
    observarTamanho(media, false);
    r.esperado = null; /* a vigia ignora este vídeo daqui em diante */
    media.style.removeProperty('object-fit');
    if (r.ajusteAntes) media.style.setProperty('object-fit', r.ajusteAntes, r.ajustePrioridadeAntes);
    media.style.removeProperty('transform');
    if (r.transformAntes) media.style.setProperty('transform', r.transformAntes, r.prioridadeAntes);
    media.style.removeProperty('background-color');
    if (r.fundoAntes) media.style.setProperty('background-color', r.fundoAntes, r.fundoPrioridadeAntes);
    media.style.removeProperty('clip-path');
    if (r.recorteAntes) media.style.setProperty('clip-path', r.recorteAntes, r.recortePrioridadeAntes);
    if (!rotacoes.size) ouvirRotacao(false);
    if (reduzidos.has(media)) aplicarReducao(media);
  }

  function girar (media, sentido) {
    const atual = rotacoes.has(media) ? rotacoes.get(media).graus : 0;
    /* Dá a volta: -90, 0, 90, 180 (270 vira -90, e -180 vira 180) */
    let graus = ((atual + sentido * 90) % 360 + 360) % 360;
    if (graus > 180) graus -= 360;
    if (graus === 0) {
      zerarRotacao(media);
    } else if (graus !== atual) {
      if (!rotacoes.has(media)) {
        rotacoes.set(media, {
          graus,
          transformAntes: media.style.getPropertyValue('transform'),
          prioridadeAntes: media.style.getPropertyPriority('transform'),
          fundoAntes: media.style.getPropertyValue('background-color'),
          fundoPrioridadeAntes: media.style.getPropertyPriority('background-color'),
          recorteAntes: media.style.getPropertyValue('clip-path'),
          recortePrioridadeAntes: media.style.getPropertyPriority('clip-path'),
          ajusteAntes: media.style.getPropertyValue('object-fit'),
          ajustePrioridadeAntes: media.style.getPropertyPriority('object-fit')
        });
        /* O formato da imagem pode chegar depois (metadados) ou mudar (troca de qualidade): mede de novo */
        media.addEventListener('resize', aoMudarTamanhoDaImagem);
        observarTamanho(media, true);
        vigiarEstilo(media, true);
      } else {
        rotacoes.get(media).graus = graus;
      }
      aplicarRotacao(media);
      ouvirRotacao(true);
    }
    showTip('Rotação: ' + graus + '°');
    log('rotação', graus, media);
  }

  /* ------------------------------------------------------------ tela cheia com 90% a 10% */

  /*
   * ⇧↓ (só em tela cheia) diminui a imagem do vídeo um degrau de 10%: 90%, 80%…
   * até 10% do tamanho da tela, sempre no centro; ⇧↑ aumenta um degrau, até o
   * tamanho normal. É como dar dois passos para trás no
   * cinema: a tela é a mesma, mas a imagem inteira cabe no olhar. Na prática,
   * o script usa as propriedades scale e translate do CSS, que são separadas
   * do transform: elas se somam ao giro (Z/X) e ao que o site já faz com o
   * vídeo, sem apagá-los. Os controles do site continuam do tamanho normal.
   * Ao sair da tela cheia, o vídeo volta ao normal sozinho.
   */
  /* Os degraus (TAMANHOS) ficam junto das escolhas salvas, lá em cima */
  const reduzidos = new Map(); /* vídeo → { fator, escala, mover, brutos, valores de antes } */

  /* Mede o vídeo como se a redução não existisse (desliga por um instante e liga de novo) */
  function semReducao (media, medir) {
    const r = reduzidos.get(media);
    if (!r || !r.escala) return medir();
    media.style.setProperty('scale', 'none', 'important');
    media.style.setProperty('translate', 'none', 'important');
    try {
      return medir();
    } finally {
      media.style.setProperty('scale', r.escala, 'important');
      media.style.setProperty('translate', r.mover, 'important');
    }
  }

  /*
   * Escala e deslocamento para a imagem ficar com o tamanho do degrau (90% a 10% da tela), no centro.
   * Sem giro, a escala parte do tamanho com que a imagem aparece hoje
   * (object-fit: contain mostra a imagem inteira; cover e fill ocupam a caixa
   * toda). Com giro, a imagem girada já encosta nas bordas da tela, e a
   * escala é o próprio degrau. O deslocamento leva o centro da imagem ao centro da tela,
   * porque alguns sites, na tela cheia deles, deixam o vídeo fora do centro.
   */
  function medidasDaReducao (media) {
    return semReducao(media, () => {
      const W = media.offsetWidth;
      const H = media.offsetHeight;
      const SW = window.innerWidth;
      const SH = window.innerHeight;
      if (!W || !H || !SW || !SH) return null;

      const atual = media.getBoundingClientRect(); /* com o giro e o que o site aplica */
      const fator = reduzidos.get(media).fator;
      let escala = fator;
      if (!rotacoes.has(media)) {
        const vw = media.videoWidth;
        const vh = media.videoHeight;
        const ajuste = getComputedStyle(media).objectFit;
        let dw = W;
        let dh = H;
        if (vw && vh && (ajuste === 'contain' || ajuste === 'scale-down')) {
          const s0 = Math.min(W / vw, H / vh, ajuste === 'scale-down' ? 1 : Infinity);
          dw = vw * s0;
          dh = vh * s0;
        } else if (vw && vh && ajuste === 'none') {
          dw = Math.min(vw, W);
          dh = Math.min(vh, H);
        }
        /* Um transform do próprio site (zoom, por exemplo) também muda o tamanho que aparece */
        const doSite = atual.width && W ? atual.width / W : 1;
        dw *= doSite;
        dh *= doSite;
        if (!dw || !dh) return null;
        escala = fator * Math.min(SW / dw, SH / dh);
      }
      const r = reduzidos.get(media);
      escala *= fatorDoZoom(r); /* zoom (⇧+ ⇧-), desde a v0.39 */

      /* Ponto em volta do qual a escala age (transform-origin; de início, o centro da caixa) */
      const tAntes = media.style.getPropertyValue('transform');
      const tPrioridade = media.style.getPropertyPriority('transform');
      media.style.setProperty('transform', 'none', 'important');
      const caixa = media.getBoundingClientRect();
      const origem = getComputedStyle(media).transformOrigin.split(' ');
      media.style.setProperty('transform', tAntes, tPrioridade);
      const ox = caixa.left + (parseFloat(origem[0]) || W / 2);
      const oy = caixa.top + (parseFloat(origem[1]) || H / 2);

      const cx = atual.left + atual.width / 2;
      const cy = atual.top + atual.height / 2;
      const dx = SW / 2 - (ox + escala * (cx - ox)) + (r.zx || 0);
      const dy = SH / 2 - (oy + escala * (cy - oy)) + (r.zy || 0);
      return {
        escala: escala.toFixed(4),
        mover: dx.toFixed(1) + 'px ' + dy.toFixed(1) + 'px'
      };
    });
  }

  function aplicarReducao (media) {
    const r = reduzidos.get(media);
    if (!r) return;
    const m = medidasDaReducao(media);
    if (!m) return;
    /* Nada mudou e o estilo continua lá: não escreve de novo (evita trabalho à toa) */
    if (r.escalaBruta === m.escala && r.moverBruto === m.mover && estaReduzido(media, r)) return;
    r.escalaBruta = m.escala;
    r.moverBruto = m.mover;
    media.style.setProperty('scale', m.escala, 'important');
    media.style.setProperty('translate', m.mover, 'important');
    /* Guarda como o navegador escreveu ("0.7500" vira "0.75"), para a vigia comparar certo */
    r.escala = media.style.getPropertyValue('scale');
    r.mover = media.style.getPropertyValue('translate');
  }

  function estaReduzido (media, r) {
    return Boolean(r.escala) &&
      media.style.getPropertyValue('scale') === r.escala && media.style.getPropertyPriority('scale') === 'important' &&
      media.style.getPropertyValue('translate') === r.mover && media.style.getPropertyPriority('translate') === 'important';
  }

  /* Se o site reescrever o estilo do vídeo e apagar a redução, ela volta (como a vigia do giro) */
  let vigiaReducao = null;
  function vigiarReducao (media, ligar) {
    if (typeof MutationObserver !== 'function') return;
    if (!vigiaReducao) {
      vigiaReducao = new MutationObserver((registros) => {
        const vistos = new Set();
        for (const reg of registros) {
          const v = reg.target;
          if (vistos.has(v)) continue;
          vistos.add(v);
          const r = reduzidos.get(v);
          if (r && !estaReduzido(v, r)) {
            log('o site apagou a redução: aplicada de novo', v);
            r.escalaBruta = null;
            aplicarReducao(v);
          }
        }
      });
    }
    if (ligar) vigiaReducao.observe(media, { attributes: true, attributeFilter: ['style'] });
  }

  /* O tamanho do vídeo ou da imagem mudou (o site redimensionou o player, troca de qualidade): mede de novo */
  let observadorReducao = null;
  function observarTamanhoReduzido (media, ligar) {
    if (typeof ResizeObserver !== 'function') return;
    if (!observadorReducao) {
      observadorReducao = new ResizeObserver((entradas) => {
        for (const e of entradas) aplicarReducao(e.target);
      });
    }
    if (ligar) observadorReducao.observe(media);
    else observadorReducao.unobserve(media);
  }

  function aoMudarImagemReduzida (event) {
    aplicarReducao(event.target);
  }

  function reaplicarReducoes () {
    for (const [v] of reduzidos) aplicarReducao(v);
  }

  /* Saiu da tela cheia (ou o vídeo não está mais nela): volta ao normal. Senão, mede de novo */
  function aoTrocarTelaCheiaReduzido () {
    const fs = telaCheiaAtual();
    for (const [v] of reduzidos) {
      if (!fs || !v.isConnected || !(fs === v || fs.contains(v))) desfazerReducao(v);
    }
    if (reduzidos.size) {
      reaplicarReducoes();
      requestAnimationFrame(reaplicarReducoes);
    }
  }

  let ouvindoReducao = false;
  function ouvirReducao (ligar) {
    if (ligar === ouvindoReducao) return;
    ouvindoReducao = ligar;
    const metodo = ligar ? 'addEventListener' : 'removeEventListener';
    window[metodo]('resize', EM_IFRAME ? aoTrocarTelaCheiaReduzido : reaplicarReducoes); /* em quadro: veja telaCheiaAtual */
    document[metodo]('fullscreenchange', aoTrocarTelaCheiaReduzido);
    document[metodo]('webkitfullscreenchange', aoTrocarTelaCheiaReduzido);
  }

  function desfazerReducao (media) {
    const r = reduzidos.get(media);
    if (!r) return;
    reduzidos.delete(media);
    if (media === zoomMedia) pararZoom();
    media.removeEventListener('resize', aoMudarImagemReduzida);
    observarTamanhoReduzido(media, false);
    media.style.removeProperty('scale');
    if (r.escalaAntes) media.style.setProperty('scale', r.escalaAntes, r.escalaPrioridadeAntes);
    media.style.removeProperty('translate');
    if (r.moverAntes) media.style.setProperty('translate', r.moverAntes, r.moverPrioridadeAntes);
    if (!reduzidos.size) ouvirReducao(false);
  }

  /* direcao: 1 = ⇧↑ (um degrau menor), -1 = ⇧↓ (um degrau maior). No último degrau, só repete o aviso */
  function tamanhoNaTelaCheia (media, direcao) {
    const atual = reduzidos.has(media) ? reduzidos.get(media).fator : 1;
    const indice = Math.max(0, Math.min(TAMANHOS.length - 1, TAMANHOS.indexOf(atual) + direcao));
    const fator = TAMANHOS[indice];
    definirTamanho(media, fator);
    if (reduzidos.has(media)) reduzidos.get(media).automatico = false; /* escolha sua: o tamanho salvo não mexe mais nesta tela cheia */
    salvarTamanho(fator);
    const texto = 'Tamanho: ' + Math.round(fator * 100) + '%';
    showTip(texto);
    log('tamanho na tela cheia', texto, media);
  }

  /* Cria (ou devolve) o registro do vídeo, guardando o scale/translate de antes */
  function criarReducao (media, fator) {
    let r = reduzidos.get(media);
    if (r) return r;
    r = {
      fator,
      zi: 0,
      zx: 0,
      zy: 0,
      escala: '',
      mover: '',
      escalaAntes: media.style.getPropertyValue('scale'),
      escalaPrioridadeAntes: media.style.getPropertyPriority('scale'),
      moverAntes: media.style.getPropertyValue('translate'),
      moverPrioridadeAntes: media.style.getPropertyPriority('translate')
    };
    reduzidos.set(media, r);
    media.addEventListener('resize', aoMudarImagemReduzida);
    observarTamanhoReduzido(media, true);
    vigiarReducao(media, true);
    ouvirReducao(true);
    return r;
  }

  /* Põe o vídeo no degrau pedido (1 = volta ao normal; com zoom, o zoom continua) */
  function definirTamanho (media, fator) {
    const r = reduzidos.get(media);
    if (fator === 1 && !(r && r.zi)) {
      desfazerReducao(media);
    } else if (!r) {
      criarReducao(media, fator);
      aplicarReducao(media);
    } else if (fator !== r.fator) {
      r.fator = fator;
      limitarZoom(r);
      aplicarReducao(media);
    }
  }

  /*
   * Tamanho salvo (desde a v0.27): quando um vídeo entra em tela cheia (por F,
   * pelo botão do site ou por duplo clique), ele já abre no tamanho
   * escolhido da última vez, com o aviso. Vale também para um vídeo novo que
   * começa a tocar dentro da tela cheia. Se o vídeo já estiver num tamanho
   * escolhido com ⇧↑ ou ⇧↓ nesta tela cheia, nada muda. Se o AdGuard
   * responder depois com outro tamanho (mudado em outra aba), o tamanho posto
   * sozinho é trocado pelo novo. Só age com um vídeo dentro da tela
   * cheia (não num player embutido de outro site: o script de dentro dele
   * cuida disso).
   */
  function aplicarTamanhoSalvo () {
    if (!LEMBRAR_TAMANHO || !enabled) return;
    const fs = fullscreenElement(); /* só tela cheia de verdade: o quadro "inferido" (telaCheiaAtual) não recebe o tamanho sozinho, desde a v0.36 */
    if (!fs) return;
    const media = getMedia();
    if (!media || !(fs === media || fs.contains(media))) return;
    const r = reduzidos.get(media);
    if (r && !r.automatico) return;
    if ((r ? r.fator : 1) === tamanhoSalvo) return;
    definirTamanho(media, tamanhoSalvo);
    if (reduzidos.has(media)) reduzidos.get(media).automatico = true;
    showTip('Tamanho: ' + Math.round(tamanhoSalvo * 100) + '%');
    log('tamanho salvo aplicado na tela cheia', tamanhoSalvo, media);
  }

  function aoEntrarTelaCheiaTamanho () {
    if (!fullscreenElement() || !enabled) return;
    if (!salvosLidos) carregarSalvos(); /* dentro de iframes, as escolhas só são lidas agora */
    else lerTamanhoSalvo();
    /* Um quadro depois: o site termina de montar o player na tela cheia */
    requestAnimationFrame(aplicarTamanhoSalvo);
  }

  if (LEMBRAR_TAMANHO) {
    document.addEventListener('fullscreenchange', aoEntrarTelaCheiaTamanho);
    document.addEventListener('webkitfullscreenchange', aoEntrarTelaCheiaTamanho);
    /* Vídeo novo dentro da tela cheia: só confere quando há tela cheia (sem custo fora dela) */
    document.addEventListener('playing', () => { if (fullscreenElement()) aplicarTamanhoSalvo(); }, true);
  }

  /* ------------------------------------------------------------ repetir trecho (⇧R), desde a v0.39 */

  /*
   * ⇧R: como o "bis" de um show, toca de novo o mesmo pedaço. O 1º toque marca
   * o início (A) no tempo atual; o 2º marca o fim (B) e o vídeo passa a voltar
   * para A sempre que chega a B; o 3º desliga. Só o vídeo do atalho é ouvido
   * (timeupdate e ended), e só enquanto o trecho existe. Um vídeo novo (outro
   * arquivo no mesmo elemento) desliga o trecho.
   */
  const TRECHO_MINIMO = 0.5; /* s: trecho menor que isso não vale */
  let trecho = null; /* { media, inicio, fim } (fim null = só o início marcado) */

  function aoAtualizarTrecho (event) {
    const t = trecho;
    if (!t || event.target !== t.media || t.fim === null) return;
    if (t.media.currentTime >= t.fim) t.media.currentTime = t.inicio;
  }

  function aoTerminarTrecho (event) {
    const t = trecho;
    if (!t || event.target !== t.media || t.fim === null) return;
    t.media.currentTime = t.inicio;
    try {
      const r = t.media.play();
      if (r && typeof r.catch === 'function') r.catch(() => {});
    } catch (err) { /* ignora */ }
  }

  function desligarTrecho () {
    const t = trecho;
    if (!t) return;
    t.media.removeEventListener('timeupdate', aoAtualizarTrecho);
    t.media.removeEventListener('ended', aoTerminarTrecho);
    trecho = null;
    if (textoAviso.startsWith('Início do Trecho') || textoAviso.startsWith('Repetindo')) {
      clearTimeout(timerAviso);
      esconderAviso();
    }
  }

  function alternarTrecho (media) {
    const agora = media.currentTime || 0;
    if (!trecho || trecho.media !== media) {
      desligarTrecho();
      trecho = { media, inicio: agora, fim: null };
      showTip('Início do Trecho: ' + formatarTempo(agora));
      return;
    }
    if (trecho.fim === null) {
      let a = trecho.inicio;
      let b = agora;
      if (b < a) [a, b] = [b, a]; /* marcou o fim antes do início: troca */
      if (b - a < TRECHO_MINIMO) {
        showTip('Trecho Curto Demais');
        return;
      }
      trecho.inicio = a;
      trecho.fim = b;
      media.addEventListener('timeupdate', aoAtualizarTrecho);
      media.addEventListener('ended', aoTerminarTrecho);
      media.currentTime = a;
      showTip('Repetindo: ' + formatarTempo(a) + ' - ' + formatarTempo(b));
      return;
    }
    desligarTrecho();
    showTip('Trecho Desligado');
  }

  /* ------------------------------------------------------------ capturar quadro (⇧C), desde a v0.39 */

  /*
   * ⇧C salva o quadro atual do vídeo como imagem PNG, no tamanho original do
   * vídeo (sem giro nem zoom), na pasta de downloads do navegador. O desenho é
   * feito num canvas criado na hora e descartado. Vídeos de outro site sem
   * permissão (o navegador "suja" o canvas) ou protegidos contra cópia não
   * deixam: aviso "Captura Indisponível" (os protegidos podem sair pretos).
   * Tudo acontece na hora do atalho, para o navegador aceitar o download.
   */
  function nomeDaCaptura (media) {
    const titulo = (document.title || 'video').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'video';
    return titulo + ' ' + formatarTempo(media.currentTime).replace(/:/g, '-') + '.png';
  }

  function capturarQuadro (media) {
    const w = media.videoWidth;
    const h = media.videoHeight;
    if (!w || !h) {
      showTip('Captura Indisponível');
      return;
    }
    try {
      const cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      cv.getContext('2d').drawImage(media, 0, 0, w, h);
      const url = cv.toDataURL('image/png'); /* dá erro com vídeo de outro site sem permissão */
      const link = document.createElement('a');
      link.href = url;
      link.download = nomeDaCaptura(media);
      link.style.display = 'none';
      document.documentElement.appendChild(link);
      link.click();
      link.remove();
      showTip('Quadro Capturado');
    } catch (err) {
      log('captura recusada', err);
      showTip('Captura Indisponível');
    }
  }

  /* ------------------------------------------------------------ zoom em tela cheia (⇧+ e ⇧-), desde a v0.39 */

  /*
   * Só em tela cheia: ⇧+ aproxima (125%, 150%, 200%, 300%, 400%) e ⇧- afasta,
   * até 100%. Com zoom, arrastar o vídeo com o mouse mostra outra parte dele
   * (como mover uma lupa). Usa as mesmas propriedades CSS scale e translate do
   * tamanho (⇧↑ ⇧↓): o zoom multiplica o tamanho escolhido e soma ao giro.
   * O arrasto não deixa a imagem sair da tela. Um arrasto não vira clique (o
   * clique de pausar do site fica de fora); começar o arrasto em cima de um
   * controle do site (barra, botão) não arrasta. Ao sair da tela cheia, ou
   * num vídeo novo, o zoom volta a 100%. Os ouvintes do mouse só existem com
   * zoom.
   */
  const ZOOMS = [1, 1.25, 1.5, 2, 3, 4];
  /*
   * O zoom mora no mesmo registro do tamanho (reduzidos): zi = degrau do zoom,
   * zx/zy = arrasto em px. medidasDaReducao multiplica a escala pelo zoom e
   * soma o arrasto; sair da tela cheia desfaz tudo de uma vez.
   */
  let zoomMedia = null; /* o vídeo com zoom (um só por vez) */
  let arrastoZoom = null; /* { x0, y0, x, y, moveu } */

  function fatorDoZoom (r) {
    return r && r.zi ? ZOOMS[r.zi] : 1;
  }

  /* O arrasto não deixa a imagem sair da tela (com 100% de tamanho total, não arrasta) */
  function limitarZoom (r) {
    const total = r.fator * fatorDoZoom(r);
    const maxX = Math.max(0, total - 1) * window.innerWidth / 2;
    const maxY = Math.max(0, total - 1) * window.innerHeight / 2;
    r.zx = Math.max(-maxX, Math.min(maxX, r.zx || 0));
    r.zy = Math.max(-maxY, Math.min(maxY, r.zy || 0));
  }

  function ouvirArrastoZoom (ligar) {
    const metodo = ligar ? 'addEventListener' : 'removeEventListener';
    window[metodo]('pointerdown', aoApertarZoom, true);
    window[metodo]('pointermove', aoMoverZoom, true);
    window[metodo]('pointerup', aoSoltarZoom, true);
    window[metodo]('pointercancel', aoSoltarZoom, true);
  }

  /* Chamado também por desfazerReducao: o vídeo saiu da tela cheia ou voltou ao normal */
  function pararZoom () {
    if (!zoomMedia) return;
    zoomMedia = null;
    arrastoZoom = null;
    ouvirArrastoZoom(false);
  }

  function desligarZoom (media) {
    const r = reduzidos.get(media);
    if (media === zoomMedia) pararZoom();
    if (!r || !r.zi) return;
    r.zi = 0;
    r.zx = 0;
    r.zy = 0;
    if (r.fator === 1) desfazerReducao(media);
    else aplicarReducao(media);
  }

  function mudarZoom (media, direcao) {
    if (zoomMedia && zoomMedia !== media) desligarZoom(zoomMedia);
    const r0 = reduzidos.get(media);
    const atual = r0 ? r0.zi || 0 : 0;
    const i = Math.max(0, Math.min(ZOOMS.length - 1, atual + direcao));
    if (i === 0) {
      desligarZoom(media);
      showTip('Zoom: 100%');
      return;
    }
    const r = criarReducao(media, r0 ? r0.fator : 1);
    if (!r0) r.automatico = true; /* o tamanho salvo ainda pode entrar sozinho */
    /* Ao afastar, o deslocamento encolhe junto, para a mesma região continuar no meio */
    if (i < atual) {
      const razao = (ZOOMS[i] - 1) / (ZOOMS[atual] - 1);
      r.zx = (r.zx || 0) * razao;
      r.zy = (r.zy || 0) * razao;
    }
    r.zi = i;
    limitarZoom(r);
    if (!zoomMedia) {
      zoomMedia = media;
      ouvirArrastoZoom(true);
    }
    aplicarReducao(media);
    showTip('Zoom: ' + Math.round(ZOOMS[i] * 100) + '%');
  }

  function aoApertarZoom (event) {
    if (!zoomMedia || event.button !== 0 || !telaCheiaAtual()) return;
    const alvo = event.composedPath ? event.composedPath()[0] : event.target;
    try { if (alvo && alvo.closest && alvo.closest(CONTROLES_DA_PAGINA)) return; } catch (err) { /* segue */ }
    const r = reduzidos.get(zoomMedia);
    if (!r) return;
    arrastoZoom = { x0: event.clientX, y0: event.clientY, x: r.zx || 0, y: r.zy || 0, moveu: false };
  }

  function aoMoverZoom (event) {
    const a = arrastoZoom;
    const r = reduzidos.get(zoomMedia);
    if (!a || !r) return;
    const dx = event.clientX - a.x0;
    const dy = event.clientY - a.y0;
    if (!a.moveu && Math.abs(dx) + Math.abs(dy) < 4) return;
    a.moveu = true;
    r.zx = a.x + dx;
    r.zy = a.y + dy;
    limitarZoom(r);
    aplicarReducao(zoomMedia);
  }

  function aoSoltarZoom () {
    const a = arrastoZoom;
    arrastoZoom = null;
    if (!a || !a.moveu) return;
    /* O soltar de um arrasto não vira clique (no YouTube, o clique pausaria o vídeo) */
    const bloquear = (ev) => { ev.stopImmediatePropagation(); ev.preventDefault(); };
    window.addEventListener('click', bloquear, { capture: true, once: true });
    setTimeout(() => window.removeEventListener('click', bloquear, true), 300);
  }

  /* ------------------------------------------------------------ teclado */

  /*
   * repeat: true = a ação se repete enquanto a tecla fica pressionada.
   * megaAntes: true = no MEGA, vale também antes do primeiro play.
   */
  const PLAIN_KEYS = {
    a: { repeat: false, run: (m) => changeRate(m, -1) },
    s: { repeat: false, run: (m) => setRate(m, 1) },
    d: { repeat: false, run: (m) => changeRate(m, 1) },
    g: { repeat: false, run: togglePresetRate },
    j: { repeat: true, run: (m) => seek(m, -SEEK_STEP) },
    l: { repeat: true, run: (m) => seek(m, SEEK_STEP) }
  };

  /* Modo normal: sem Shift (só ⇧F, ⇧J e ⇧L usam Shift); V entra logo abaixo */
  const PLAIN_NORMAL = Object.assign({}, PLAIN_KEYS, {
    k: { repeat: false, megaAntes: true, run: togglePlay },
    m: { repeat: false, run: toggleMute },
    p: { repeat: false, run: togglePip }
  });
  /*
   * Espaço (modo normal): só age quando não atrapalha o site. Não há como saber
   * o que cada site faz com o espaço, então valem duas regras gerais: o foco
   * não pode estar num controle da página (botão, link, campo, menu, barra:
   * nesses, o espaço aperta o controle) e o vídeo não pode ser pequeno (prévias
   * de miniaturas: aí o espaço rola a página). No resto, como no YouTube, o
   * espaço pausa o vídeo e não rola a página.
   */
  if (OPCOES.espacoPausa) PLAIN_NORMAL.Space = { repeat: false, megaAntes: true, naTela: true, soComFocoLivre: true, run: togglePlay };
  /*
   * ← e → (modo normal, desde a v0.37): pulam 10 s com as mesmas duas regras do
   * espaço (vídeo grande na tela e foco livre). No YouTube e em outros players,
   * o script age antes do site e as teclas deixam de dar o pulo do próprio
   * site (5 s no YouTube): vale o pulo de 10 s.
   */
  if (OPCOES.setasPulam10s && !noSite(SITES_COM_SETAS_PROPRIAS)) {
    PLAIN_NORMAL.ArrowLeft = { repeat: true, naTela: true, soComFocoLivre: true, run: (m) => seek(m, -SEEK_STEP) };
    PLAIN_NORMAL.ArrowRight = { repeat: true, naTela: true, soComFocoLivre: true, run: (m) => seek(m, SEEK_STEP) };
  }
  /*
   * ↑ e ↓ (desde a v0.40, nos dois modos): volume, com as mesmas regras do
   * espaço. No YouTube, o script age antes do site (o site anda de 5 em 5%).
   */
  const SETAS_DO_VOLUME = {};
  if (OPCOES.setasVolume && !noSite(SITES_COM_SETAS_PROPRIAS)) {
    SETAS_DO_VOLUME.ArrowUp = { repeat: true, naTela: true, soComFocoLivre: true, run: (m) => mudarVolume(m, 1) };
    SETAS_DO_VOLUME.ArrowDown = { repeat: true, naTela: true, soComFocoLivre: true, run: (m) => mudarVolume(m, -1) };
  }
  Object.assign(PLAIN_NORMAL, SETAS_DO_VOLUME);
  if (OPCOES.progressoFixo) PLAIN_NORMAL.v = { repeat: false, run: (m) => alternarProgressoFixo(m) }; /* V: liga e desliga, no modo escolhido */
  if (OPCOES.girarVideo) {
    /* Só em tela cheia; fora dela, a tecla segue para o site */
    PLAIN_NORMAL.z = { repeat: false, soEmTelaCheia: true, run: (m) => girar(m, -1) };
    PLAIN_NORMAL.x = { repeat: false, soEmTelaCheia: true, run: (m) => girar(m, 1) };
  }
  if (OPCOES.fTelaCheiaDoSite) PLAIN_NORMAL.f = { repeat: false, run: abrirTelaCheiaNoModo };

  /* Com Shift, pela posição física da tecla (funciona em qualquer layout de teclado) */
  const SHIFT_NORMAL = {
    KeyV: { repeat: false, run: alternarModoProgresso }, /* ⇧V: alterna entre texto e barra */
    KeyF: { repeat: false, run: escolherModoTelaCheia },
    KeyM: { repeat: false, run: alternarLembrarMudo } /* ⇧M: lembrar ou não o mudo (desde a v0.37) */
  };
  if (!OPCOES.progressoFixo) delete SHIFT_NORMAL.KeyV;
  if (OPCOES.girarVideo) {
    /* ⇧← e ⇧→ fazem o papel de Z e X (só em tela cheia) */
    SHIFT_NORMAL.ArrowLeft = PLAIN_NORMAL.z;
    SHIFT_NORMAL.ArrowRight = PLAIN_NORMAL.x;
  }
  if (OPCOES.telaCheiaReduzida) {
    /* Só em tela cheia; fora dela, a tecla segue para o site */
    SHIFT_NORMAL.ArrowUp = { repeat: false, soEmTelaCheia: true, run: (m) => tamanhoNaTelaCheia(m, -1) }; /* ⇧↑ aumenta e ⇧↓ diminui (da v0.37 à v0.40 foi o contrário; voltou na v0.41) */
    SHIFT_NORMAL.ArrowDown = { repeat: false, soEmTelaCheia: true, run: (m) => tamanhoNaTelaCheia(m, 1) };
  }
  /* ⇧R repetir trecho, ⇧C capturar quadro, ⇧+ e ⇧- zoom em tela cheia (desde a v0.39), iguais nos dois modos */
  const EXTRAS = {};
  if (OPCOES.repetirTrecho) EXTRAS.KeyR = { repeat: false, naTela: true, run: alternarTrecho };
  if (OPCOES.capturarQuadro) EXTRAS.KeyC = { repeat: false, naTela: true, run: capturarQuadro };
  if (OPCOES.zoomEmTelaCheia) {
    EXTRAS.Equal = { repeat: false, soEmTelaCheia: true, run: (m) => mudarZoom(m, 1) };
    EXTRAS.Minus = { repeat: false, soEmTelaCheia: true, run: (m) => mudarZoom(m, -1) };
  }
  Object.assign(SHIFT_NORMAL, EXTRAS);
  if (OPCOES.quadroAQuadro) {
    SHIFT_NORMAL.KeyJ = { repeat: true, run: (m) => passoDeQuadro(m, -1) };
    SHIFT_NORMAL.KeyL = { repeat: true, run: (m) => passoDeQuadro(m, 1) };
  }

  /* Modo alternativo, com Shift (sem Picture in Picture) */
  const SHIFT_ALT = {
    KeyG: PLAIN_KEYS.g
    /* < e > (Shift com vírgula e ponto) mudavam a velocidade até a v0.37; desde a v0.38 são , e . sem Shift (PLAIN_ALT) */
  };
  SHIFT_ALT.KeyM = { repeat: false, naTela: true, run: alternarLembrarMudo };
  if (OPCOES.progressoFixo) SHIFT_ALT.KeyV = { repeat: false, naTela: true, run: alternarModoProgresso };
  if (OPCOES.girarVideo) {
    SHIFT_ALT.KeyZ = PLAIN_NORMAL.z;
    SHIFT_ALT.KeyX = PLAIN_NORMAL.x;
    SHIFT_ALT.ArrowLeft = PLAIN_NORMAL.z;
    SHIFT_ALT.ArrowRight = PLAIN_NORMAL.x;
  }
  if (OPCOES.telaCheiaReduzida) {
    SHIFT_ALT.ArrowDown = SHIFT_NORMAL.ArrowDown;
    SHIFT_ALT.ArrowUp = SHIFT_NORMAL.ArrowUp;
  }
  Object.assign(SHIFT_ALT, EXTRAS);
  if (OPCOES.quadroAQuadro) {
    SHIFT_ALT.KeyJ = { repeat: true, naTela: true, run: (m) => passoDeQuadro(m, -1) };
    SHIFT_ALT.KeyL = { repeat: true, naTela: true, run: (m) => passoDeQuadro(m, 1) };
  }

  /* Desde a v0.38 vazio: < e > (com Shift) não mudam mais a velocidade; , e . (sem Shift) estão em PLAIN_ALT */
  const CARACTERES_ALT = {};

  /*
   * Modo alternativo, sem Shift: setas para voltar/avançar 10 s, F para a
   * tela cheia nativa, M para o mudo, V para o progresso fixo (desde a v0.14;
   * antes ⇧V), espaço para reproduzir/pausar e 0 a 9 (posição). Só agem com um vídeo visível na tela; senão a tecla segue para o site
   * (rolar a página, por exemplo). depoisDeG: false = logo depois de um G, a
   * tecla fica com o site (no X, G e depois M abre as mensagens).
   */
  const PLAIN_ALT = {
    ArrowLeft: { repeat: true, naTela: true, run: (m) => seek(m, -SEEK_STEP) },
    ArrowRight: { repeat: true, naTela: true, run: (m) => seek(m, SEEK_STEP) },
    KeyF: { repeat: false, naTela: true, depoisDeG: false, run: toggleFullscreen },
    KeyM: { repeat: false, naTela: true, depoisDeG: false, run: toggleMute },
    Space: { repeat: false, naTela: true, run: togglePlay },
    /* , e . (sem Shift, desde a v0.38; antes < e >): diminuem e aumentam a velocidade em 0,25x, só com um vídeo na tela (no X, o . sem vídeo na tela continua carregando os posts novos) */
    Comma: { repeat: false, naTela: true, run: PLAIN_KEYS.a.run },
    Period: { repeat: false, naTela: true, run: PLAIN_KEYS.d.run }
  };
  Object.assign(PLAIN_ALT, SETAS_DO_VOLUME);
  if (OPCOES.progressoFixo) PLAIN_ALT.KeyV = { repeat: false, naTela: true, depoisDeG: false, run: (m) => alternarProgressoFixo(m) };
  const TEMPO_COMBINACAO_G = 1500; /* ms em que um F, M ou V depois de um G fica com o site */
  let ultimoG = 0;

  for (let n = 0; n <= 9; n++) {
    const acao = { repeat: false, run: (m) => jumpToPercent(m, n) };
    PLAIN_NORMAL['Digit' + n] = acao; /* modo normal: sem Shift */
    /* modo alternativo: sem Shift, só com um vídeo na tela */
    PLAIN_ALT['Digit' + n] = { repeat: false, naTela: true, run: acao.run };
  }

  const SHIFT_KEYS = MODO_ALT ? SHIFT_ALT : SHIFT_NORMAL;

  function keyOf (event) {
    const key = (event.key || '').toLowerCase();
    if (key.length === 1 && key >= 'a' && key <= 'z') return key;
    /* Tecla morta ou caractere especial: usa a posição física da tecla */
    if (event.code && event.code.indexOf('Key') === 0) return event.code.slice(3).toLowerCase();
    return key;
  }

  function stop (event) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  /*
   * Teclas cujo primeiro toque foi usado pelo script. Só a repetição delas
   * (tecla segurada) fica bloqueada; as outras seguem para o site, como o
   * espaço segurado para rolar a página no X e no Reddit.
   */
  const teclasUsadas = new Set();

  /* true = o foco está num campo de digitação (a tecla é dele, não do script) */
  function digitando (event) {
    const target = event.composedPath ? event.composedPath()[0] : event.target;
    return isEditable(target, event.code);
  }

  /* Controles em que o espaço serve para apertar o controle (botão, link, campo, menu, barra…) */
  const CONTROLES_DA_PAGINA = 'a[href], button, summary, input, select, textarea, [contenteditable], [role="button"], [role="link"], [role="checkbox"], [role="radio"], [role="switch"], [role="tab"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"], [role="slider"], [role="spinbutton"], [role="textbox"], [role="combobox"], [role="listbox"], [role="treeitem"]';

  function focoEmControle (event) {
    const alvo = event.composedPath ? event.composedPath()[0] : event.target;
    try { return !!(alvo && alvo.nodeType === 1 && alvo.closest(CONTROLES_DA_PAGINA)); } catch (err) { return false; }
  }

  function onKeyDown (event) {
    if (event.isComposing) return;
    if (!event.repeat) teclasUsadas.delete(event.code);

    const { shiftKey, ctrlKey, altKey, metaKey } = event;

    /* ⌘⌃V: funciona mesmo com o script desativado */
    if (metaKey && ctrlKey && !altKey && !shiftKey && keyOf(event) === 'v') {
      if (digitando(event)) return;
      stop(event);
      if (event.repeat) return;
      enabled = !enabled;
      if (enabled) showTip('Script Ativado');
      else { pausarProgressoFixo(); esconderAvisoDe('Script Ativado'); }
      aoTrocarTelaCheiaCursor(); /* desativado: o cursor volta; ativado em tela cheia: some de novo */
      if (enabled) retomarComVideoTocando();
      log(enabled ? 'ativado' : 'desativado');
      return;
    }

    if (!enabled || ctrlKey || altKey || metaKey) return;

    /*
     * Primeiro a tabela de atalhos (rápido); só depois o campo em foco. Assim,
     * ao digitar um texto, as teclas que não são atalhos saem logo daqui.
     */
    let action = null;
    if (shiftKey) action = SHIFT_KEYS[event.code] || (MODO_ALT ? CARACTERES_ALT[event.key] : null);
    else if (MODO_ALT) action = PLAIN_ALT[event.code];
    else action = PLAIN_NORMAL[keyOf(event)] || PLAIN_NORMAL[event.code];
    const ehG = MODO_ALT && !shiftKey && event.code === 'KeyG';
    if (!action && !ehG) return;
    if (digitando(event)) return;

    /* Modo alternativo: guarda a hora do último G sem Shift (combinações do X, como G, M) */
    if (ehG) ultimoG = Date.now();
    if (!action) return;

    /*
     * Tecla segurada numa ação que não se repete: não procura o vídeo de novo.
     * Só bloqueia a repetição se o primeiro toque foi usado por este script.
     */
    if (event.repeat && !action.repeat) {
      if (teclasUsadas.has(event.code)) stop(event);
      return;
    }

    const media = getMedia();
    if (!media) {
      log('nenhuma mídia para a tecla', event.code);
      return;
    }
    carregarSalvos(); /* dentro de iframes, as escolhas só são lidas agora */

    if (action.naTela && !(visibleArea(media) > 0 || fullscreenElement() || isInPip(media))) return;
    if (action.depoisDeG === false && Date.now() - ultimoG < TEMPO_COMBINACAO_G) return;
    if (action.soComFocoLivre && (focoEmControle(event) || videoPequeno(media))) return; /* o espaço fica com o site */
    if (action.soEmTelaCheia && !telaCheiaAtual()) return;

    /* MEGA: antes do primeiro play, só K funciona; o resto segue para o site */
    if (IS_MEGA && !action.megaAntes && !megaIniciado()) return;

    stop(event);
    teclasUsadas.add(event.code);
    lastMedia = media;
    log('tecla', event.code, 'mídia', media);

    /* K (ou espaço no modo alternativo): espera para saber se é toque ou se a tecla vai ficar segurada.
       No MEGA, antes do primeiro play, o K age na hora. */
    if (action.run === togglePlay && OPCOES.segurarKDobra && !(IS_MEGA && !megaIniciado())) {
      comecarSegurar(media, event.code);
      return;
    }

    action.run(media);
  }

  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('keyup', (event) => teclasUsadas.delete(event.code), true);
  window.addEventListener('blur', () => teclasUsadas.clear());
  if (OPCOES.segurarKDobra) {
    window.addEventListener('keyup', aoSoltarTecla, true);
    /* Trocou de janela ou de aba com o K pressionado: a tecla solta não chega, então volta já */
    window.addEventListener('blur', () => terminarSegurar(false));
    document.addEventListener('visibilitychange', () => { if (document.hidden) terminarSegurar(false); });
  }

  /* ------------------------------------------------------------ vídeo novo */

  /*
   * Quando um vídeo novo começa a tocar, recebe a velocidade salva e, se ela
   * não for 1x, aparece o aviso (só se o vídeo estiver visível). "Novo" quer
   * dizer outro arquivo: pausar e continuar o mesmo vídeo não repete o aviso.
   */
  const fontesVistas = new WeakMap(); /* vídeo → endereço do arquivo já tratado */

  function aoComecarVideo (event) {
    const v = event.target;
    if (!enabled || !(v instanceof HTMLVideoElement)) return;
    const fonte = v.currentSrc || v.src || '(sem endereço)';
    retomarProgressoFixo(v); /* com o progresso ligado, o aviso passa para o vídeo que começou */
    if (fontesVistas.get(v) === fonte) return;
    fontesVistas.set(v, fonte);
    zerarRotacao(v); /* vídeo novo começa normal (o site pode reaproveitar o mesmo elemento) */
    if (trecho && trecho.media === v) desligarTrecho(); /* vídeo novo: o trecho do ⇧R era do anterior */
    if (zoomMedia === v) desligarZoom(v);
    if (IS_MEGA && !megaVideoPrincipal(v)) return;
    carregarSalvos(); /* dentro de iframes, as escolhas só são lidas quando aparece um vídeo */
    medirQuadros(v);

    const mudouMudo = aplicarMudoSalvo(v);
    aplicarVolumeSalvo(v);

    let rate = v.playbackRate;
    if (segurando && segurando.ativo && segurando.media === v) {
      /* Vídeo começou com o K segurado: fica no dobro da velocidade salva e, ao soltar, vai para ela */
      if (LEMBRAR_VELOCIDADE) {
        segurando.rateAntes = velocidadeSalva;
        segurando.rateSegurando = velocidadeDobrada(velocidadeSalva);
      }
      if (Math.abs(v.playbackRate - segurando.rateSegurando) > 0.01) trocarVelocidadeSemSalvar(v, segurando.rateSegurando);
      rate = segurando.rateSegurando;
    } else if (LEMBRAR_VELOCIDADE && velocidadeSalva !== 1) {
      if (Math.abs(rate - velocidadeSalva) > 0.01) {
        if (IS_MEGA) megaSetSpeed(v, velocidadeSalva);
        else v.playbackRate = velocidadeSalva;
        log('velocidade salva aplicada', velocidadeSalva, v);
      }
      rate = velocidadeSalva;
    }

    /* Vídeo pequeno (a prévia de uma miniatura, por exemplo): sem o aviso, para não piscar a cada miniatura */
    const naTela = (visibleArea(v) > 0 || fullscreenElement() === v || isInPip(v)) && !videoPequeno(v);
    const avisoVelocidade = OPCOES.avisarVelocidadeNova && Math.abs(rate - 1) > 0.01;
    const avisoMudo = mudouMudo === 'mudo';
    if (naTela && (avisoVelocidade || avisoMudo)) {
      const partes = [];
      if (avisoVelocidade) partes.push('Velocidade: ' + formatRate(rate));
      if (avisoMudo) partes.push('Mudo');
      const texto = partes.join(' · ');
      /* Com o K segurado neste vídeo, o aviso fica fixo até soltar */
      if (segurando && segurando.ativo && segurando.media === v) {
        segurando.aviso = texto;
        showTip(texto, true, v);
      } else {
        showTip(texto, false, v);
      }
    }
  }

  /*
   * A resposta do AdGuard chegou depois de algum vídeo já ter começado (o
   * AdGuard pode responder com atraso, sobretudo no Safari, e às vezes injeta
   * o script com o vídeo já tocando). Aplica o valor que chegou aos vídeos que
   * já começaram, menos aos que você mudou nesse meio-tempo.
   * velAntes / mudoAntes: valor usado até agora (undefined = esse não mudou).
   */
  function reaplicarSalvos (velAntes, mudoAntes) {
    if (!enabled) return;
    const videos = Array.from(document.getElementsByTagName('video'));
    if (BUSCAR_SHADOW) for (const v of findInShadowRoots('video')) if (!videos.includes(v)) videos.push(v);
    for (const v of videos) {
      if (!fontesVistas.has(v) || v.ended || (IS_MEGA && !megaVideoPrincipal(v))) continue;
      if (segurando && segurando.media === v) continue;
      const partes = [];
      if (velAntes !== undefined && Math.abs(v.playbackRate - velAntes) < 0.01 && Math.abs(v.playbackRate - velocidadeSalva) > 0.01) {
        if (IS_MEGA) megaSetSpeed(v, velocidadeSalva);
        else v.playbackRate = velocidadeSalva;
        if (OPCOES.avisarVelocidadeNova && Math.abs(velocidadeSalva - 1) > 0.01) partes.push('Velocidade: ' + formatRate(velocidadeSalva));
        log('velocidade salva aplicada (resposta atrasada)', velocidadeSalva, v);
      }
      if (mudoAntes !== undefined && aplicarMudoSalvo(v) === 'mudo') partes.push('Mudo');
      if (partes.length && (visibleArea(v) > 0 || fullscreenElement() === v || isInPip(v))) showTip(partes.join(' · '), false, v);
    }
  }

  /*
   * Aplica o mudo salvo a um vídeo novo. Devolve 'mudo' ou 'som' quando mudou
   * algo e null quando não mexeu. No YouTube e no MEGA usa o botão do player,
   * para o ícone ficar certo.
   * Ligar o som sem um clique ou tecla na página pode fazer o navegador pausar
   * o vídeo (bloqueio de reprodução automática). Por isso, o som só é ligado
   * depois de alguma interação com a página; e, se o vídeo pausar logo em
   * seguida, o mudo volta e o vídeo continua tocando.
   */
  function aplicarMudoSalvo (v) {
    if (!lembrarMudoAtivo || mudoSalvo === null) return null;
    if (mudoSalvo === isSilent(v)) return null;

    const btn = muteButton(v);
    if (mudoSalvo) {
      if (btn) btn.click();
      else v.muted = true;
      log('mudo salvo aplicado', v);
      return 'mudo';
    }

    try {
      const ativacao = navigator.userActivation;
      if (ativacao && !ativacao.hasBeenActive) {
        log('som salvo não aplicado: ainda sem interação com a página', v);
        return null;
      }
    } catch (err) { /* sem a informação: tenta assim mesmo */ }

    if (btn) {
      btn.click();
    } else {
      v.muted = false;
      if (v.volume === 0) v.volume = MUTE_RESTORE_VOLUME;
    }
    setTimeout(() => {
      if (v.paused && !v.ended) {
        log('o navegador pausou o vídeo com som: volta o mudo', v);
        v.muted = true;
        try {
          const r = v.play();
          if (r && typeof r.catch === 'function') r.catch(() => {});
        } catch (err) { /* ignora */ }
      }
    }, 300);
    log('som salvo aplicado', v);
    return 'som';
  }

  /*
   * Cursor escondido em tela cheia. Como o juiz de linha que se abaixa quando
   * a jogada está parada, para não atrapalhar a visão da torcida: o cursor
   * some assim que um vídeo entra em tela cheia, volta quando você mexe o
   * mouse e some de novo depois de 0,5 s parado.
   * Na prática: uma classe no elemento em tela cheia (o menor elemento que
   * cobre a área, para o navegador não rever o estilo da página inteira) e
   * uma regra de CSS com cursor: none. Os ouvintes do mouse só existem
   * enquanto um vídeo está em tela cheia. Dentro de um player embutido, quem
   * esconde é o script que roda dentro dele (a página principal enxerga só o
   * iframe e não recebe os movimentos do mouse que acontecem lá dentro).
   */
  const CLASSE_SEM_CURSOR = 'controle-de-video-sem-cursor';
  const TEMPO_CURSOR = 500; /* ms parado até o cursor sumir de novo (tela cheia e em cima do vídeo); 1000 até a v0.36 */
  let cursorTelaCheia = null; /* { el, escondido, ultimoMovimento, timer } */

  /* O elemento em tela cheia é um vídeo ou tem um vídeo dentro (também no shadow DOM dele) */
  function temVideoNaTelaCheia (el) {
    if (!el || el.tagName === 'IFRAME') return false;
    if (el.tagName === 'VIDEO') return true;
    try {
      if (el.querySelector('video')) return true;
      if (el.shadowRoot && el.shadowRoot.querySelector('video')) return true;
    } catch (err) { /* ignora */ }
    return false;
  }

  function prepararEstiloCursor (el) {
    try {
      usarEstilo('cursor', '.' + CLASSE_SEM_CURSOR + ', .' + CLASSE_SEM_CURSOR + ' * { cursor: none !important; }');
      /* Player dentro de shadow DOM aberto: a regra da página não chega lá dentro */
      const sombra = el.shadowRoot;
      if (sombra) usarEstilo('cursor', ':host(.' + CLASSE_SEM_CURSOR + '), :host(.' + CLASSE_SEM_CURSOR + ') * { cursor: none !important; }', sombra);
    } catch (err) {
      log('não consegui pôr a regra do cursor', err);
    }
  }

  /* A classe só é mexida quando o estado muda de fato */
  function esconderCursor () {
    const c = cursorTelaCheia;
    if (!c || c.escondido) return;
    c.escondido = true;
    c.el.classList.add(CLASSE_SEM_CURSOR);
  }

  function mostrarCursor () {
    const c = cursorTelaCheia;
    if (!c || !c.escondido) return;
    c.escondido = false;
    c.el.classList.remove(CLASSE_SEM_CURSOR);
  }

  /* Um único temporizador: confere quanto tempo o mouse ficou parado desde o último movimento */
  function conferirCursorParado () {
    const c = cursorTelaCheia;
    if (!c) return;
    const parado = Date.now() - c.ultimoMovimento;
    if (parado >= TEMPO_CURSOR) {
      c.timer = null;
      esconderCursor();
    } else {
      c.timer = setTimeout(conferirCursorParado, TEMPO_CURSOR - parado);
    }
  }

  function aoMexerMouseNaTelaCheia (event) {
    const c = cursorTelaCheia;
    if (!c) return;
    /* Alguns navegadores mandam um "movimento" sem sair do lugar quando a página muda: não conta */
    if (event.type === 'mousemove' && event.movementX === 0 && event.movementY === 0) return;
    c.ultimoMovimento = Date.now();
    mostrarCursor();
    if (!c.timer) c.timer = setTimeout(conferirCursorParado, TEMPO_CURSOR);
  }

  function pararCursorTelaCheia () {
    const c = cursorTelaCheia;
    if (!c) return;
    clearTimeout(c.timer);
    c.el.classList.remove(CLASSE_SEM_CURSOR);
    cursorTelaCheia = null;
    document.removeEventListener('mousemove', aoMexerMouseNaTelaCheia, true);
    document.removeEventListener('mousedown', aoMexerMouseNaTelaCheia, true);
    log('cursor de volta (saiu da tela cheia)');
  }

  /*
   * Dentro de um iframe, quando a página principal põe o próprio quadro em tela
   * cheia, document.fullscreenElement fica vazio. Nesse caso, o quadro que
   * ocupa a tela inteira (janela do tamanho da tela) e tem um vídeo conta como
   * tela cheia, e o cursor é escondido na raiz do quadro.
   * Desde a v0.34 há uma folga na altura: no Safari, em Macs com entalhe
   * (notch), a tela cheia deixa a página uns 30 a 40 px mais baixa que a tela.
   * Desde a v0.36 a referência é a maior entre a tela (screen) e a janela do
   * navegador (outerWidth/outerHeight): o Safari, dentro de quadros, pode
   * devolver em screen o tamanho do próprio quadro (medido numa janela de
   * automação do Safari 27), o que fazia qualquer quadro parecer em tela
   * cheia, com o vídeo ficando reduzido e o cursor escondido fora dela. A
   * janela do navegador continua maior que o quadro (barra de abas e de
   * ferramentas) quando não há tela cheia.
   */
  const FOLGA_LARGURA_TELA = 2;
  const FOLGA_ALTURA_TELA = 45;
  function quadroEmTelaCheia () {
    if (!EM_IFRAME) return null;
    const raiz = document.documentElement;
    if (!raiz) return null;
    const refL = Math.max(screen.width || 0, window.outerWidth || 0);
    const refA = Math.max(screen.height || 0, window.outerHeight || 0);
    if (window.innerWidth < refL - FOLGA_LARGURA_TELA || window.innerHeight < refA - FOLGA_ALTURA_TELA) return null;
    return raiz;
  }

  function aoTrocarTelaCheiaCursor () {
    const el = fullscreenElement() || quadroEmTelaCheia();
    const deveEsconder = enabled && OPCOES.esconderCursorEmTelaCheia && temVideoNaTelaCheia(el);
    if (!enabled || deveEsconder) mostrarCursorDoVideo(); /* a tela cheia (ou o script desligado) assume o cursor */
    if (cursorTelaCheia && (!deveEsconder || cursorTelaCheia.el !== el)) pararCursorTelaCheia();
    if (!deveEsconder || cursorTelaCheia) return;
    prepararEstiloCursor(el);
    cursorTelaCheia = { el, escondido: false, ultimoMovimento: 0, timer: null };
    document.addEventListener('mousemove', aoMexerMouseNaTelaCheia, { capture: true, passive: true });
    document.addEventListener('mousedown', aoMexerMouseNaTelaCheia, { capture: true, passive: true });
    esconderCursor(); /* some na hora em que entra na tela cheia */
    log('cursor escondido na tela cheia', el);
  }

  /*
   * Cursor em cima de qualquer vídeo, fora da tela cheia (desde a v0.37). Como o
   * cursor da tela cheia, mas sem precisar de tela cheia: depois de TEMPO_CURSOR
   * parado, se o mouse está em cima de um vídeo (e dos controles do site em
   * volta dele), o cursor some; mexer o mouse traz o cursor de volta.
   * O custo é quase nulo: cada movimento só anota a posição e a hora (e arma um
   * temporizador, se não houver um); a busca do vídeo acontece uma vez, quando
   * o mouse para. O "player" é a caixa que cobre o vídeo e os controles do
   * site: o primeiro elemento acima do ponto que contém um vídeo e não é mais
   * que 1,6 vez maior que ele. A classe vai nessa caixa (não na página
   * inteira), e a regra de CSS é a mesma do cursor da tela cheia. Prévias
   * pequenas (ignorarVideosPequenos) não contam. Em tela cheia, quem esconde é
   * o cursor da tela cheia. Num player embutido (iframe), o script de dentro
   * dele faz o mesmo com os movimentos que o iframe recebe.
   */
  const cursorVideo = { el: null, x: 0, y: 0, ultimo: 0, timer: 0 };
  const RAZAO_DO_PLAYER = 1.6;

  /* O elemento no ponto, entrando nos shadow DOM abertos */
  function elementoNoPonto (x, y) {
    let el = document.elementFromPoint(x, y);
    for (let i = 0; el && el.shadowRoot && i < 10; i++) {
      const dentro = el.shadowRoot.elementFromPoint(x, y);
      if (!dentro || dentro === el) break;
      el = dentro;
    }
    return el;
  }

  function paiDoElemento (el) {
    if (el.parentElement) return el.parentElement;
    const raiz = el.getRootNode && el.getRootNode();
    return raiz && raiz.host ? raiz.host : null;
  }

  function videoDentroDe (el) {
    if (el.tagName === 'VIDEO') return el;
    try {
      return el.querySelector('video') || (el.shadowRoot && el.shadowRoot.querySelector('video')) || null;
    } catch (err) {
      return null;
    }
  }

  /* O player sob o ponto ({ el, v }) ou null: sobe até 10 níveis a partir do elemento no ponto */
  function playerNoPonto (x, y) {
    let el = elementoNoPonto(x, y);
    for (let i = 0; el && i < 10; i++, el = paiDoElemento(el)) {
      if (el === document.documentElement || el === document.body) return null;
      const v = videoDentroDe(el);
      if (!v) continue;
      const rv = v.getBoundingClientRect();
      if (x < rv.left || x >= rv.right || y < rv.top || y >= rv.bottom) continue;
      const re = el.getBoundingClientRect();
      if (re.width * re.height <= rv.width * rv.height * RAZAO_DO_PLAYER + 1) return { el, v };
    }
    return null;
  }

  function mostrarCursorDoVideo () {
    const c = cursorVideo;
    if (!c.el) return;
    c.el.classList.remove(CLASSE_SEM_CURSOR);
    c.el = null;
  }

  function esconderCursorDoVideo () {
    const c = cursorVideo;
    c.timer = 0;
    if (!enabled || cursorTelaCheia || c.el) return;
    const parado = Date.now() - c.ultimo;
    if (parado < TEMPO_CURSOR) {
      c.timer = setTimeout(esconderCursorDoVideo, TEMPO_CURSOR - parado);
      return;
    }
    const p = playerNoPonto(c.x, c.y);
    if (!p || videoPequeno(p.v)) return;
    prepararEstiloCursor(p.el);
    /* Player dentro de shadow DOM: a regra da página não chega lá; ela vai também na raiz dele */
    const raiz = p.el.getRootNode && p.el.getRootNode();
    if (raiz && raiz !== document && raiz.host) usarEstilo('cursor', '.' + CLASSE_SEM_CURSOR + ', .' + CLASSE_SEM_CURSOR + ' * { cursor: none !important; }', raiz);
    c.el = p.el;
    p.el.classList.add(CLASSE_SEM_CURSOR);
    log('cursor escondido em cima do vídeo', p.v);
  }

  function aoMexerMouseSobreVideo (event) {
    const c = cursorVideo;
    /* Alguns navegadores mandam um "movimento" sem sair do lugar quando a página muda: não conta */
    if (event.type === 'mousemove' && event.movementX === 0 && event.movementY === 0) return;
    c.x = event.clientX;
    c.y = event.clientY;
    c.ultimo = Date.now();
    if (c.el) mostrarCursorDoVideo();
    if (!c.timer && enabled) c.timer = setTimeout(esconderCursorDoVideo, TEMPO_CURSOR);
  }

  if (OPCOES.esconderCursorSobreVideo) {
    document.addEventListener('mousemove', aoMexerMouseSobreVideo, { capture: true, passive: true });
    document.addEventListener('mousedown', aoMexerMouseSobreVideo, { capture: true, passive: true });
  }

  if (OPCOES.esconderCursorEmTelaCheia) {
    document.addEventListener('fullscreenchange', aoTrocarTelaCheiaCursor);
    document.addEventListener('webkitfullscreenchange', aoTrocarTelaCheiaCursor);
    if (EM_IFRAME) window.addEventListener('resize', aoTrocarTelaCheiaCursor, { passive: true });
    /* O AdGuard pode injetar o script com a tela cheia já aberta */
    if (fullscreenElement()) aoTrocarTelaCheiaCursor();
  }

  {
    /* Vídeos comuns: o aviso de início passa pelo documento */
    document.addEventListener('playing', aoComecarVideo, true);

    /*
     * Vídeos dentro de shadow DOM (Reddit): o aviso de início não chega ao
     * documento, então cada vídeo recebe o próprio ouvinte quando dá play.
     */
    if (BUSCAR_SHADOW) {
      const ouvindo = new WeakSet();
      const tocar = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        if (this instanceof HTMLVideoElement && !ouvindo.has(this)) {
          ouvindo.add(this);
          this.addEventListener('playing', aoComecarVideo);
        }
        return tocar.apply(this, arguments);
      };
    }

    /*
     * Vídeo que já tocava antes de o script chegar (o AdGuard pode injetar
     * depois do início, sobretudo no Safari): o aviso de início já passou, então
     * confere ao entrar e quando a página termina de carregar.
     */
    const conferirJaTocando = () => {
      for (const v of document.getElementsByTagName('video')) {
        if (isPlaying(v) && v.readyState > 2) aoComecarVideo({ target: v });
      }
    };
    conferirJaTocando();
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', conferirJaTocando, { once: true });
  }

  log('carregado no modo', MODO_ALT ? 'alternativo' : 'normal', '| velocidade salva', velocidadeSalva, '| mudo salvo', mudoSalvo,
    temGM ? '' : '(sem armazenamento do AdGuard: vale só neste site e pode sumir nos players embutidos)',
    EM_IFRAME ? '| iframe de ' + host + ' na aba de ' + hostAba : '');
})();
