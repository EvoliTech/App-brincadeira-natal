import { useCallback, useEffect, useState } from 'react';
import { Sparkles, Volume2 } from 'lucide-react';
import type {
  AvatarItem,
  FotoArmazenada,
  Jogador,
  Jogo,
  Partida,
  PerguntaBanco,
  Pessoa,
} from './types/game';
import {
  avancarTurnoOuFinalizar,
  criarPartida,
  gerarId,
  registrarPalpiteConfirmado,
  registrarRodadaDesempate,
  reiniciarPartidaMesmoConjunto,
} from './utils/gameLogic';
import {
  carregarFotosComoDataUrls,
  carregarPartidaAtual,
  carregarRascunho,
  carregarTodasFotos,
  removerFotoArmazenada,
  salvarFoto,
  salvarPartida,
  salvarRascunho,
} from './utils/storage';
import { InicioScreen } from './screens/InicioScreen';
import { ConfiguracaoScreen } from './screens/ConfiguracaoScreen';
import { PartidaScreen } from './screens/PartidaScreen';
import { ResultadoScreen } from './screens/ResultadoScreen';
import { SalaAnfitriaoScreen } from './screens/SalaAnfitriaoScreen';
import { SalaParticipanteScreen } from './screens/SalaParticipanteScreen';

type TelaAtiva =
  | 'inicio'
  | 'configuracao'
  | 'partida'
  | 'resultado'
  | 'sala-anfitriao'
  | 'sala-participante';

