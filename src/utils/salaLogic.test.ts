import { describe, expect, it } from 'vitest';
import type { Jogo, Pessoa } from '../types/game';
import {
  avancarSala,
  criarSalaHost,
  iniciarRodadaSala,
  marcarParticipanteDesconectado,
  montarEstadoPublico,
  registrarEntradaParticipante,
  registrarVotoParticipante,
  reiniciarSalaMesmoConjunto,
  resolverDesempateSala,
  revelarPerguntaSala,
} from './salaLogic';

const PESSOAS: Pessoa[] = [
  { id: 'p1', nome: 'Tio Beto', avatarId: 'tio-do-bigode', fotoId: 'foto-beto' },
  { id: 'p2', nome: 'Tia Márcia', avatarId: 'tia-dos-bobes' },
  { id: 'p3', nome: 'Vó Nena', avatarId: 'vo-estrela' },
];

const JOGO_TESTE: Jogo = {
  id: 'j-sala',
  titulo: 'Natal na Casa da Vó',
  pessoas: PESSOAS,
  perguntas: [
    {
      id: 'q1',
      texto: 'Quem dormiu na sala?',
      categoria: 'Natal',
      alternativas: [
        { id: 'a1', pessoaId: 'p1' },
        { id: 'a2', pessoaId: 'p2' },
      ],
      alternativaCorretaId: 'a1',
    },
    {
      id: 'q2',
      texto: 'Quem fez o pavê?',
      categoria: 'Natal',
      alternativas: [
        { id: 'b1', pessoaId: 'p1' },
        { id: 'b2', pessoaId: 'p2' },
      ],
      alternativaCorretaId: 'b2',
    },
  ],
  atualizadoEm: Date.now(),
};

describe('Sala ao vivo (Quiz simultâneo via QR Code)', () => {
  it('permite entrada, oculta gabarito antes da revelação, impede voto duplo e atualiza placar', () => {
    let sala = criarSalaHost(JOGO_TESTE, { 'foto-beto': 'data:image/webp;base64,AAA' }, 'NATAL');

    sala = registrarEntradaParticipante(sala, {
      participanteId: 'u1',
      nome: 'Ana',
      avatarId: 'prima-do-som',
    });
    sala = registrarEntradaParticipante(sala, {
      participanteId: 'u2',
      nome: 'Carlos',
      avatarId: 'primo-do-bone',
    });

    sala = iniciarRodadaSala(sala);

    // Durante a pergunta, estado público não expõe revelação/gabarito
    const estadoPergunta = montarEstadoPublico(sala);
    expect(estadoPergunta.fase).toBe('pergunta');
    expect(estadoPergunta.revelacao).toBeUndefined();

    // Ana vota certo (a1) e tenta votar errado depois (a2) -> idempotente
    sala = registrarVotoParticipante(sala, 'u1', 0, 'a1');
    sala = registrarVotoParticipante(sala, 'u1', 0, 'a2');
    // Carlos vota errado (a2)
    sala = registrarVotoParticipante(sala, 'u2', 0, 'a2');

    // Revela pergunta 1
    sala = revelarPerguntaSala(sala);
    const estadoRev = montarEstadoPublico(sala);
    expect(estadoRev.fase).toBe('revelacao');
    expect(estadoRev.revelacao?.alternativaCorretaId).toBe('a1');
    expect(estadoRev.revelacao?.fotosPorPessoaId['p1']).toBe('data:image/webp;base64,AAA');
    expect(estadoRev.participantes.find((p) => p.id === 'u1')?.pontos).toBe(1);
    expect(estadoRev.participantes.find((p) => p.id === 'u2')?.pontos).toBe(0);

    // Reconexão preserva pontos
    sala = marcarParticipanteDesconectado(sala, 'u1');
    sala = registrarEntradaParticipante(sala, {
      participanteId: 'u1',
      nome: 'Ana',
      avatarId: 'prima-do-som',
    });
    expect(sala.participantes.find((p) => p.id === 'u1')?.pontos).toBe(1);
    expect(sala.participantes.find((p) => p.id === 'u1')?.conectado).toBe(true);
  });

  it('entra em desempate se houver empate no placar final e zera placar ao jogar de novo', () => {
    let sala = criarSalaHost(JOGO_TESTE, {}, 'VIRADA');
    sala = registrarEntradaParticipante(sala, {
      participanteId: 'u1',
      nome: 'Ana',
      avatarId: 'prima-do-som',
    });
    sala = registrarEntradaParticipante(sala, {
      participanteId: 'u2',
      nome: 'Carlos',
      avatarId: 'primo-do-bone',
    });

    sala = iniciarRodadaSala(sala);
    // Pergunta 1: Ana acerta, Carlos erra
    sala = registrarVotoParticipante(sala, 'u1', 0, 'a1');
    sala = registrarVotoParticipante(sala, 'u2', 0, 'a2');
    sala = revelarPerguntaSala(sala);
    sala = avancarSala(sala);

    // Pergunta 2: Ana erra, Carlos acerta -> empate 1 x 1
    sala = registrarVotoParticipante(sala, 'u1', 1, 'b1');
    sala = registrarVotoParticipante(sala, 'u2', 1, 'b2');
    sala = revelarPerguntaSala(sala);
    sala = avancarSala(sala);

    expect(sala.fase).toBe('desempate');
    expect(sala.desempate?.finalistasIds).toEqual(['u1', 'u2']);

    sala = resolverDesempateSala(sala, 'Pergunta extra', ['u2']);
    expect(sala.fase).toBe('resultado');
    expect(sala.vencedorId).toBe('u2');

    // Jogar de novo na mesma sala zera o placar mantendo os participantes
    sala = reiniciarSalaMesmoConjunto(sala);
    expect(sala.fase).toBe('pergunta');
    expect(sala.participantes).toHaveLength(2);
    expect(sala.participantes.every((p) => p.pontos === 0)).toBe(true);
  });
});
