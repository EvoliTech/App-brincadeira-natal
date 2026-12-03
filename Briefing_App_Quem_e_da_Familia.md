# Quem é da Família? — Briefing para o Antigravity

## Produto

Jogo de perguntas sobre episódios reais da família para jogar no Natal, no Réveillon ou em outros encontros. O anfitrião prepara o jogo no celular. Na festa, os participantes escolhem um nome entre as alternativas, veem uma revelação engraçada e disputam o título de **Detetive da Família**.

**Escopo da primeira versão:** app web responsivo, em português brasileiro, com configuração e partida no mesmo aparelho. Pode ser aberto por link no navegador. A instalação na tela inicial pode ser oferecida como melhoria, sem impedir o uso pelo navegador. Nesta versão, a família passa o celular de mão em mão ou usa uma tela compartilhada. Cada pessoa joga na sua vez. Fotos e configurações ficam armazenadas no dispositivo.

## 1. Configuração pelo anfitrião

1. Na tela inicial, toque em **Montar meu jogo**. Escolha um nome para a sessão, como “Ceia da família Moreno”.
2. Em **Pessoas da família**, cadastre o nome ou apelido de cada pessoa que pode aparecer como resposta. Escolha um avatar na galeria para cada cadastro. A mesma pessoa pode aparecer em várias perguntas.
3. Opcionalmente, envie uma foto engraçada autorizada para usar na revelação. Mostre uma prévia com opção de recortar, trocar ou remover. Se não houver foto, use a figurinha escolhida em tamanho grande.
4. Em **Perguntas**, escolha do banco de 28 perguntas do PDF ou escreva uma nova. Permita editar o texto e reordenar ou remover perguntas antes da partida. Sugira 8 a 12 para uma rodada em família.
5. Para cada pergunta, escolha **2 a 4 pessoas diferentes** da lista. Cada alternativa mostra o avatar e o nome. O anfitrião pode trocar o avatar de uma alternativa naquela pergunta, mantendo o cadastro original. Marque **uma** alternativa como correta.
6. Veja uma prévia e salve o rascunho. Destaque perguntas incompletas. Se um nome correto for removido da lista de opções, limpe o gabarito daquela pergunta e solicite uma nova seleção.
7. Ao tocar em **Começar partida**, cadastre os jogadores ou equipes. A lista de jogadores é independente da lista de pessoas que aparecem nas respostas.

### Exemplo de configuração

**Pergunta:** Quem já soltou “é pavê ou pacumê?” antes mesmo de a sobremesa chegar à mesa?

| Nome | Avatar escolhido | Gabarito |
|---|---|---|
| Tio Beto | Tio do Bigode | Correta |
| Tia Márcia | Tia dos Bobes | |
| Vó Nena | Vó Estrela | |
| Primo Léo | Primo do Boné | |

O gabarito é definido pelo anfitrião com base na história real. As 28 perguntas prontas são modelos e começam sem respostas predefinidas.

## 2. Como jogar

- Indique no topo a vez do jogador, o número da pergunta e seu placar. Exiba de duas a quatro alternativas, todas com nome e avatar. Duas colunas em telas estreitas quando os nomes couberem sem corte.
- Ao **tocar em uma alternativa**, destaque o avatar e o nome selecionados. O jogador pode mudar o palpite antes de tocar em **Confirmar palpite**.
- Ao **confirmar**, bloqueie novos toques e mostre, em destaque, a foto engraçada da **pessoa que ele escolheu**, acertando ou errando. Ao lado da foto, mostre o nome. Na ausência de foto, amplie a figurinha da alternativa. Esse é o momento de surpresa.
- Se acertou, mostre **Acertou! +1 ponto**. Se errou, mostre **Quem foi de verdade:** com o nome correto e sua figurinha. A foto selecionada continua visível na revelação.
- **Próxima vez** só fica disponível depois da revelação. Não mostre foto, acerto ou gabarito antes da confirmação.
- Distribua as perguntas sem repetição durante a partida. Mostre o mesmo número de perguntas para cada jogador ou time. Se a quantidade selecionada não for divisível pelo número de jogadores, informe quantas entram no jogo e reserve o restante para desempate. Exija pelo menos uma pergunta válida por jogador.
- Cada acerto vale 1, cada erro vale 0. No fim, mostre o ranking e a carta digital **Detetive da Família**. Após **Jogar de novo**, crie uma nova partida com o mesmo conjunto e placar zerado.
- Em caso de empate no primeiro lugar, abra uma tela de desempate. O anfitrião escolhe uma pergunta de reserva ou dita uma pergunta nova. Os empatados dão seus palpites simultaneamente em voz alta ou por escrito. O anfitrião seleciona quem acertou. Se houver mais de um acerto, dispute outra rodada entre os acertadores. Se ninguém acertar, mantenha os mesmos finalistas. Quando sobrar um, exiba a carta de vencedor.

