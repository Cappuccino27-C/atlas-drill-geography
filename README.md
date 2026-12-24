# Atlas Drill

[Português](#português) · [English](#english)

![Atlas Drill, separador Hoje / Today tab](docs/screenshot.png)

---

## Português

### O que é

**Atlas Drill** é uma aplicação web para aprender os **197 países**: onde ficam no mapa, as bandeiras e as capitais. Usa **repetição espaçada**: o que acertas volta cada vez mais tarde, o que falhas volta logo. É um único ficheiro HTML, sem contas, sem servidor e sem internet depois de aberto. A interface está em **português (PT)** e **inglês (EN)**, com um botão no cabeçalho para trocar. Aceita respostas em português e em inglês, mesmo com pequenos erros de escrita.

### Jogar online

👉 **<https://cappuccino27-c.github.io/atlas-drill-geography/>**

### Descarregar e usar no PC

1. Vai a [**Releases**](https://github.com/Cappuccino27-C/atlas-drill-geography/releases) e descarrega `atlas-drill.html`.
2. Abre o ficheiro com **duplo clique**. Abre no teu browser e **funciona offline**: o mapa, as bandeiras e as fontes vão dentro do próprio ficheiro.

### Onde fica o progresso

O progresso fica guardado **apenas no teu browser, neste computador** (`localStorage`). Não há contas, servidor nem pedidos de rede: ninguém mais o vê. Por isso:

- se limpares os dados do browser, perdes o progresso;
- o ficheiro online e o ficheiro descarregado **não partilham** progresso (são origens diferentes para o browser).

No fim do separador **Progresso** tens **Exportar progresso** (descarrega um `.json` com a data no nome) e **Importar progresso** (escolhes o `.json`, a app valida-o, pede confirmação e substitui o estado). Serve de cópia de segurança e para passar o progresso para outro PC ou para a versão online.

### Funcionalidades

- **Hoje**: uma só ação em destaque, a revisão do dia ou o próximo grupo para aprender. Por baixo ficam o percurso, as tuas confusões e as armadilhas clássicas.
- **Percurso de 17 grupos** de países vizinhos (9 a 14 cada), para aprender por ordem ou saltar para qualquer um.
- **Praticar**: escolhes Mapa, Bandeiras, Capitais ou Mega (uma região inteira de memória), a região e o modo. O tipo de resposta, o tamanho da ronda e a dificuldade ficam em "Mais opções".
- **Explorar**: explora o mapa, pesquisa países e capitais, vê vizinhos e bandeiras parecidas, com modo de autoteste.
- **Progresso**: níveis por competência e por grupo, mapa do que sabes, melhores resultados, confusões frequentes.
- **Modo Extremo**: uma só tentativa, respostas escritas, sem cores nem dicas.
- **Expansão Religião** (opcional, desligada de início): aprende as religiões que mais pessoas seguem em cada país, não a oficial. Liga-se em **Praticar** ou em **Progresso** e entra em Aprender, Revisão, Praticar, Mega, Explorar e Progresso. Não altera o que já aprendeste, e desligá-la guarda o progresso.
- **Expansão População** (opcional, desligada de início): aprende quantas pessoas vivem em cada país, em valor aproximado, e a escala entre eles. Em **Praticar** podes comparar dois países, escrever o valor ("10,4 milhões", "10.4M") ou escolher entre quatro. Comparar não conta para as revisões. Liga-se nos mesmos sítios que a Expansão Religião, e as duas são independentes. Com ela desligada, a população aparece só na ficha do país em **Explorar**.

### Compilar a partir do código

Precisas de **Node 20 ou superior**.

```bash
npm ci
npm run build     # gera dist/atlas-drill.html
npm test          # testes de ponta a ponta com Playwright (npx playwright install chromium, na primeira vez)
```

O `build` gera os dados dos países (`build-data.js`, com as religiões de `religions.json` e as populações de `populations.json`), empacota o código com esbuild e junta tudo, com as fontes e os ícones, no `template.html`.

### Licença e créditos dos dados

O código é **MIT** (ver [LICENSE](LICENSE)). Os dados e as bibliotecas mantêm as licenças originais, descritas em [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md):

- países, capitais e traduções: [mledoze/countries](https://github.com/mledoze/countries) (pacote `world-countries`), **ODbL 1.0**, com atribuição;
- religiões: arquivo do [CIA World Factbook](https://github.com/factbook/factbook.json) (domínio público). São **estimativas**, com o ano indicado na app. Conta a religião maior e qualquer outra com pelo menos metade da percentagem dela, no máximo 3. Em 31 países a resposta foi revista com uma segunda fonte, indicada em [religions.json](religions.json);
- populações: ONU, [World Population Prospects 2024](https://population.un.org/wpp/), projeção média para 2025, **CC BY 3.0 IGO**, com atribuição. Os valores estão em [populations.json](populations.json) e a app mostra-os arredondados, com até 3 algarismos significativos;
- mapa: [Natural Earth](https://www.naturalearthdata.com/) (domínio público) através de `world-atlas` (ISC);
- bandeiras: `country-flag-icons` (MIT); mapas e interação: d3 e topojson (ISC);
- fontes Barlow Condensed, Public Sans e JetBrains Mono: SIL OFL 1.1.

### Autor

**Renato Teixeira**

---

## English

### What it is

**Atlas Drill** is a web app for learning all **197 countries**: where they are on the map, their flags and their capitals. It uses **spaced repetition**: what you get right comes back later and later, what you miss comes back soon. It is a single HTML file, with no accounts, no server, and no internet needed once it is open. The interface is in **English (EN)** and **Portuguese (PT)**, with a switch in the header. Answers are accepted in English or Portuguese, even with small typos.

### Play online

👉 **<https://cappuccino27-c.github.io/atlas-drill-geography/>**

### Download and use on your computer

1. Go to [**Releases**](https://github.com/Cappuccino27-C/atlas-drill-geography/releases) and download `atlas-drill.html`.
2. **Double-click** the file. It opens in your browser and **works offline**: the map, flags and fonts are inside the file itself.

### Where your progress is stored

Your progress is saved **only in your browser, on this computer** (`localStorage`). There are no accounts, no server and no network requests: nobody else can see it. So:

- if you clear your browser data, you lose your progress;
- the online version and the downloaded file **do not share** progress (the browser treats them as different origins).

At the end of the **Progress** tab you will find **Export progress** (downloads a `.json` with the date in its name) and **Import progress** (pick the `.json`, the app validates it, asks for confirmation and replaces the state). Use it as a backup, or to move your progress to another PC or to the online version.

### Features

- **Today**: a single highlighted action, the day's review or the next group to learn. Below it are the path, your mix-ups and the classic traps.
- **A path of 17 groups** of neighbouring countries (9 to 14 each): learn them in order or jump to any of them.
- **Practice**: choose Map, Flags, Capitals or Mega (a whole region from memory), then the region and the mode. Answer type, round size and difficulty are under "More options".
- **Explore**: explore the map, search countries and capitals, see neighbours and look-alike flags, with a self-test mode.
- **Progress**: levels per skill and per group, a map of what you know, best runs, frequent mix-ups.
- **Extreme mode**: one try only, typed answers, no colours and no hints.
- **Religion Expansion** (optional, off by default): learn the religions most people follow in each country, not the official one. Switch it on in **Practice** or **Progress** and it joins Learn, Review, Practice, Mega, Explore and Progress. It does not change what you have already learned, and switching it off keeps your progress.
- **Population Expansion** (optional, off by default): learn roughly how many people live in each country, and how countries compare in size. In **Practice** you can compare two countries, type the value ("10.4 million", "10.4M") or choose from four. Compare does not count towards reviews. You switch it on in the same places as the Religion Expansion, and the two are independent. When it is off, the population only shows in the country card in **Explore**.

### Build from source

You need **Node 20 or newer**.

```bash
npm ci
npm run build     # produces dist/atlas-drill.html
npm test          # end-to-end tests with Playwright (run npx playwright install chromium the first time)
```

The build generates the country data (`build-data.js`, with the religions from `religions.json` and the populations from `populations.json`), bundles the code with esbuild and puts everything, with the fonts and icons, into `template.html`.

### License and data credits

The code is **MIT** (see [LICENSE](LICENSE)). The data and libraries keep their original licenses, listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md):

- countries, capitals and translations: [mledoze/countries](https://github.com/mledoze/countries) (`world-countries` package), **ODbL 1.0**, attribution required;
- religions: archived [CIA World Factbook](https://github.com/factbook/factbook.json) (public domain). They are **estimates**, and the app shows the year. The largest religion counts, plus any other with at least half its share, up to 3. In 31 countries the answer was checked against a second source, named in [religions.json](religions.json);
- populations: United Nations, [World Population Prospects 2024](https://population.un.org/wpp/), medium projection for 2025, **CC BY 3.0 IGO**, attribution required. The values are in [populations.json](populations.json), and the app shows them rounded to up to 3 significant digits;
- map: [Natural Earth](https://www.naturalearthdata.com/) (public domain) via `world-atlas` (ISC);
- flags: `country-flag-icons` (MIT); map and interaction: d3 and topojson (ISC);
- fonts Barlow Condensed, Public Sans and JetBrains Mono: SIL OFL 1.1.

### Author

**Renato Teixeira**
