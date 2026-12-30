# Arquitetura

## O link do presente

`card.js` transforma `[versão, para, de, recado, cenário, música]` em JSON e depois em base64 próprio para URL. Na leitura, textos quebrados são recusados, campos longos são cortados e valores desconhecidos voltam ao padrão. O recado entra na página como texto puro, nunca como HTML.

O rascunho de quem monta o presente fica no `localStorage`.

## A neve

São 1.500 flocos simulados em JavaScript. Cada um sofre gravidade, atrito com a água e uma turbulência proporcional à agitação do globo. Flocos batem no vidro e param no chão. Quando tudo se acalma, alguns voltam ao alto, para nunca parar de nevar.

## O globo

O céu é uma esfera desenhada só por dentro, então a metade da frente fica aberta. O vidro usa duas camadas: um brilho nas bordas (efeito Fresnel) e um reflexo do ambiente. A plaquinha é um canvas 2D aplicado como textura.

## A música

`timeline()` converte a melodia e os acordes em eventos medidos em tempos. A cada 25 ms, `MusicBox` agenda os próximos eventos no relógio de áudio. A corda dura 48 segundos e, no fim, a velocidade cai até parar.

## Acessibilidade

O globo recebe foco: setas giram, espaço sacode. Com movimento reduzido, o cenário para, o globo não treme e a caixa abre mais rápido. Sem WebGL, a página avisa, e o recado continua legível.

## Como estender

- **Novo cenário:** crie a função em `scenes.js`, registre em `SCENES`, acrescente o id em `SCENE_IDS` (`card.js`) e o nome em `NAMES` (`app.js`).
- **Nova música:** acrescente no fim de `SONGS`. Os links guardam a posição, então não mude a ordem.
