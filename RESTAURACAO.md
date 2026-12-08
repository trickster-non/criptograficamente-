# CRIPTOGRAFICAMENTE!

## Estado do projeto

Os arquivos fornecidos foram reconstruídos em seus caminhos originais. O mapa
30 x 30, as posições dos dez baús, a ordem de abertura, os controles e os
efeitos sonoros usam os dados recebidos.

### O artigo nos baús

O texto "A TEORIA DA INTERNET MORTA" está integralmente em
`src/data/article.ts`, dividido em **10 partes, uma por baú** (33 blocos de
leitura no total). As partes seguem a ordem do texto, e os baús só abrem em
sequência, então a leitura continua de onde parou no baú anterior.

| Baú | Parte |
| --- | --- |
| 1 | A teoria da internet morta |
| 2 | Nascida na guerra |
| 3 | Da guerra ao scroll infinito |
| 4 | Algoritmos e fazenda digital |
| 5 | O fim dos fóruns |
| 6 | A culpa não é da IA |
| 7 | A única solução: Nostr |
| 8 | Sem algoritmos, com chaves |
| 9 | Clientes Nostr |
| 10 | A moral da história (inclui as referências e os dois comentários) |

Formato de cada seção: `paragraphs` guarda os blocos de leitura. Dentro de um
bloco, cada linha é um parágrafo do texto, e linhas iniciadas por `# ` são os
subtítulos do texto. O texto foi mantido como recebido, inclusive a grafia.

Os únicos acréscimos de interface são o título de cada parte e o rótulo
"Comentários" antes dos dois comentários finais.

As perguntas de "TENHO DÚVIDAS" e as palavras-chave do campo livre foram
escritas a partir do texto, reaproveitando as suas frases. Elas não existiam no
material recebido. Se houver um `article.ts` original com perguntas próprias,
substitua apenas os campos `questions` e `keywords`.

### Setas de continuação

- **Dentro do baú:** uma faixa fixa "Continua no Baú N · direção" com seta
  rotacionada para o próximo baú. No último baú, ela aponta para o
  "Portal de saída". O primeiro bloco de cada baú (do 2 em diante) começa com
  "Continuação do Baú N-1".
- **No mapa:** uma seta verde orbita o personagem e aponta para o próximo baú.
  O baú da vez também tem uma seta maior, que oscila acima dele.
- **No HUD:** "Continue a leitura no Baú N · direção". Depois do último baú,
  ela passa a apontar para o portal.

### Pendências

Dois arquivos originais não estavam no material recebido:

- `src/components/RPGCanvas.tsx`: o atual é um renderizador compatível. Ele não
  é uma cópia verificada do original. A posição do personagem é aplicada uma
  única vez, por `ctx.translate`.
- `public/background.png`: nenhuma imagem substituta foi gerada. Para
  restaurá-la, coloque o arquivo em `public/background.png` e altere
  `ORIGINAL_BACKGROUND_AVAILABLE` para `true` em `src/data/restoration.ts`.

## Execução

```sh
npm install
npm run dev
npm run build
```

Setas ou WASD movem o personagem. Espaço, Enter ou E interagem. Escape fecha
o diálogo. Os controles na tela também aceitam toque prolongado. Os dez baús
devem ser abertos em ordem. Depois, é preciso chegar ao portal no topo central
do mapa e pressionar a ação para concluir.

## Verificação no navegador

Mantenha `npm run dev` em execução e rode:

```sh
npm install --no-save --package-lock=false playwright
npx playwright install --with-deps chromium
node scripts/verify-game.mjs                    # 1440x900
VIEWPORT=390x844 node scripts/verify-game.mjs   # celular em pé
VIEWPORT=844x390 node scripts/verify-game.mjs   # celular deitado
```

O script executa 19 verificações reais no Chromium:

- O artigo tem 10 partes e 27 trechos-chave, todos presentes e em ordem.
- Cada baú é lido bloco a bloco, conferindo cada linha do texto, o aviso de
  continuação, a seta para o próximo baú e se o diálogo cabe na tela.
- Seta guia: o HUD e a cor do pixel no canvas.
- Pixels do personagem, colisões com cada tipo de obstáculo, ordem dos baús,
  portal bloqueado e desbloqueado, reinício, teclado, toque prolongado e dúvidas.
- O grafo Web Audio é inspecionado para passos, efeitos, volume zero e mudo.

`scripts/verify-production.mjs` verifica a versão compilada em seis tamanhos de
tela, de 320 x 568 a 1440 x 900, com `npm run preview -- --port 4173` em execução.

O relatório e as capturas ficam em `.artifacts/`.
