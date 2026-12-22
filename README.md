# Vendaval – A Festa dos Ventos

Party game original de movimento para navegador. A webcam lê o corpo inteiro e move uma criatura-pipa em um arquipélago de papel. Para 1 ou 2 pessoas.

## Rodar

    npm install
    npm run dev

Abra http://localhost:5317. A câmera só funciona em `localhost` ou HTTPS. O modelo de pose (alguns MB) é baixado do Google ao abrir a câmera; as imagens são processadas no próprio navegador.

## Provas

| Prova | Movimento | Sem câmera |
|---|---|---|
| Rota das Pipas | braços abertos: inclinar vira, erguer sobe, baixar desce | setas |
| Moinho Maluco | pular, agachar, dar passos para o lado | W, S, A, D |
| Batucada do Trovão | tocar os tambores no ritmo | mouse (clique = duas mãos) |
| Lanternas da Mata | juntar vaga-lumes e levar à lanterna da mesma cor | mouse, A e D |

Nos menus, pare a mão sobre um botão para escolher. `Esc` pausa, `M` silencia, `C` recalibra.

## Dicas de câmera

Câmera na altura do peito, cerca de 2 m de distância (3 m em dupla), luz de frente e chão livre.

## Código

- `src/body.js`: pontos do MediaPipe → pulo, agachamento, passo e mãos (testado em `npm test`)
- `src/input.js`: câmera e teclado com a mesma saída
- `src/games/`: uma classe por prova; para criar outra, estenda `Game` e registre em `GAMES` no `main.js`
- `src/audio.js`: trilha e efeitos sintetizados
- `test/bot.js`: robô que joga as provas em desenvolvimento
