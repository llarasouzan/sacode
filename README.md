# Sacode!

Um globo de neve 3D para dar de presente no Natal. Você escreve o recado e manda o link; quem recebe desembrulha a caixa, sacode o globo e ouve a caixinha de música.

**[Abrir o Sacode](https://laraemi.github.io/sacode/)**

![O globo com uma vila nevada, um trenzinho e a plaquinha "Para Vó Ângela"](docs/sacode.jpg)

## O que dá para fazer

- Escolher o mundo dentro do vidro: uma vila com trenzinho, uma floresta com o trenó no céu ou uma praia com boneco de areia.
- Escrever um recado e gravar o nome da pessoa na plaquinha.
- Sacudir pelo botão, arrastando rápido ou balançando o celular.
- Dar corda na música. Ela perde velocidade quando a corda acaba, como numa caixinha de verdade.
- Tirar uma foto do globo em PNG.

O recado viaja dentro do próprio link, depois do `#`, parte que o navegador não envia ao servidor. Quem tiver o link consegue ler o recado.

## Como rodar

Você precisa do [Node.js](https://nodejs.org) 20 ou mais novo e de internet, porque Bootstrap, Three.js, ícones e fontes vêm de CDNs. Não há nada para instalar.

```sh
npm start
```

Abra <http://localhost:4174>. Para rodar os testes, use `npm test`.

## Tecnologias

- **Bootstrap 5.3**: painel, formulário, botões e avisos, com tema próprio.
- **Three.js**: globo, cenários, caixa de presente e neve.
- **Web Audio API**: caixinha de música sintetizada.
- **JavaScript puro** em módulos ES, sem etapa de build.

## Estrutura

```
index.html       página e componentes Bootstrap
css/sacode.css   tema e layout
js/app.js        formulário, presente e controles
js/globe.js      globo, física da neve e caixa
js/scenes.js     os três cenários
js/music.js      melodias e caixinha de música
js/card.js       formato do link
test/            testes automáticos
```

Veja os detalhes em [docs/ARQUITETURA.md](docs/ARQUITETURA.md).

## Músicas e licença

"Noite Feliz" (1818) e "Bate o Sino" (1857) são melodias em domínio público; os arranjos foram feitos para este projeto. O código usa a licença [MIT](LICENSE).