const TELA_STORAGE_KEY = 'quem-e-da-familia-tela-ativa';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function App() {
  const [carregando, setCarregando] = useState(true);
  const [erroCarga, setErroCarga] = useState<string | null>(null);

  const [avatares, setAvatares] = useState<AvatarItem[]>([]);
  const [bancoPerguntas, setBancoPerguntas] = useState<PerguntaBanco[]>([]);

  const [tela, setTelaState] = useState<TelaAtiva>('inicio');
  const [jogo, setJogo] = useState<Jogo | null>(null);
  const [jogadoresRascunho, setJogadoresRascunho] = useState<Jogador[]>([]);
  const [rascunhoSalvoEm, setRascunhoSalvoEm] = useState<number | null>(null);
  const [partida, setPartida] = useState<Partida | null>(null);
  const [fotosUrls, setFotosUrls] = useState<Record<string, string>>({});
  const [fotosDataUrlsSala, setFotosDataUrlsSala] = useState<Record<string, string>>({});
  const [codigoSalaConvite, setCodigoSalaConvite] = useState('');

  const [prefereMovimentoReduzido, setPrefereMovimentoReduzido] = useState(false);
  const [forcarMovimentoReduzido, setForcarMovimentoReduzido] = useState<boolean | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  const reduzirMovimento = forcarMovimentoReduzido ?? prefereMovimentoReduzido;

  const definirTela = useCallback((novaTela: TelaAtiva) => {
    setTelaState(novaTela);
    try {
      sessionStorage.setItem(TELA_STORAGE_KEY, novaTela);
    } catch {
      // ignora em ambiente sem sessionStorage
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefereMovimentoReduzido(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefereMovimentoReduzido(e.matches);
    mq.addEventListener('change', onChange);

    const onInstallPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onInstallPrompt);

    return () => {
      mq.removeEventListener('change', onChange);
      window.removeEventListener('beforeinstallprompt', onInstallPrompt);
    };
  }, []);

  useEffect(() => {
    let ativo = true;

    async function inicializar() {
      try {
        const [respAvatares, respPerguntas, rascunhoSalvo, partidaSalva, fotos] =
          await Promise.all([
            fetch('/avatares.json'),
            fetch('/perguntas.json'),
            carregarRascunho(),
            carregarPartidaAtual(),
            carregarTodasFotos(),
          ]);

        if (!respAvatares.ok || !respPerguntas.ok) {
          throw new Error('Não foi possível carregar os arquivos locais de avatares e perguntas.');
        }

        const listaAvatares = (await respAvatares.json()) as AvatarItem[];
        const listaPerguntas = (await respPerguntas.json()) as PerguntaBanco[];

        if (!ativo) return;

        setAvatares(listaAvatares);
        setBancoPerguntas(listaPerguntas);
        setFotosUrls(fotos);

        if (rascunhoSalvo) {
          setJogo(rascunhoSalvo.jogo);
          setJogadoresRascunho(rascunhoSalvo.jogadores);
          setRascunhoSalvoEm(rascunhoSalvo.atualizadoEm);
        }

        if (partidaSalva) {
          setPartida(partidaSalva);
        }

        // Detecta convite por QR Code (?sala=CODIGO) na URL
        const params = new URLSearchParams(window.location.search);
        const codigoUrl = params.get('sala')?.trim().toUpperCase() ?? '';
        if (codigoUrl) {
          setCodigoSalaConvite(codigoUrl);
          setTelaState('sala-participante');
          return;
        }

        // Restaura a tela ativa após atualização de página para proteger turno/revelação
        let telaSalva: TelaAtiva = 'inicio';
        try {
          const raw = sessionStorage.getItem(TELA_STORAGE_KEY) as TelaAtiva | null;
          if (raw) telaSalva = raw;
        } catch {
          // ignora
        }

        if (telaSalva === 'partida' && partidaSalva) {
          setTelaState(
            partidaSalva.encerrada || partidaSalva.desempate?.ativo ? 'resultado' : 'partida'
          );
        } else if (telaSalva === 'resultado' && partidaSalva) {
          setTelaState('resultado');
        } else if (telaSalva === 'configuracao' && rascunhoSalvo) {
          setTelaState('configuracao');
        } else {
          setTelaState('inicio');
        }
      } catch (err) {
        if (ativo) {
          setErroCarga(
            err instanceof Error ? err.message : 'Erro inesperado ao carregar o jogo.'
          );
        }
      } finally {
        if (ativo) setCarregando(false);
      }
    }

    inicializar();
    return () => {
      ativo = false;
    };
  }, []);

  const persistirRascunho = useCallback(
    async (jogoAtual: Jogo, jogadoresAtuais: Jogador[]) => {
      try {
        await salvarRascunho(jogoAtual, jogadoresAtuais);
        setRascunhoSalvoEm(Date.now());
      } catch {
        // segue funcionando em memória caso IndexedDB esteja restrito
      }
    },
    []
  );

  const persistirPartida = useCallback(async (partidaAtual: Partida) => {
    try {
      await salvarPartida(partidaAtual);
    } catch {
      // segue funcionando em memória caso IndexedDB esteja restrito
    }
  }, []);

  const handleAtualizarJogo = useCallback(
    (novoJogo: Jogo) => {
      const atualizado = { ...novoJogo, atualizadoEm: Date.now() };
      setJogo(atualizado);
      void persistirRascunho(atualizado, jogadoresRascunho);
    },
    [jogadoresRascunho, persistirRascunho]
  );

  const handleAtualizarJogadores = useCallback(
    (novosJogadores: Jogador[]) => {
      setJogadoresRascunho(novosJogadores);
      if (jogo) {
        void persistirRascunho(jogo, novosJogadores);
      }
    },
    [jogo, persistirRascunho]
  );

  const handleSalvarFoto = useCallback(async (foto: FotoArmazenada) => {
    await salvarFoto(foto);
    const url = URL.createObjectURL(foto.blob);
    setFotosUrls((prev) => ({ ...prev, [foto.id]: url }));
  }, []);

  const handleRemoverFoto = useCallback(async (fotoId: string) => {
    await removerFotoArmazenada(fotoId);
    setFotosUrls((prev) => {
      const antiga = prev[fotoId];
      if (antiga) URL.revokeObjectURL(antiga);
      const copia = { ...prev };
      delete copia[fotoId];
      return copia;
    });
  }, []);

  const handleMontarNovoJogo = async (tituloSessao: string) => {
    const novoJogo: Jogo = {
      id: gerarId('jogo'),
      titulo: tituloSessao,
      pessoas: [],
      perguntas: [],
      atualizadoEm: Date.now(),
    };
    const novosJogadores: Jogador[] = [];
    setJogo(novoJogo);
    setJogadoresRascunho(novosJogadores);
    await persistirRascunho(novoJogo, novosJogadores);
    definirTela('configuracao');
  };

  const handleAbrirDemoRapida = async () => {
    const pessoasDemo: Pessoa[] = [
      { id: gerarId('pessoa'), nome: 'Tio Beto', avatarId: 'tio-do-bigode' },
      { id: gerarId('pessoa'), nome: 'Tia Márcia', avatarId: 'tia-dos-bobes' },
      { id: gerarId('pessoa'), nome: 'Vó Nena', avatarId: 'vo-estrela' },
      { id: gerarId('pessoa'), nome: 'Primo Léo', avatarId: 'primo-do-bone' },
    ];

    const perguntasBase = bancoPerguntas.slice(0, 7);
    const perguntasDemo = perguntasBase.map((item, idx) => {
      const alts = pessoasDemo.map((p) => ({
        id: gerarId('alt'),
        pessoaId: p.id,
      }));
      const correta = alts[idx % alts.length];
      return {
        id: gerarId('perg'),
        origemBancoId: item.id,
        texto: item.texto,
        categoria: item.categoria,
        alternativas: alts,
        alternativaCorretaId: correta.id,
      };
    });

    const jogadoresDemo: Jogador[] = [
      { id: gerarId('jog'), nome: 'Ana' },
      { id: gerarId('jog'), nome: 'Carlos' },
      { id: gerarId('jog'), nome: 'Júlia' },
    ];

    const jogoDemo: Jogo = {
      id: gerarId('jogo'),
      titulo: 'Ceia da família Moreno (Exemplo)',
      pessoas: pessoasDemo,
      perguntas: perguntasDemo,
      atualizadoEm: Date.now(),
    };

    setJogo(jogoDemo);
    setJogadoresRascunho(jogadoresDemo);
    await persistirRascunho(jogoDemo, jogadoresDemo);
    definirTela('configuracao');
  };

  const handleIniciarPartida = async () => {
    if (!jogo) return;
    const novaPartida = criarPartida(jogo, jogadoresRascunho);
    setPartida(novaPartida);
    await persistirPartida(novaPartida);
    definirTela('partida');
  };

  const handleAbrirSalaAoVivo = async () => {
    if (!jogo) return;
    const dataUrls = await carregarFotosComoDataUrls();
    setFotosDataUrlsSala(dataUrls);
    definirTela('sala-anfitriao');
  };

  const handleConfirmarPalpite = async (turnoIndice: number, alternativaId: string) => {
    if (!partida) return;
    const atualizada = registrarPalpiteConfirmado(partida, turnoIndice, alternativaId);
    setPartida(atualizada);
    await persistirPartida(atualizada);
  };

  const handleAvancarTurno = async () => {
    if (!partida) return;
    const atualizada = avancarTurnoOuFinalizar(partida);
    setPartida(atualizada);
    await persistirPartida(atualizada);

    if (atualizada.encerrada || atualizada.desempate?.ativo) {
      definirTela('resultado');
    }
  };

  const handleConfirmarDesempate = async (
    perguntaTexto: string,
    acertadoresIds: string[],
    perguntaIdReserva?: string
  ) => {
    if (!partida) return;
    const atualizada = registrarRodadaDesempate(
      partida,
      perguntaTexto,
      acertadoresIds,
      perguntaIdReserva
    );
    setPartida(atualizada);
    await persistirPartida(atualizada);
  };

  const handleJogarDeNovo = async () => {
    if (!partida) return;
    const novaPartida = reiniciarPartidaMesmoConjunto(partida);
    setPartida(novaPartida);
    await persistirPartida(novaPartida);
    definirTela('partida');
  };

  const handleInstalarPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  if (carregando) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="party-card bg-white px-8 py-6 text-center space-y-2">
          <div className="font-display text-2xl font-bold text-[#3B0764]">
            Quem é da Família?
          </div>
          <p className="text-sm font-bold text-[#5B21B6]">Preparando figurinhas e perguntas...</p>
        </div>
      </div>
    );
  }

  if (erroCarga) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div role="alert" className="party-card card-magenta p-6 max-w-md text-center space-y-3">
          <h1 className="font-display text-2xl font-bold text-[#2E0249]">Ops! Algo falhou</h1>
          <p className="text-sm font-bold text-[#2E0249]">{erroCarga}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen ${reduzirMovimento ? 'reduced-motion' : ''}`}>
      {/* Barra discreta de acessibilidade (movimento reduzido) */}
      <div className="mx-auto max-w-3xl px-4 pt-3 flex justify-end">
        <button
          type="button"
          onClick={() => setForcarMovimentoReduzido(!reduzirMovimento)}
          aria-pressed={reduzirMovimento}
          className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#3B0764] bg-white/90 px-3 py-1 text-xs font-extrabold text-[#3B0764] cursor-pointer hover:bg-[#FFF3A1]"
        >
          {reduzirMovimento ? (
            <>
              <Volume2 className="w-3.5 h-3.5" /> Movimento reduzido: Ativo
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5" /> Animações: Ativas
            </>
          )}
        </button>
      </div>

      {tela === 'inicio' && (
        <InicioScreen
          avatares={avatares}
          rascunho={jogo}
          partidaEmAndamento={partida}
          podeInstalarPwa={Boolean(installPrompt)}
          onInstalarPwa={handleInstalarPwa}
          onMontarNovoJogo={handleMontarNovoJogo}
          onContinuarRascunho={() => definirTela('configuracao')}
          onRetomarPartida={() => {
            if (!partida) return;
            definirTela(
              partida.encerrada || partida.desempate?.ativo ? 'resultado' : 'partida'
            );
          }}
          onEntrarSala={() => {
            setCodigoSalaConvite('');
            definirTela('sala-participante');
          }}
          onAbrirDemoRapida={handleAbrirDemoRapida}
        />
      )}

      {tela === 'configuracao' && jogo && (
        <ConfiguracaoScreen
          jogo={jogo}
          jogadores={jogadoresRascunho}
          avatares={avatares}
          bancoPerguntas={bancoPerguntas}
          fotosUrls={fotosUrls}
          rascunhoSalvoEm={rascunhoSalvoEm}
          onAtualizarJogo={handleAtualizarJogo}
          onAtualizarJogadores={handleAtualizarJogadores}
          onSalvarRascunhoAgora={() => void persistirRascunho(jogo, jogadoresRascunho)}
          onSalvarFoto={handleSalvarFoto}
          onRemoverFoto={handleRemoverFoto}
          onIniciarPartida={handleIniciarPartida}
          onAbrirSalaAoVivo={handleAbrirSalaAoVivo}
          onVoltarInicio={() => definirTela('inicio')}
        />
      )}

      {tela === 'sala-anfitriao' && jogo && (
        <SalaAnfitriaoScreen
          jogo={jogo}
          avatares={avatares}
          fotosDataUrls={fotosDataUrlsSala}
          reduzirMovimento={reduzirMovimento}
          onVoltar={() => definirTela('configuracao')}
        />
      )}

      {tela === 'sala-participante' && (
        <SalaParticipanteScreen
          codigoInicial={codigoSalaConvite}
          avatares={avatares}
          reduzirMovimento={reduzirMovimento}
          onVoltarInicio={() => {
            if (window.location.search) {
              window.history.replaceState({}, '', window.location.pathname);
            }
            setCodigoSalaConvite('');
            definirTela('inicio');
          }}
        />
      )}

      {tela === 'partida' && partida && (
        <PartidaScreen
          partida={partida}
          avatares={avatares}
          fotosUrls={fotosUrls}
          reduzirMovimento={reduzirMovimento}
          onConfirmarPalpite={handleConfirmarPalpite}
          onAvancarTurno={handleAvancarTurno}
          onSairPartida={() => definirTela('inicio')}
        />
      )}

      {tela === 'resultado' && partida && (
        <ResultadoScreen
          partida={partida}
          avatares={avatares}
          reduzirMovimento={reduzirMovimento}
          onConfirmarDesempate={handleConfirmarDesempate}
          onJogarDeNovo={handleJogarDeNovo}
          onVoltarInicio={() => definirTela('inicio')}
        />
      )}
    </div>
  );
}

export default App;
