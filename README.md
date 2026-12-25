# Dimensional Flux - Showcase

Em [showcase.dlabs.vip](https://showcase.dlabs.vip/), a vitrine abre na página do **Dimensional Flux**. Os menus **Explore the mods** e **Complete guide** exibem o Dimensional Flux antes do Dimensional Flux Miner. Os menus funcionam com o cursor, toque e teclado, preservando o idioma escolhido.

| Mod | Página | Guia | CurseForge | Modrinth |
| --- | --- | --- | --- | --- |
| Dimensional Flux | `index.html` | `df-guia.html` | `1785520` | `ufMZiRnE` |
| Dimensional Flux Miner | `dfm.html` | `dfm-guia.html` | `1733017` | `vTLvFHBt` |

O Dimensional Flux tem um catálogo independente com os modelos, texturas e animações dos seus blocos, minérios e o configurador 3D, e um guia próprio com os 12 capítulos do livro do jogo. Os dois guias seguem a ordem, os títulos e os textos dos livros in-game de cada mod, em versão simplificada para a web. Cada mod consulta apenas seus próprios identificadores e mantém caches independentes. Uma plataforma ainda não pública não impede a navegação; downloads desconhecidos aparecem como `—`, sem usar a contagem do outro mod.

Para testar localmente, abra `index.html` ou execute `python -m http.server 8765 --bind 127.0.0.1` nesta pasta e acesse `http://127.0.0.1:8765/`. Execute `node --test tests/*.test.*` para os testes e `node scripts/build-i18n.mjs --site` para validar o site estático. Esses comandos não criam commits nem publicam o site.

Uma vitrine interativa para conhecer o **Dimensional Flux Miner** antes de entrar no Minecraft. O projeto apresenta as máquinas, os blocos e a progressão do mod em um catálogo visual, acompanhado do guia completo do jogo.

[CurseForge](https://www.curseforge.com/minecraft/mc-mods/dimensional-flux-miner) · [Modrinth](https://modrinth.com/mod/dimensional-flux-miner)

## A experiência

- **Catálogo 3D:** explore os blocos, gire os modelos e alterne os estados das máquinas para observar seu funcionamento.
- **Cor do terminal:** experimente cores predefinidas ou personalizadas no terminal frontal da Mineradora, do Triturador e da Fornalha Elétrica. A escolha acompanha a troca de máquina e de estado; sem energia o terminal fica cinza, e sem núcleo a Mineradora mantém o aviso amarelo.
- **Tanques dimensionais:** conheça o tanque simples e o duplo, seus canais entre dimensões e a automação de líquidos.
- **Tanques bloqueados:** alterne entre desbloqueado e bloqueado para ver o cadeado na frente e na tampa, mantendo os líquidos selecionados.
- **Guia completo:** consulte materiais, receitas, progressão, dimensões e configurações em uma página dedicada.
- **Montagem visual:** veja a posição de cada bloco nas estruturas das máquinas em 3D.
- **Detalhes dos itens:** ícones, texturas animadas e dicas ajudam a reconhecer os materiais durante a leitura.
- **Idiomas da comunidade:** inglês como padrão, português disponível e suporte a novas traduções por arquivos JSON.
- **Dados atualizados:** a versão do Minecraft e o total de downloads acompanham os dados públicos das plataformas.

## Traduções

Os textos da interface, do catálogo e do guia ficam concentrados em [`i18n/`](i18n/). Cada idioma possui seu próprio arquivo; [`en.json`](i18n/en.json) é a base das traduções e [`pt.json`](i18n/pt.json) contém o português.

Para contribuir com outro idioma:

1. Copie `i18n/en.json` para um arquivo com o código do idioma, como `i18n/es.json`.
2. Ajuste os metadados `code`, `name`, `locale` e `direction`.
3. Traduza os valores, preservando as chaves, os marcadores como `{count}` e os códigos de formatação do Minecraft.
4. Envie o arquivo em um pull request.

Após o merge, o idioma é reconhecido automaticamente e aparece no seletor com seu nome nativo. Não é necessário alterar o menu ou adicionar o idioma ao JavaScript. Textos ainda não traduzidos usam o inglês como alternativa.

As orientações sobre plurais, nomes dos itens e validação estão no [guia de tradução](i18n/README.md).

## Integrações com as plataformas

As consultas usam informações públicas, sem solicitar credenciais ao visitante.

| Origem | Informações utilizadas | Projeto |
| --- | --- | --- |
| CurseForge, via Curse Tools com CFWidget como alternativa | Versão do Minecraft e total de downloads | `1785520` (DF) e `1733017` (DFM) |
| Modrinth | Total de downloads | `ufMZiRnE` (DF) e `vTLvFHBt` (DFM) |

A versão exibida usa o arquivo principal informado pelo CurseForge. Quando ele não está disponível, a vitrine procura uma release, beta ou alpha, nessa ordem. Quando o arquivo suporta várias versões do Minecraft, a maior aparece em destaque. Essa integração atualiza a versão do Minecraft; os requisitos NeoForge e Java continuam definidos pelo projeto.

O contador reúne os downloads disponíveis nas duas plataformas. Se uma delas estiver indisponível, retornar dados inválidos ou ainda não tiver um projeto público, a outra continua funcionando. Uma contagem igual a zero é válida.

Cada plataforma mantém um cache independente de 15 minutos no navegador. Durante uma falha, o último dado válido é preservado; sem cache, a vitrine usa o último retrato do CurseForge incluído nos arquivos `project-info.js` e `dimensional-flux-info.js`. Os serviços comunitários podem ter seu próprio atraso de atualização.

## Estrutura e reutilização

A vitrine usa HTML, CSS e JavaScript, com renderização 3D baseada em Three.js. Os modelos e suas texturas estão incorporados em `assets.js`: a apresentação não depende dos arquivos editáveis ou das pastas de backup do mod.

| Área | Arquivos principais |
| --- | --- |
| Apresentação e catálogo | `index.html`, `dfm.html`, `app.js`, `styles.css` |
| Guia e montagem das máquinas | `dfm-guia.html`, `df-guia.html`, `guide.js`, `guide-data.js`, `dimensional-flux-guide-data.js`, `assembly-guide.js` |
| Modelos, texturas e visualizador | `assets.js`, `viewer.js` |
| Traduções | `i18n/`, `language.js`, `localize-data.js` |
| Integrações e dados locais | `cfwidget.js`, `project-info-ui.js`, `project-config.js`, `project-info.js` |
| Guia do Bigger Reactors Rework | `brr-guia.html`, `bigger-reactors-guide-data.js`, `brr-structures.js`, `brr-battery-models.js` |
| Bigger Reactors Rework (página em construção) | `brr.html`, `brr-home.js`, `brr-home.css`, `images/brr-home/` |
| Montagem 3D do Bigger Reactors Rework | `montagem-bigger-reactors.html`, `brr-plant.js`, `brr-models.js`, `brr-plant.css` |
| Identidade visual e imagens | `branding/`, `icons/`, `images/` |

Os identificadores das duas plataformas, os caminhos das páginas e os diretórios de imagens de cada mod são configurados em `project-config.js`. O atributo `data-mod="flux"` seleciona o Dimensional Flux; as páginas do Miner usam a configuração própria do mod. `mod-navigation.js` e `mod-navigation.css` definem os menus compartilhados. Os dados locais e os testes devem acompanhar alterações de projeto.

Os assets do Dimensional Flux ficam em `dimensional-flux-assets.js`, com texturas PNG incorporadas e geometria derivada dos modelos JSON do mod. Para regenerar esses dados sem alterar o mod de origem, execute `python scripts/import-dimensional-flux.py <diretório-do-mod> --minecraft-jar <client.jar>`. O importador usa Pillow e lê o JAR do Minecraft apenas para as texturas de pedra e ardósia. As miniaturas em `images/dimensional-flux/` acompanham o site.

Contribuições com traduções, melhorias de acessibilidade, correções no guia e ajustes na experiência 3D são bem-vindas por issues e pull requests.

## Licença

O código do projeto está disponível sob a [licença MIT](LICENSE). A licença do Three.js está incluída em [`vendor/THREE-LICENSE.txt`](vendor/THREE-LICENSE.txt).
