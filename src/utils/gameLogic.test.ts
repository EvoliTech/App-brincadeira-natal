import { describe, expect, it } from 'vitest';
import type { Jogador, Jogo, Pergunta, Pessoa } from '../types/game';
import {
  avancarTurnoOuFinalizar,
  calcularDistribuicaoPartida,
  calcularPlacar,
  criarPartida,
  registrarPalpiteConfirmado,
  registrarRodadaDesempate,
  reiniciarPartidaMesmoConjunto,
  removerPessoaDePerguntas,
  validarPergunta,
} from './gameLogic';

const PESSOAS: Pessoa[] = [
  { id: 'p1', nome: 'Tio Beto', avatarId: 'tio-do-bigode' },
  { id: 'p2', nome: 'Tia Márcia', avatarId: 'tia-dos-bobes' },
  { id: 'p3', nome: 'Vó Nena', avatarId: 'vo-estrela' },
  { id: 'p4', nome: 'Primo Léo', avatarId: 'primo-do-bone' },
  { id: 'p5', nome: 'Prima Ana', avatarId: 'prima-do-som' },
];

function criarPerguntaBase(id: string, totalAlts = 4): Pergunta {
  const alts = PESSOAS.slice(0, totalAlts).map((p, idx) => ({
    id: `${id}-a${idx + 1}`,
    pessoaId: p.id,
  }));
  return {
    id,
    texto: `Pergunta ${id}`,
    categoria: 'Natal',
    alternativas: alts,
    alternativaCorretaId: alts[0]?.id ?? '',
  };
}

