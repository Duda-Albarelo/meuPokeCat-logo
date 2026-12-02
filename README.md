# Meu PokéCatálogo

Aplicação web para pesquisar Pokémon, explorar a Pokédex e salvar favoritos no navegador.
Feita com TypeScript, HTML, CSS e Vite, consumindo a PokéAPI.

## Funcionalidades

- Pesquisa por nome ou número, com "Você quis dizer…?" para nomes parecidos.
- Seção Explorar: lista de Pokémon sem precisar pesquisar, com "Carregar mais".
- Favoritos: estrela em cada Pokémon; ficam salvos no localStorage deste navegador.

## Rodar no computador

```sh
npm install
npm run dev
```

Abra o endereço Local mostrado no terminal (ex.: http://localhost:5173).
Não abra o index.html com duplo clique: a página fica em branco.
No Windows, se o PowerShell bloquear o npm, use o terminal Command Prompt.

## Publicar no GitHub Pages

A versão pronta para publicar fica na pasta `docs`.

1. Envie todos os arquivos do projeto para o repositório (menos `node_modules`).
2. No repositório: Settings > Pages > Build and deployment.
3. Source: **Deploy from a branch**. Branch: **main**, pasta **/docs**. Salve.
4. Em 1 ou 2 minutos o site abre no endereço mostrado nessa página.

Depois de alterar o código, rode `npm run build` para atualizar a pasta `docs`
e envie a pasta de novo para o GitHub.

## Arquivos

| Arquivo | Responsabilidade |
| --- | --- |
| index.html | Documento principal e entrada do módulo. |
| src/main.ts | Interface, eventos e coordenação das ações. |
| src/types.ts | Modelos de dados (Pokemon, PaginaPokemons). |
| src/api.ts | Consulta e conversão dos dados da PokéAPI. |
| src/storage.ts | Leitura e gravação dos favoritos no localStorage. |
| src/style.css | Apresentação visual. |
| vite.config.ts | Caminho relativo e saída da build na pasta docs. |
| docs/ | Site compilado publicado pelo GitHub Pages. |
