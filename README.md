# 🗺️ Mapa Quiz

**Jogue online:** https://mapaquiz.com.br

Jogo de quiz geográfico no estilo dos quizzes de mapa do HugeQuiz, cobrindo os
5.571 municípios do Brasil. Roda 100% offline no navegador — basta abrir o
`index.html` (duplo clique) — e guarda seus recordes pessoais por configuração
no `localStorage` do navegador. Quem quiser continuar a maratona no celular e
no computador pode **entrar com a conta Google**: o progresso é sincronizado
pela pasta de dados de aplicativo do próprio Google Drive, sem servidor do
jogo no meio (ver [Conta Google](#conta-google-sincronização-entre-aparelhos)).

## Tela inicial: três portas de entrada

Antes do catálogo completo, a tela inicial oferece três convites:

1. **Desafio do dia** — entra direto na partida do dia.
2. **Conhece bem o seu estado?** — escolha a UF e jogue dez duelos de
   "Maior ou menor?" só com cidades dela, sem digitar nada. No fim, o jogo
   sugere o próximo passo: citar as 10 maiores do estado. Quem tem uma
   maratona em andamento vê, no lugar, **Continuar sua maratona**.
3. **Explorar todos os jogos** — abre o catálogo (aberto por padrão no
   desktop, dobrado no celular; a escolha fica lembrada).

Cada modo abre com uma **configuração recomendada** e o botão Iniciar em cima; as
opções ficam dobradas em **Personalizar** (a região do jogo fica sempre à
vista). A configuração recomendada é a que os campos já trazem por padrão.

## Desafio do dia

Todo dia o jogo sorteia **um município secreto, o mesmo para todo mundo**
(entre os de 100 mil+ habitantes), e você o procura como no "Onde estou?":
cada palpite responde com a distância e a direção. Uma jogada por dia; o
resultado vira uma linha de emojis para compartilhar (🟩 até 50 km, 🟨 até
200, 🟧 até 500, 🟥 até 1.000, ⬛ além disso, 💡 por dica, 🎯 no acerto), e
dias seguidos vencidos formam a sequência 🔥. O sorteio é determinístico
(semente = número do dia desde 1º/9/2026), então não depende de servidor.

O texto compartilhado leva o link `mapaquiz.com.br/#diario`, que abre direto o
desafio da data em que for aberto. No fim, a tela mostra os seus números (dias
jogados, acertos, melhor sequência e em quantos palpites você costuma achar) e
convida para o Cerco do município secreto.

## Modos de jogo

**1. Círculos por distância** — chute cidades; cada palpite cobre todos os
municípios num raio fixo (configurável, ex.: 100 km). Cubra o máximo do país
(por população, por número de cidades, por área em km² ou por PIB em R$)
antes de acabarem os palpites — ou o tempo. Por padrão vale a regra dura: uma cidade que já caiu dentro de um
círculo não pode mais ser usada como palpite (desligável na configuração).

**2. Círculos por população** — cada cidade chutada vira o centro de um círculo
que cresce até somar a população alvo (ex.: 1 milhão de habitantes) — ou, se
preferir, até somar o PIB alvo (ex.: R$ 50 bilhões). Cidades
grandes geram círculos pequenos; cidades vazias geram círculos enormes.
Estratégia: onde ancorar os círculos para cobrir o máximo do Brasil? Aqui a
ordem importa ainda mais: com a regra padrão, cidade coberta não vale mais
como palpite — gaste as grandes antes que um círculo vizinho as engula.

**3. Faixas do mapa** — o mapa é dividido em faixas de latitude, longitude,
anéis concêntricos em volta de uma cidade à sua escolha ou uma grade de
quadrados (latitude × longitude). Em cada faixa/célula é preciso nomear as N
maiores cidades; a cor da faixa vai se intensificando conforme você acerta,
até o tom cheio quando ela está 100% respondida. Tudo configurável: largura
em km, quantidade de cidades por faixa e o centro dos anéis.

**4. Top N cidades** — o modo raiz do HugeQuiz: cite de memória as N maiores
cidades (100 por padrão), contra o relógio, com um orçamento de palpites ou
sem limite nenhum — com o ranking por população ou por PIB, à sua escolha.
Cada acerto acende
a cidade no mapa com a posição no ranking, e um placar por porte mostra
quantas você já achou em cada faixa de população (ex.: 3/10 entre 500 mil e
1 milhão) — ou de PIB, no ranking por PIB (ex.: 5/9 entre R$ 50 e 100 bi).

**5. Onde estou?** — o jogo sorteia um município secreto (com o porte mínimo
que você escolher) e cada palpite responde com a distância e a direção até
ele; a cor dos pontos esquenta do azul ao vermelho conforme você se aproxima.
Encontre-o no menor número de palpites: acertar de primeira vale 100%, e cada
palpite (ou dica) extra desconta 4 pontos. Antes do primeiro palpite uma caixa
explica a missão; as três dicas (estado com zoom no mapa, porte e distância
da capital, máscara do nome) ficam todas à vista conforme são pedidas.

**6. Onde fica? (clique)** — o inverso: o jogo mostra o nome de um município
e você clica no mapa onde acha que ele fica. Até 15 km de erro vale 100% da
rodada; a pontuação cai linearmente até zerar em 500 km. Durante a partida os
pontos dos municípios somem do mapa — só o contorno das UFs fica de guia.

**7. Maratona completa** — cite **todos** os municípios da região (os 5.571
do Brasil, se tiver coragem), no seu ritmo. O progresso e o relógio ficam
salvos no navegador: pause e continue quando quiser. O placar acompanha também
a população e o PIB já citados. No alto da lista lateral fica a **emenda do topo**
("Acertou **as 37 maiores**"): não só 15/15 acima de 1 milhão, mas até onde o
ranking da região está inteiro, sem buraco nenhum — o número trava na primeira
que falta e destrava de uma vez quando ela sai. Abaixo vêm os contadores por
porte (1 mi+, 500 mil–1 mi, …) e por UF — cada UF mostra quantas das 10 maiores
cidades você já citou (★), e clicar em qualquer dessas linhas (a da emenda
inclusive) revela a posição da maior que ainda falta ("a 3ª do estado"), sem
entregar o nome. O último município acertado fica
destacado em tinta escura no mapa — ponto pulsante com o nome numa etiqueta (e o
território, com Formas ligado) — até o próximo acerto, para você ver na hora onde fica
o que acabou de digitar.

**8. Caminho por divisas** — saia de um município e chegue a outro (Chuí →
Oiapoque, por padrão) citando sempre um município que faz **divisa** com o
último citado: uma viagem de carro geográfica, digitada de memória. O jogo
desenha a corrente no mapa e pontua contra o caminho mínimo real (calculado
por busca em largura no grafo de divisas): fez em 5 saltos o que dava em 4,
vale 80%. Ao final (ou na desistência), um traçado pontilhado revela um
caminho ótimo.

**9. Cerco** — o jogo mostra um município (escolhido ou sorteado por porte) e
você nomeia **todos** os que fazem divisa com ele — inclusive os de outra UF.
O mapa já abre com o zoom na vizinhança. Trivial para o Rio de Janeiro (6
vizinhos), brutal para Uberlândia (7) ou São Paulo (21).

**10. Mancha** — comece por qualquer município; depois só vale citar quem faz
divisa com a sua mancha. O território contíguo vai crescendo pelo mapa (com o
botão Formas ligado é um espetáculo) e o placar conta municípios e
população anexados. Jogue livre ou contra o relógio.

**11. Ponte** — o jogo sorteia dois municípios e você constrói uma corrente
de divisas que os conecte. Cada palpite precisa encostar no que já está
marcado, então dá para crescer dos dois lados até as pontas se encontrarem.
Cooperativo por natureza, ótimo para começar — e pontua contra a ligação
mínima possível.

**12. Modo estudo** — o atlas para aprender antes de competir: sem pontuação
e sem relógio, o mapa da região abre todo revelado. Busque qualquer município
(ou clique nele no mapa) e veja a ficha completa — população, PIB, área,
posição nos rankings do Brasil e da UF, PIB per capita, densidade e com quem
faz divisa (os vizinhos são links para a ficha deles). A lista lateral traz o
ranking da região ordenável por população, PIB ou área, e o placar mostra os
totais da região. Funciona com o Brasil inteiro ou com uma UF só.

**13. Maior ou menor?** — reconhecimento, não evocação: a rampa de entrada
para quem ainda não tem nomes na ponta da língua. Duas cidades na tela, toque
na que tem mais habitantes — ou mais área, mais PIB, mais densidade, maior PIB
per capita (surpresa garantida: cidades de royalties e mineração ganham de
capitais), ou a que fica mais ao norte/a leste. Sem teclado (teclas 1 e 2
também valem). Os pares vão ficando mais parecidos ao longo da partida: a
distância entre os dois no ranking encolhe de ~40% do universo na primeira
rodada a ~2% na última. Depois de cada resposta os valores dos dois aparecem,
com a razão entre eles, e as duas cidades acendem no mapa. O formato
**Ordene** troca o duelo por cinco cidades: toque na ordem, da menor para a
maior; a rodada vale a fração de pares na ordem certa (errar uma posição não
zera a rodada). Porte das cidades, métrica e número de rodadas configuráveis;
recorde por configuração.

**Região do jogo** — qualquer modo pode ser jogado com o Brasil inteiro ou só
com uma UF (o mapa aproxima o estado e municípios de fora somem). Raio de
30 km em Minas é outro jogo. No Cerco a região vale só para o sorteio do
alvo: os vizinhos contam mesmo quando ficam do outro lado da divisa estadual.

**Dicas** — nos modos de alvos nomeados (faixas, Top N, Onde estou?,
maratona, e os quatro modos de divisas), o botão Dica — logo abaixo do campo
de palpite, com o rótulo dizendo o que a próxima dica revela e quanto custa —
dá pistas do maior alvo que falta (primeira letra, população, onde). Nas variantes
da maratona por palavra e por 3 letras, informa a inicial e a quantidade de cidades novas da próxima jogada. Nos modos
com recorde cada dica tem custo: −1 acerto no resultado (faixas/Top N/Cerco/
Mancha), +1 palpite no placar (Onde estou?) ou +1 salto/município
(Caminho/Ponte); na maratona é de graça. No Caminho e na Ponte a dica aponta o
próximo passo de um caminho mínimo. No **Onde estou?** e no **Desafio do dia**
as três dicas vão do amplo ao específico e ficam todas à vista: 1) o estado
(e o mapa aproxima nele); 2) o porte — população, posição no ranking da UF e
distância e direção a partir da capital (ou "é a capital"); 3) a máscara do
nome, com a inicial de cada palavra e o tamanho (`S__ J___ dos C_____`).

