import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import avataresData from '../public/avatares.json';
import perguntasData from '../public/perguntas.json';
import App from './App';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function encontrarBotaoPorTexto(container: HTMLElement, texto: string): HTMLButtonElement {
  const botoes = Array.from(container.querySelectorAll('button'));
  const achado = botoes.find((btn) => btn.textContent?.includes(texto));
  if (!achado) {
    throw new Error(`Botão com texto "${texto}" não encontrado.`);
  }
  return achado;
}

describe('Fluxo completo da UI - Quem é da Família?', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    sessionStorage.clear();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('avatares.json')) {
        return new Response(JSON.stringify(avataresData), { status: 200 });
      }
      if (url.includes('perguntas.json')) {
        return new Response(JSON.stringify(perguntasData), { status: 200 });
      }
      return new Response('Not Found', { status: 404 });
    }) as typeof fetch;
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    vi.restoreAllMocks();
  });

  it('executa configuração de exemplo, partida completa (acerto, erro e revelação), desempate e jogar de novo', async () => {
    await act(async () => {
      root.render(<App />);
    });

    // Aguarda carga assíncrona inicial
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    expect(container.textContent).toContain('Quem é da Família?');

    // Carrega o exemplo de 4 pessoas, 7 perguntas e 3 jogadores
    await act(async () => {
      encontrarBotaoPorTexto(container, 'Carregar exemplo pronto para testar').click();
    });

    expect(container.textContent).toContain('Tio Beto');
    expect(container.textContent).toContain('Tia Márcia');

    // Vai para a aba 2. Perguntas e abre o banco de 28 perguntas
    await act(async () => {
      encontrarBotaoPorTexto(container, '2. Perguntas').click();
    });
    expect(container.textContent).toContain('Sugerimos 8 a 12 perguntas');

    await act(async () => {
      encontrarBotaoPorTexto(container, 'Banco de 28 perguntas').click();
    });
    expect(container.textContent).toContain('Banco de 28 perguntas (sem gabarito pronto)');

    // Vai para a aba 3. Jogar e verifica distribuição 7 perguntas / 3 jogadores = 2 cada + 1 reserva
    await act(async () => {
      encontrarBotaoPorTexto(container, '3. Jogar').click();
    });
    expect(container.textContent).toContain('Entram 6 perguntas no jogo (2 para cada jogador');
    expect(container.textContent).toContain('1 fica(m) de reserva para desempate');

    // Inicia partida
    await act(async () => {
      encontrarBotaoPorTexto(container, 'Começar partida').click();
    });

    expect(container.textContent).toContain('Vez de');
    expect(container.textContent).toContain('Ana');
    expect(container.textContent).toContain('1 de 6');

    // Turno 1 (Ana, q1 -> correta é Tio Beto): escolhe Tio Beto (acerta)
    await act(async () => {
      const opcoes = Array.from(container.querySelectorAll('[role="radio"]')) as HTMLButtonElement[];
      expect(opcoes).toHaveLength(4);
      opcoes[0].click(); // Tio Beto
    });
    expect(container.textContent).toContain('Selecionado');

    await act(async () => {
      encontrarBotaoPorTexto(container, 'Confirmar palpite').click();
    });

    expect(container.textContent).toContain('Acertou! +1 ponto');
    expect(container.textContent).toContain('1 pt');

    // Próxima vez -> Turno 2 (Carlos, q2 -> correta é Tia Márcia): escolhe Tio Beto (erra!)
    await act(async () => {
      encontrarBotaoPorTexto(container, 'Próxima vez').click();
    });
    expect(container.textContent).toContain('Carlos');
    expect(container.textContent).toContain('2 de 6');

    await act(async () => {
      const opcoes = Array.from(container.querySelectorAll('[role="radio"]')) as HTMLButtonElement[];
      opcoes[0].click(); // Tio Beto (errada para q2)
    });

    await act(async () => {
      encontrarBotaoPorTexto(container, 'Confirmar palpite').click();
    });

    // Na revelação de erro, deve exibir o escolhido (Tio Beto) e "Quem foi de verdade: Tia Márcia"
    expect(container.textContent).toContain('Errou! 0 pontos');
    expect(container.textContent).toContain('Tio Beto');
    expect(container.textContent).toContain('Quem foi de verdade:');
    expect(container.textContent).toContain('Tia Márcia');

    // Joga os 4 turnos restantes errando para garantir Ana campeã com 1 ponto
    for (let turno = 3; turno <= 6; turno++) {
      await act(async () => {
        encontrarBotaoPorTexto(container, 'Próxima vez').click();
      });
      await act(async () => {
        const opcoes = Array.from(container.querySelectorAll('[role="radio"]')) as HTMLButtonElement[];
        // Escolhe sempre uma opção que não seja a correta (índice (turno-1)%4)
        const erradaIdx = turno % 4;
        opcoes[erradaIdx].click();
      });
      await act(async () => {
        encontrarBotaoPorTexto(container, 'Confirmar palpite').click();
      });
    }

    await act(async () => {
      encontrarBotaoPorTexto(container, 'Ver resultado final').click();
    });

    // Verifica carta Detetive da Família e ranking
    expect(container.textContent).toContain('Detetive da Família');
    expect(container.textContent).toContain('Ana');
    expect(container.textContent).toContain('1 ponto(s)');

    // Jogar de novo inicia nova partida com placar zerado
    await act(async () => {
      encontrarBotaoPorTexto(container, 'Jogar de novo').click();
    });
    expect(container.textContent).toContain('1 de 6');
    expect(container.textContent).toContain('0 pts');
  });
});