## 3. Telas e ações

| Tela | Funções |
|---|---|
| Início | Montar meu jogo, continuar rascunho, retomar partida em andamento |
| Pessoas da família | Adicionar e editar nome, escolher figurinha, adicionar ou remover foto |
| Banco de perguntas | Filtrar Natal, Réveillon ou Histórias da família, adicionar e editar perguntas |
| Editor da pergunta | Adicionar de 2 a 4 pessoas, trocar avatar por alternativa, marcar exatamente uma correta, ver prévia |
| Preparar partida | Adicionar jogadores ou equipes, mostrar número de perguntas por jogador, iniciar |
| Jogar | Mostrar pergunta, selecionar alternativa, confirmar |
| Revelação | Mostrar foto do escolhido, resultado, resposta correta quando houver erro e próximo turno |
| Resultado | Ranking, desempate quando necessário, vencedor e jogar de novo |

## 4. Dados e comportamento

- **Pessoa**: id, nome, avatarId, fotoId opcional.
- **Pergunta**: id, origem opcional no banco, texto, categoria, alternativas [{id, pessoaId, avatarIdOpcional}], alternativaCorretaId.
- **Jogo**: id, título, pessoas, perguntas ordenadas.
- **Partida**: id, jogoId, cópia das perguntas e pessoas usadas, jogadores [{id, nome}], ordem dos turnos, palpites por turno, situação do desempate. Calcule o placar a partir dos palpites confirmados. Impedir mais de um palpite confirmado por turno, inclusive após atualizar a página.
- **Persistência**: use IndexedDB para rascunho, partidas e imagens. Comprima fotos no aparelho, corrigindo a orientação. Não solicite cadastro, câmera ou envio a servidor para montar o jogo. Avise que apagar os dados do navegador remove as fotos e configurações locais.
- **Entrada de fotos**: JPEG, PNG ou WebP; mostre mensagem clara para arquivo inválido; permita seguir com o avatar se a foto não abrir. Exponha **Remover foto** junto à prévia. Use nomes e fotos com autorização de quem aparece.
- **Gabarito**: visível no editor e na revelação. Na partida, não ofereça navegação direta ao editor sem sair da rodada. O protótipo funciona por confiança entre quem compartilha o aparelho.
- **Acessibilidade**: ações com texto, nome legível em cada opção, seleção indicada por contorno e texto além da cor, botões grandes e suporte à preferência de movimento reduzido. A animação da revelação deve ser curta e dispensável.

## 5. Direção visual

Use a capa do PDF como referência: jogo de festa brasileiro, tipografia grande, contornos roxos, cartões em amarelo, magenta, turquesa e lilás. Reserve as explosões gráficas e os confetes para a revelação e o resultado. Preserve o contraste em telas pequenas. A galeria oferece 16 figurinhas PNG transparentes, acompanhadas de IDs e nomes no arquivo `avatares.json`.

## 6. Critérios de aceite

1. Criar uma pergunta com duas, três ou quatro alternativas e rejeitar pergunta com uma, cinco, opções duplicadas ou gabarito vazio.
2. Salvar uma pergunta com gabarito e reabrir o app mantendo respostas, avatares e foto.
3. Confirmar uma resposta errada que tenha foto e verificar se a foto exibida é da pessoa escolhida, seguida da identificação correta.
4. Confirmar uma opção sem foto e verificar a aparição da sua figurinha. Acertar soma 1 ponto. Errar soma 0. Toques repetidos e recarregamentos não pontuam de novo.
5. Repartir sete perguntas entre três jogadores: cada um recebe duas, e uma fica de reserva.
6. Encerrar, desempatar e mostrar um único vencedor. Jogar de novo inicia placar zerado.
7. Testar edição e sessão num celular em retrato e navegação por teclado no computador.

## Arquivos entregues ao Antigravity

- `Briefing_App_Quem_e_da_Familia.md` — especificação.
- `perguntas.json` — banco com 28 perguntas do jogo impresso, sem gabarito.
- `avatares.json` — catálogo das figurinhas e caminhos relativos.
- `avatares/` — 16 figurinhas individuais.

**Instrução para implementação:** use este briefing como especificação, carregue os dois JSON e trate os PNG como recursos locais. Comece pela configuração do anfitrião, jogue um ciclo completo com a revelação e valide os critérios de aceite antes de acrescentar recursos de compartilhamento.