**Limite da partida** — nos modos de círculos, escolha entre limitar por
número de palpites (ex.: 10 chutes, sem pressa) ou por tempo (ex.: 30 minutos
com palpites ilimitados). Faixas pode ser jogado livre ou contra o relógio.
O **Top N** aceita os três: livre, contra o relógio ou **por nº de palpites** —
aí some a pressa e sobra a pontaria, porque cada cidade nova que você cita
gasta um palpite, esteja ela no ranking ou não. Nome inexistente, cidade fora
da região do jogo e repetição de um acerto não gastam nada; o campo sugere
20% de folga sobre o N escolhido (100 maiores → 120 palpites) até você mexer
nele. Quando o tempo esgota ou o orçamento acaba, a partida encerra sozinha,
revela o que faltou e o resultado vale para o recorde daquela configuração
(cada limite tem o seu recorde, separado na chave: `|tempo=15`, `|palpites=120`).

**Desafio por link** — o botão Desafiar copia um link com a configuração
atual (e seu recorde como marca a bater). Quem abrir o link joga exatamente o
mesmo desafio: nos modos com sorteio (Onde estou?, Onde fica?, Cerco sorteado,
Ponte, Maior ou menor?) o link leva também a **semente** do sorteio
(`&seed=…`), então o município secreto, a sequência de cidades ou o par da
ponte são os mesmos para quem enviou e para quem recebe. Ao copiar o link da
tela de configuração, sua próxima partida naquele modo usa a mesma semente; o
botão Desafiar do fim da partida leva a semente da partida que acabou de
ser jogada. A semente não entra na chave do recorde — o recorde continua
sendo por configuração.