describe('Critérios de aceite - Quem é da Família?', () => {
  it('1. Aceita 2, 3 ou 4 alternativas e rejeita 1, 5, duplicadas ou gabarito vazio', () => {
    expect(validarPergunta(criarPerguntaBase('q2', 2), PESSOAS).valida).toBe(true);
    expect(validarPergunta(criarPerguntaBase('q3', 3), PESSOAS).valida).toBe(true);
    expect(validarPergunta(criarPerguntaBase('q4', 4), PESSOAS).valida).toBe(true);

    const umaAlt = validarPergunta(criarPerguntaBase('q1', 1), PESSOAS);
    expect(umaAlt.valida).toBe(false);

    const cincoAlt = validarPergunta(criarPerguntaBase('q5', 5), PESSOAS);
    expect(cincoAlt.valida).toBe(false);

    const duplicada: Pergunta = {
      id: 'qd',
      texto: 'Duplicada',
      categoria: 'Natal',
      alternativas: [
        { id: 'a1', pessoaId: 'p1' },
        { id: 'a2', pessoaId: 'p1' },
      ],
      alternativaCorretaId: 'a1',
    };
    expect(validarPergunta(duplicada, PESSOAS).valida).toBe(false);

    const semGabarito = { ...criarPerguntaBase('qsg', 3), alternativaCorretaId: '' };
    expect(validarPergunta(semGabarito, PESSOAS).valida).toBe(false);
  });

  it('Limpa o gabarito se a pessoa correta for removida da família', () => {
    const perg = criarPerguntaBase('q1', 3); // alternativaCorretaId -> p1
    const atualizadas = removerPessoaDePerguntas([perg], 'p1');
    expect(atualizadas[0].alternativas).toHaveLength(2);
    expect(atualizadas[0].alternativaCorretaId).toBe('');
  });

  it('4. Impede pontuação dupla no mesmo turno (idempotência contra toques repetidos e recarregamentos)', () => {
    const jogadores: Jogador[] = [
      { id: 'j1', nome: 'Ana' },
      { id: 'j2', nome: 'Carlos' },
    ];
    const jogo: Jogo = {
      id: 'jogo-1',
      titulo: 'Ceia',
      pessoas: PESSOAS.slice(0, 4),
      perguntas: [criarPerguntaBase('q1', 4), criarPerguntaBase('q2', 4)],
      atualizadoEm: Date.now(),
    };

    let partida = criarPartida(jogo, jogadores);
    const corretaId = partida.perguntas[0].alternativaCorretaId;
    const erradaId = partida.perguntas[0].alternativas[1].id;

    // Primeiro palpite confirmado (certo): soma 1 ponto
    partida = registrarPalpiteConfirmado(partida, 0, corretaId);
    // Segundo toque no mesmo turno (ou tentativa de mudar após confirmar): ignorado
    partida = registrarPalpiteConfirmado(partida, 0, erradaId);
    partida = registrarPalpiteConfirmado(partida, 0, corretaId);

    const placar = calcularPlacar(partida);
    expect(placar.find((p) => p.jogador.id === 'j1')?.pontos).toBe(1);
    expect(placar.find((p) => p.jogador.id === 'j1')?.totalRespondidas).toBe(1);
  });

  it('5. Reparte 7 perguntas entre 3 jogadores: 2 por jogador e 1 de reserva', () => {
    const jogadores: Jogador[] = [
      { id: 'j1', nome: 'Ana' },
      { id: 'j2', nome: 'Carlos' },
      { id: 'j3', nome: 'Júlia' },
    ];
    const perguntas = Array.from({ length: 7 }, (_, i) => criarPerguntaBase(`q${i + 1}`, 4));
    const dist = calcularDistribuicaoPartida(perguntas, PESSOAS, jogadores);

    expect(dist.podeIniciar).toBe(true);
    expect(dist.perguntasPorJogador).toBe(2);
    expect(dist.perguntasEmJogo).toBe(6);
    expect(dist.perguntasReserva).toBe(1);

    const partida = criarPartida(
      {
        id: 'jogo-7',
        titulo: 'Natal',
        pessoas: PESSOAS.slice(0, 4),
        perguntas,
        atualizadoEm: Date.now(),
      },
      jogadores
    );
    expect(partida.turnos).toHaveLength(6);
    expect(partida.perguntasReserva).toHaveLength(1);
  });

  it('6. Desempata múltiplos empatados e reinicia com placar zerado no mesmo conjunto', () => {
    const jogadores: Jogador[] = [
      { id: 'j1', nome: 'Ana' },
      { id: 'j2', nome: 'Carlos' },
      { id: 'j3', nome: 'Júlia' },
    ];
    const perguntas = Array.from({ length: 4 }, (_, i) => criarPerguntaBase(`q${i + 1}`, 4));
    let partida = criarPartida(
      {
        id: 'jogo-empate',
        titulo: 'Ano Novo',
        pessoas: PESSOAS.slice(0, 4),
        perguntas,
        atualizadoEm: Date.now(),
      },
      jogadores
    );

    // 4 perguntas entre 3 jogadores -> 1 cada (3 no jogo) e 1 de reserva
    expect(partida.turnos).toHaveLength(3);
    expect(partida.perguntasReserva).toHaveLength(1);

    // Ana acerta, Carlos acerta, Júlia erra -> empate em 1º lugar (Ana e Carlos)
    partida = registrarPalpiteConfirmado(
      partida,
      0,
      partida.perguntas[0].alternativaCorretaId
    );
    partida = avancarTurnoOuFinalizar(partida);

    partida = registrarPalpiteConfirmado(
      partida,
      1,
      partida.perguntas[1].alternativaCorretaId
    );
    partida = avancarTurnoOuFinalizar(partida);

    partida = registrarPalpiteConfirmado(
      partida,
      2,
      partida.perguntas[2].alternativas[1].id
    );
    partida = avancarTurnoOuFinalizar(partida);

    expect(partida.desempate?.ativo).toBe(true);
    expect(partida.desempate?.finalistasIds).toEqual(['j1', 'j2']);

    // Rodada 1 de desempate: ninguém acerta -> mantém mesmos finalistas
    partida = registrarRodadaDesempate(partida, 'Pergunta extra 1', []);
    expect(partida.desempate?.ativo).toBe(true);
    expect(partida.desempate?.finalistasIds).toEqual(['j1', 'j2']);

    // Rodada 2 de desempate usando a reserva: Carlos acerta sozinho -> vence
    const reservaId = partida.perguntasReserva[0].id;
    partida = registrarRodadaDesempate(
      partida,
      partida.perguntasReserva[0].texto,
      ['j2'],
      reservaId
    );
    expect(partida.encerrada).toBe(true);
    expect(partida.vencedorId).toBe('j2');
    expect(partida.perguntasReserva).toHaveLength(0);

    // Jogar de novo -> mesmo conjunto, placar zerado
    const nova = reiniciarPartidaMesmoConjunto(partida);
    expect(nova.id).not.toBe(partida.id);
    expect(nova.encerrada).toBe(false);
    expect(nova.palpites).toEqual({});
    const placarZerado = calcularPlacar(nova);
    expect(placarZerado.every((p) => p.pontos === 0)).toBe(true);
    expect(nova.jogadores).toHaveLength(3);
  });
});