**Relatório pós-partida** — ao final, o jogo mostra o que de maior ficou de
fora: população na mesa e as maiores cidades esquecidas.

## Tutorial

Na primeira visita um tutorial guiado (holofote sobre cada parte da tela)
apresenta o Desafio do dia, o convite do seu estado, a legenda dos jogos, as camadas do mapa (Satélite,
Pontos, Formas), o zoom, a digitação e os recordes. Ele volta pelo botão
Como jogar, no topo.

## Outros mapas: bairros e rios

O menu **Outros mapas** no topo reúne **Rios do Brasil** e **Bairros do Rio**,
sem acrescentar opções à configuração dos municípios. O menu funciona por
teclado, fecha com Escape ou clique fora e indica a página atual.

### Bairros do Rio

`bairros-rio.html` é o quiz dos **166 bairros oficiais do município do Rio de
Janeiro**, conforme a base da Prefeitura / IPP consultada em 07/09/2026.
Cada nome correto colore seu território; o último acerto aparece em tinta escura.
Acentos, maiúsculas, espaços e hífens são ignorados. São Cristóvão também
vale pelo nome abreviado; Freguesia exige Jacarepaguá ou Ilha do Governador.
Municípios vizinhos, regiões e localidades que não são bairros oficiais não
contam como alvos.

Jogue sem limite ou contra o relógio (1–240 minutos), com dicas gratuitas de
inicial e região administrativa. Encerrar revela todos os bairros restantes
no mapa e em uma lista. Os recordes usam o mesmo armazenamento e backup do
jogo, com chaves próprias por duração e versão da base. Os limites podem ser
ocultados, e o mapa aceita zoom, arrasto e pinça. Não há consultas externas
para jogar: a geometria fica em `data/bairros_rio.js`, carregada só nesta página.

O objetivo pode ser **bairros**, **população** ou **área**. A barra de progresso,
o percentual final e o recorde seguem o critério escolhido; o placar acompanha
os três e mostra “Você acertou X dos 10 bairros mais populosos”. Cada acerto,
a lista e o mapa revelado mostram habitantes e km². Os recordes anteriores
por quantidade de bairros são preservados; população e área têm chaves próprias
por objetivo, duração e versão dos dados.

A população vem do **Censo 2022 / IPP** (6.211.223 habitantes no total), e a área
vem do campo `Shape__Area` da cartografia municipal em metros quadrados, convertido
para km² antes da simplificação do mapa. São referências de datas distintas.
Argentino não tem população individual nessa base: pertence ao conjunto censitário
de Brás de Pina (45.048 habitantes). Essa população só é creditada quando ambos
forem acertados, sem estimar a divisão nem contar habitantes duas vezes. O ranking
usa as unidades da base censitária; esse conjunto não está entre os 10 primeiros.
O gerador interrompe a execução se aparecer outra lacuna que exija revisar essa
correspondência. Testes dos cálculos: `node tools/test_bairros_metricas.cjs`.

Fonte: [Limite de Bairros — Prefeitura do Rio / IPP](https://pgeo3.rio.rj.gov.br/arcgis/rest/services/Cartografia/Limites_administrativos/FeatureServer/4).
Para regenerar: `node tools/build_bairros_rio.mjs` (Node 18+). Se a composição
dos bairros mudar, atualize também a versão da base na chave dos recordes.
Validação de navegador: `node tools/test_bairros.cjs`, com Playwright no
`NODE_PATH` e Microsoft Edge instalado. O teste cobre todos os nomes, relógio,
recordes, dicas, ambiguidades, layout móvel e regressão básica dos outros modos.

### Quiz dos rios do Brasil

A página `rios.html` (em **Outros mapas → Rios do Brasil**) é um segundo quiz, agora de
hidrografia: digite o nome de um rio (`rio amazonas`, `sao francisco`,
`paraibadosul` — as mesmas regras frouxas de digitação do quiz principal) e o
traçado inteiro dele acende no mapa, da nascente à foz. O placar conta os
quilômetros de rio acesos; a espessura de cada traço acompanha a extensão, e
os rios ainda não descobertos aparecem como um relevo esmaecido no papel
(desligável no botão Traços) — dá para caçar um meandro intrigante e tentar
adivinhar quem ele é.

Dois conjuntos: **grandes rios** (nível 1 da hidrografia da ANA, 79 alvos) ou
**todos com afluentes** (níveis 1 + 2, 412 alvos e ~116 mil km). Rios
homônimos acendem juntos e contam uma vez — há cinco Rio Verde e seis Rio
Branco. Nomes com alternativa oficial ("Rio São Manuel ou Teles Pires")
valem pelas duas. Jogue livre ou **contra o relógio** (minutos à escolha):
o tempo esgotado encerra a partida sozinho. A dica aponta o maior que falta;
encerrar revela os esquecidos em pontilhado vermelho e registra o recorde no
navegador — cada combinação de conjunto e duração tem o seu, como nos outros
modos.

## Seus pontos cegos

A página `estatisticas.html` (botão Pontos cegos no topo) guarda, no seu
navegador (ou em todos os seus aparelhos, com a conta Google ligada), o que o
jogo aprendeu sobre o que você sabe de cada município — por **dimensão**, não
só "já citou" (`js/conhecimento.js`, chave `mapaquiz.conhecimento.v1`):

| Dimensão | O que registra |
|---|---|
| citou (`c`) | digitou o nome de memória — no máximo uma vez por partida |
| localizou (`l`, `lp`) | rodadas do "Onde fica?" em que foi o alvo e a soma das pontuações (a média diz se você acerta o lugar) |
| faltou (`f`) | era alvo (faixas, Top N, cerco, secreto do Onde estou?) e ficou sem nome até o fim |
| dica (`d`) | o jogo revelou pistas sobre ela a pedido |
| comparou (`k`, `ka`) | apareceu num duelo/ordenação do Maior ou menor?, e quantas vezes você acertou |

A página desenha o mapa do que falta (as regiões que nunca aparecem nos seus
palpites, as maiores cidades que você nunca citou, a cobertura por UF) e as
listas por dimensão: os alvos que você mais deixou passar e as cidades cujo
nome você sabe mas põe longe do lugar. A contagem antiga (`mapaquiz.citadas.v1`)
é migrada sozinha na primeira leitura, e backups antigos continuam entrando.

## Mapa de densidade de municípios

Fora do jogo (em **Outros mapas**), a página `densidade.html` mostra um
mapa de calor do Brasil: cada ponto do território é colorido pela quantidade
de municípios (sedes municipais) existentes num raio de X km dele — raio
ajustável de 20 a 500 km. Passe o mouse para ler o valor em qualquer ponto e
clique para fixar um círculo e listar os municípios dentro dele. O painel
mostra ainda o pico de densidade do país para o raio escolhido (com 100 km, o
recorde fica no oeste catarinense, na fronteira dos minifúndios de SC e RS).

## Mapas do Censo 2022: onde mora a população

Duas páginas fora do jogo (em **Outros mapas**) mostram a mesma coisa em dois
recortes diferentes do Censo Demográfico 2022 do IBGE:

| Página | Recorte | Unidades | Malha |
|---|---|---:|---:|
| `censo-areas.html` | áreas de ponderação | 14.406 | 5,3 MB |
| `censo-setores.html` | setores censitários | 468.061 | 76 MB (um arquivo por UF) |

A **área de ponderação** é o pedaço em que o IBGE divide um município para
expandir a amostra do Censo; nas cidades grandes ela coincide com bairros
("Copacabana", "Complexo do Alemão 2", "Barra da Tijuca 1"). O **setor
censitário** é a menor unidade publicada — a área que um recenseador percorre,
cerca de 300 domicílios: um quarteirão na cidade, dezenas de quilômetros no
interior da Amazônia.

As duas páginas têm os mesmos controles:

- **Cor por densidade ou por população.** Repare que os dois recortes são
  desenhados para ter população parecida em cada unidade, então é a
  **densidade** que revela o desenho do país; a população deixa o mapa quase
  todo do mesmo tom. A escala de cor pode ser log ou linear, e é cortada nos
  percentis 2 e 99,8 — sem esse corte, um setor de 380 m² com 442 moradores
  (existe, na Bela Vista em São Paulo: 1,16 milhão de hab/km²) espreme todo o
  resto no pé da rampa.
- **Barras 3D.** Cada unidade vira um prisma com altura proporcional ao valor,
  em escala linear, raiz ou log, com exagero vertical ajustável. Arraste para
  mover, Shift + arraste (ou botão direito) para girar e inclinar.
- **Zoom, busca por município, tooltip e ranking** das doze unidades mais
  densas (ou mais populosas) — clicar numa linha do ranking voa até ela.

O painel também responde à pergunta que dá o tamanho da concentração
brasileira: **metade da população do país mora em 0,11% do território**
(9.718 km² em 188.897 setores censitários).

### Como a malha cabe no navegador

Desenhar 468 mil polígonos a 60 quadros por segundo não é possível em canvas
2D, e nem precisa ser. O que as páginas fazem:

- A malha é guardada como **topologia** (arcos compartilhados entre unidades
  vizinhas, no estilo TopoJSON) com as coordenadas quantizadas em inteiros
  pequenos, simplificada pelo mapshaper preservando a topologia — assim
  fronteiras vizinhas continuam coincidindo e não aparecem frestas.
- O decodificador (`js/censo-topo.js`) transforma isso em *typed arrays* numa
  passada só, junto com caixa envolvente, centroide e um índice espacial em
  grade para achar a unidade sob o ponteiro.
- O desenho (`js/censo-mapa.js`) acontece **em pedaços** num canvas fora da
  tela, com orçamento de 14 ms por quadro. Enquanto o usuário arrasta ou dá
  zoom, aparece a última imagem pronta deslocada (exato para o arrasto,
  aproximado para o zoom); a repintura começa 80 ms depois que a mão para.
  As unidades são pintadas **na ordem da cor**, o que junta os preenchimentos
  de mesmo tom num caminho só, e quem fica menor que um pixel vira um
  retângulo em vez de um polígono.
- No 3D, a ordem de trás para a frente sai de uma **ordenação por contagem**
  em 4.096 faixas de profundidade (O(n), refeita a cada giro).

Os dados são gerados por `tools/build_censo.py` (precisa de `geopandas`,
`pyogrio` e do `mapshaper`), que baixa ~1,9 GB de malhas e tabelas do IBGE e
escreve `data/censo_ap.js` e `data/censo_setores_*.js`. Fontes: malha das áreas
de ponderação 2022, malha dos setores censitários 2022, de-para setor × área de
ponderação e a tabela “básico” dos Agregados por Setores Censitários (variável
`v0001`, pessoas residentes). Os totais conferem com o publicado:
**203.080.756 habitantes**. Na página de setores faltam 38 setores (8.116
habitantes, 0,004% do país) que perdem a geometria na limpeza topológica.

## Como jogar

- Digite o nome da cidade e aperte Enter. Acentos, maiúsculas, hífens e até
  espaços são ignorados (`sao jose dos campos` e `riodejaneiro` funcionam).
- Errou a grafia? O jogo pergunta "Você quis dizer…?" e o nome sugerido já
  vale como palpite. Nos modos em que lembrar o nome é o jogo (Top N, Faixas,
  Maratona e os de divisas), só com uma letra de diferença.
- Se houver mais de um município com o mesmo nome, especifique a UF:
  `Bom Jesus, RS` (ou `bom jesus rs`).
- Zoom pelos botões +/− no canto do mapa ou pela roda do mouse; arrastar
  move, duplo clique (ou ⌂) restaura.
- Os pontos descobertos são coloridos pela população do município — do
  amarelo (cidade pequena) ao vinho (São Paulo); a legenda fica no canto do
  mapa.
- O botão Pontos escolhe se os municípios ainda não descobertos aparecem
  esmaecidos (padrão) ou ficam ocultos até você acertá-los.
- A camada Formas pinta também o território dos municípios marcados, não só
  o ponto da sede — acertou Rio de Janeiro, acende o polígono inteiro do
  município. A malha dos 5.570 municípios (~2,4 MB) só é carregada na
  primeira vez que o botão é ligado; quem não usa não paga nada. Com ele
  ligado aparece o botão Alta definição, que troca pela malha intermediária
  do IBGE (~9,5 MB, 2,5 MB comprimidos): contornos bem mais detalhados para
  quem dá zoom — no mapa inteiro a diferença não aparece.
- Com as Formas ligadas, "Pintar pela cor" escolhe entre a cor **do estado**
  (padrão: quatro cores de mapa político, com o tom mais escuro a partir de
  30 mil, 100 mil e 500 mil habitantes) e a **da população** (a escala dos
  pontos). Um contorno fino mostra os municípios que ainda faltam, menos no
  Onde fica?.
- Passe o mouse sobre uma cidade já revelada/coberta para ver nome, população,
  área e PIB. Com o botão Formas ligado, o território inteiro do município
  responde ao mouse — não é preciso acertar o pontinho da sede.

### Variantes da maratona: nome completo, palavra ou 3 letras

Na configuração da Maratona, **Como completar os municípios** permite escolher
**Nome completo**, **Por palavra** ou **Por 3 letras**.

Em **Por palavra**, cada palpite acende
todos os municípios da região que têm aquela palavra inteira no nome —
"são" acende São Paulo, São Luís e as outras dezenas, mas não Mansão; "são
josé" acende só os São José; "rita sp" restringe à UF. Por padrão, "de", "do",
"da", "dos", "das", "e" e "d" só valem acompanhados. O controle **Considerar
“de”, “do”, “da”, “dos”, “das”, “e” e “d”**, na configuração e durante a partida,
permite usá-los sozinhos e incluí-los nas dicas e no ranking. A preferência
fica salva neste navegador. Alterná-la preserva o progresso da variante;
desligá-la não desfaz cidades já encontradas.

Em **Por 3 letras**, basta digitar ao menos as três primeiras letras do nome:
"ita" acende Itaúna, Itabira, Itatinga e todos os municípios cujo nome começa
assim. A busca ignora acentos, maiúsculas, espaços e hífens ("jip" encontra
Ji-Paraná); "ita mg" restringe à UF. Um
prefixo maior, como "itab", restringe os resultados. Só o início do nome
conta: "ita" não acende Santa Rita. Palpites de uma ou duas letras não valem.

Nessas duas variantes, o **placar** mostra se você acertou o termo nº 1,
quantos acertou entre os 10, 25 e 50 primeiros e quantos primeiros em sequência.
As posições são fixas pelo total de cidades da região (desempate alfabético),
não mudam conforme as cidades vão sendo cobertas. Só contam palavras digitadas
individualmente ou prefixos de exatamente três letras; cobrir cidades com outra
jogada não conta como ter adivinhado os termos delas. Um termo correto ainda
entra no placar se suas cidades já estavam marcadas. Sufixos de UF são aceitos.
Não há lista de respostas, nem botão para revelá-las.

A **dica grátis**, apenas quando pedida, informa a inicial e quantas cidades
novas a próxima palavra ou prefixo completa. Prioriza os termos ainda não
citados que revelam mais cidades restantes; nunca mostra o termo completo.
Se só faltarem cidades de termos já usados com restrição de UF, a dica pode
voltar a um deles para completar a região. Na variante por nome completo,
a dica continua sendo a maior cidade que falta.

O histórico de termos fica salvo com o progresso, sem limite de oito palpites,
e é unido na importação de backup e na sincronização. Para partidas antigas,
o progresso das cidades é preservado e só os termos comprovados pelos últimos
palpites salvos são recuperados; a interface avisa quando o histórico é parcial.
Os acertos novos ficam todos registrados. O controle de conectivos recalcula
as posições e os contadores, sem apagar os termos já acertados.

Cada variante salva seu progresso e tempo separadamente por região, inclusive
no backup e na sincronização da conta. Nas três variantes o placar mostra município, população,
PIB e área já cobertos, e o canto do mapa lista os últimos palpites certos
(clicar num deles acende de novo o que ele revelou).

## Recordes e backup

Cada combinação exata de modo + parâmetros tem seu próprio recorde (maior %;
em caso de empate, menor tempo), salvo no navegador. O botão Recordes lista
todos, com opção de apagar individualmente ou tudo — e de exportar/importar um
**backup completo** em JSON: recordes, progresso da maratona, o registro dos
pontos cegos e histórico do Desafio do dia. A importação só mescla
(melhor recorde de cada configuração, união dos municípios da maratona, maior
contador de cada dimensão dos pontos cegos, união dos dias), nunca apaga nada.
Backups antigos (só recordes, ou com a contagem antiga de citadas) continuam
válidos.

Cada recorde guarda também a **versão das regras** de pontuação
(`RECORDES.VERSAO_REGRAS`, em `js/recordes.js`) e a **versão dos dados**
(`MUNICIPIOS_META.versao`, no cabeçalho de `data/municipios.js`). Quando uma
fórmula de pontuação mudar, suba a versão das regras; quando a base do IBGE
for regenerada, o `build_data.py` grava a nova versão. Recordes de outra
versão ficam marcados (versão antiga) na lista e o próximo resultado
naquela configuração os substitui em vez de ser comparado com eles.

## Conta Google: sincronização entre aparelhos

Quem joga a maratona no celular e no computador pode **entrar com Google**
(botão Entrar no topo, ou em Recordes). O que acontece (`js/conta.js`):

- O jogo usa o Google Identity Services (fluxo de token no navegador) e pede
  só o e-mail e o escopo `drive.appdata` — a **pasta de dados de aplicativo**
  do Google Drive do próprio jogador, que nenhum outro app enxerga e que não
  aparece na lista de arquivos dele.
- O backup completo (o mesmo JSON do botão Exportar) fica lá, num arquivo só
  (`mapaquiz-backup.json`). Não existe servidor do Mapa Quiz no meio: o
  navegador fala direto com o Drive.
- Ciclo de sincronização: se o arquivo mudou desde a última leitura deste
  aparelho, baixa e **mescla** no local (a mesma mesclagem do importar
  backup); se o local difere do último enviado, envia. Dois aparelhos podem
  escrever em qualquer ordem — o resultado converge.
- Quando sincroniza: ao entrar; ao recarregar a página com o token ainda
  válido; 5 s depois de qualquer mudança (recorde, acerto na maratona,
  ponto cego, Desafio do dia); ao fechar a aba (`pagehide`, com `keepalive`);
  e, dentro de um clique, ao **iniciar/continuar a maratona** (baixa antes de
  abrir a partida, com prazo de 6 s) e ao **pausar/sair** dela. Se a maratona
  já está aberta quando chega progresso de outro aparelho, os municípios
  entram na partida na hora, sem reiniciar.
- O token do Google dura ~1 h e só pode ser renovado dentro de um gesto do
  usuário (senão o navegador bloqueia a janela). Expirado, a sincronização
  fica "pendente" e é concluída no próximo clique que importa (iniciar,
  pausar, o botão Sincronizar agora); quem já autorizou não vê tela nenhuma.
- **Sair** revoga o acesso e esquece a conta neste aparelho; o progresso
  continua aqui e no Drive.

Para ligar, crie um **ID do cliente OAuth 2.0** (tipo *Aplicativo da Web*) no
[Google Cloud Console](https://console.cloud.google.com/apis/credentials):
ative a *Google Drive API* no projeto, configure a tela de consentimento
(o escopo `drive.appdata` não é sensível, então não exige verificação),
acrescente `https://mapaquiz.com.br` (e `http://localhost:8000`, para
testar) em *Origens JavaScript autorizadas* e cole o ID em
`google.clientId` no `js/config.js`. Sem o ID, o botão não aparece; em
`file://` o login também fica desligado (o Google exige origem `http(s)`).

O botão Compartilhar no fim de cada partida compartilha o resultado (menu nativo no
celular; copia o texto no desktop) com o link de desafio da mesma
configuração.

## Testes

Sem dependências: `npm test` roda os testes de `tests/` com o `node:test`
(Node 18+) e o teste das métricas dos bairros. Cobrem a geometria
(`geo.js`), a busca e a normalização de nomes, as invariantes dos dados de que
os motores dependem em silêncio (5.571 municípios, ids únicos, ordenados por
população, um único registro zerado), os motores com semente (mesma semente,
mesma partida), as fórmulas de pontuação, o Maior ou menor?/Ordene, os
recordes com versão e a mesclagem do registro de pontos cegos. `npm run check`
confere a sintaxe de todos os scripts. A GitHub Action em
`.github/workflows/ci.yml` roda os dois a cada push.

## Dados

| Dado | Fonte |
|---|---|
| População por município | IBGE, Censo Demográfico 2022 (agregado 4709, variável 93) |
| Área territorial por município | IBGE, Censo Demográfico 2022 (agregado 4714, variável 6318) |
| PIB por município (a preços correntes) | IBGE, PIB dos Municípios 2023 (agregado 5938, variável 37) |
| Coordenadas (sede municipal) | [kelvins/municipios-brasileiros](https://github.com/kelvins/municipios-brasileiros), com seis sedes corrigidas pelo Wikidata/OSM (`CORRECOES_COORD` no `build_data.py`) |
| Contorno das UFs | IBGE, API de malhas (qualidade máxima) |
| Forma dos municípios (camada Formas) | IBGE, API de malhas — qualidade mínima (padrão) e intermediária (Alta definição) |
| Grafo de divisas (modos Caminho/Cerco/Mancha/Ponte) | derivado da malha municipal pelo `build_data.py` |
| Fundo de satélite (camada Satélite) | NASA Blue Marble Next Generation, 500 m/pixel (domínio público) |
| Traçado e nome dos rios (quiz dos rios) | ANA/SNIRH, base hidrográfica ottocodificada, camadas "Hidrografia nível 1 e 2" |

O grafo de "quem faz divisa com quem" não vem de nenhuma fonte extra: como os
polígonos do IBGE encaixam exatamente ao longo das fronteiras, o
`build_data.py` considera vizinhos dois municípios que compartilham 2 ou mais
vértices da malha (um só seria apenas um toque de canto). O resultado —
15.958 divisas entre 5.568 municípios, grau médio 5,7, máximo 21 (São Paulo)
— fica em `data/vizinhos.js` (~320 KB).

Na malha de qualidade mínima o IBGE reduz alguns municípios pequenos a um
triângulo (Taboão da Serra, Cabedelo) ou a metade da área real (Fernando de
Noronha); o `build_data.py` troca esses poucos polígonos pelos da malha
intermediária, e avisa se alguma sede cair a mais de 5 km do próprio
município — foi assim que apareceram as coordenadas erradas da fonte.

Os dados ficam embutidos em `data/municipios.js`, `data/brasil_uf.js`,
`data/malha_municipios.js`, `data/malha_municipios_hd.js` e
`data/vizinhos.js` para o jogo funcionar offline (inclusive aberto via
`file://`) — as malhas só são carregadas se o botão Formas (e Alta
definição) for ligado, e o grafo de divisas só ao entrar num dos modos que o
usam. Para regenerar a partir das fontes:

```bash
cd tools
python3 build_data.py          # baixa tudo da internet
python3 build_satelite.py      # recorta o fundo de satélite dos tiles da NASA
python3 build_rios.py          # baixa a hidrografia da ANA e gera data/rios.js
```

No `build_rios.py`, os trechos da ANA chegam já generalizados pelo servidor
(`maxAllowableOffset`) para a escala do mapa, são emendados por curso d'água
(o mesmo curso ottocodificado troca de nome ao longo do caminho:
Guaporé→Mamoré→Madeira é um código só) e recortados ao contorno das UFs com
uma folga de ~10 km, para não picotar os rios que correm exatamente sobre a
fronteira (Paraguai, Uruguai, Javari…). Rios estrangeiros que só encostam na
fronteira (Beni, Marañon) ficam de fora. O resultado, `data/rios.js`
(~770 KB, 229 KB gzipado), só é carregado pela página do quiz de rios.

Observações: as distâncias usam o centroide (sede) de cada município, não o
polígono; no objetivo "cobrir área", município coberto conta o território
inteiro (a sede caiu no círculo → a área toda soma); Boa Esperança do Norte
(MT), criado em 2023, consta com população, área e PIB 0 por não existir no
Censo 2022 nem no PIB dos Municípios — e, por não existir na malha municipal do IBGE, é o único município
sem forma na camada Formas (fica só o ponto) e fora do grafo de divisas. Ilhabela
(SP) e Fernando de Noronha (PE) são ilhas: não fazem divisa com ninguém, e
por isso não servem de origem/destino/semente nos modos de divisas — todos
os outros 5.568 municípios formam um único bloco conexo.

## Estrutura

```
mapa-quiz/
├── index.html          # página única do jogo
├── privacidade.html    # política de privacidade (LGPD, Analytics, AdSense, conta Google)
├── rios.html           # quiz dos rios do Brasil
├── estatisticas.html   # mapa dos seus pontos cegos
├── bairros-rio.html    # quiz dos bairros do Rio
├── densidade.html      # mapa de densidade de municípios
├── censo-areas.html    # população/densidade por área de ponderação (Censo 2022)
├── censo-setores.html  # população/densidade por setor censitário (Censo 2022)
├── CNAME, ads.txt, robots.txt, sitemap.xml, manifest.webmanifest
├── sw.js               # service worker: o jogo abre sem internet após a 1ª visita
├── css/                # style.css (geral), censo.css, bairros-rio.css
├── fonts/              # Libre Franklin e Libre Caslon Text (OFL), hospedadas localmente
├── img/                # ícone, silhueta do Brasil e imagem de compartilhamento
├── js/
│   ├── config.js       # IDs de serviços (GA4, AdSense, Pix) — o único a editar
│   ├── site.js         # aviso de privacidade, analytics, anúncios, apoio, compartilhar
│   ├── geo.js          # haversine, rumo, círculos geodésicos, projeção
│   ├── dados.js        # índice de municípios + busca/normalização de nomes
│   ├── atlas.js        # as quatro cores dos estados e a escala das Formas
│   ├── modos.js        # motores dos 13 modos de jogo + grafo de divisas + sorteio com semente
│   ├── diario.js       # calendário e sorteio do Desafio do dia
│   ├── recordes.js     # recordes no localStorage (com versão das regras/dados)
│   ├── conhecimento.js # o que o jogador sabe de cada município, por dimensão
│   ├── conta.js        # entrar com Google + sincronização pelo Drive (appdata)
│   ├── rios.js         # quiz dos rios: busca, placar e mapa próprio
│   ├── bairros-rio.js  # quiz dos bairros (com bairros-metricas.js e bairros-ra.js)
│   ├── densidade.js    # cálculo e desenho do mapa de densidade
│   ├── censo-topo.js   # decodificador da malha topológica do Censo
│   ├── censo-mapa.js   # câmera, coroplético e barras 3D dos mapas do Censo
│   ├── censo-pagina.js # painel, legenda, busca e carregamento das duas páginas
│   ├── estatisticas.js # mapa e listas dos pontos cegos
│   ├── navegacao.js    # menu "Outros mapas"
│   ├── tutorial.js     # tutorial guiado
│   └── app.js          # interface, mapa SVG, zoom/pan, Desafio do dia, backup
├── data/               # dados embutidos (gerados)
├── tests/              # testes node:test (npm test)
├── .github/workflows/  # CI: sintaxe + testes
└── tools/              # geradores dos dados e das imagens, e testes dos bairros
```

## Publicação e domínio

O site é servido pelo GitHub Pages a partir da branch `gh-pages`, no domínio
**mapaquiz.com.br** (arquivo `CNAME` na raiz). Para publicar uma atualização,
envie o conteúdo da `main` para lá:

```bash
git push origin main:gh-pages
```

DNS no registro.br (uma vez só), na zona de `mapaquiz.com.br`:

| Tipo | Nome | Valor |
|---|---|---|
| A | `@` | `185.199.108.153` |
| A | `@` | `185.199.109.153` |
| A | `@` | `185.199.110.153` |
| A | `@` | `185.199.111.153` |
| CNAME | `www` | `joaovfcarvalho.github.io.` |

Depois, em *Settings → Pages* do repositório, confirme o domínio
`mapaquiz.com.br` e marque *Enforce HTTPS* (o certificado sai sozinho após a
verificação do DNS, que pode levar até um dia).

## Serviços externos (analytics, anúncios, apoio)

Tudo fica desligado até preencher `js/config.js` — sem os IDs o jogo não
carrega nada de terceiros e nem mostra o aviso de privacidade:

- **`ga4`** — ID do Google Analytics 4 (`G-…`). Só é carregado após o
  jogador aceitar o aviso; envia eventos como `partida_iniciada`,
  `partida_encerrada`, `diario_jogado`, `compartilhou`, `tutorial_abriu`,
  `apoio_abriu`.
- **`adsense.cliente`** — ID do editor (`ca-pub-…`) e os `slots` dos blocos
  (IDs numéricos de dois blocos "Anúncio display" criados no painel do
  AdSense, um para `resultado` e outro para `modos`). **Sem o slot o AdSense
  não serve o bloco** — o espaço fica oculto e o console avisa. Os anúncios
  aparecem só na tela de resultado e no fim da lista de modos, nunca durante
  a partida, e só após o consentimento. Como o script do AdSense só é
  injetado depois do aceite, o robô de verificação do AdSense não o encontra
  no HTML; por isso cada página traz no `<head>` a tag
  `<meta name="google-adsense-account" content="ca-pub-…">` (método oficial
  de verificação, não carrega nada) — se trocar o ID do editor, troque nela
  também. Para o AdSense aprovar o site é preciso ainda um `ads.txt` na raiz
  com a linha `google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0` (o
  ID sem o prefixo `ca-`) — o painel do AdSense mostra a linha exata. Os
  anúncios só passam a aparecer depois que o site é aprovado na revisão do
  AdSense (dias a semanas), e só para quem aceitou o aviso.
- **`pix`** — chave, nome e cidade do recebedor. Liga o botão Apoiar, que
  copia a chave ou o código "Pix copia e cola" (BR Code gerado no navegador,
  com CRC). `apoioLinks` acrescenta links (apoia.se, Ko-fi…).
- **`google.clientId`** — ID do cliente OAuth do login com Google (ver
  [Conta Google](#conta-google-sincronização-entre-aparelhos)). Vazio = sem
  botão de conta.
- **`contatoEmail`** — aparece na política de privacidade.

A imagem de compartilhamento (`img/og.png`, 1200×630) e os ícones são
renderizados de `tools/og.html` e `img/icone.svg`; a silhueta do Brasil e o
ícone vêm de `tools/build_marca.py`.
