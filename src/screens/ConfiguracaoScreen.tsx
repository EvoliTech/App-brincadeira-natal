import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Camera,
  CheckCircle2,
  Edit3,
  Play,
  Plus,
  QrCode,
  Save,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  AvatarItem,
  CategoriaPergunta,
  FotoArmazenada,
  Jogador,
  Jogo,
  Pergunta,
  PerguntaBanco,
  Pessoa,
} from '../types/game';
import {
  calcularDistribuicaoPartida,
  gerarId,
  removerPessoaDePerguntas,
  validarPergunta,
} from '../utils/gameLogic';
import {
  type AjusteRecorte,
  type ImagemCarregada,
  carregarImagemParaRecorte,
  gerarFotoComprimida,
} from '../utils/imageProcessor';
import { AvatarSticker } from '../components/AvatarSticker';
import { FotoCropModal } from '../components/FotoCropModal';
import { PerguntaEditorModal } from '../components/PerguntaEditorModal';

type AbaConfig = 'pessoas' | 'perguntas' | 'partida';
type FiltroCategoria = 'Todas' | CategoriaPergunta;

interface ConfiguracaoScreenProps {
  jogo: Jogo;
  jogadores: Jogador[];
  avatares: AvatarItem[];
  bancoPerguntas: PerguntaBanco[];
  fotosUrls: Record<string, string>;
  rascunhoSalvoEm: number | null;
  onAtualizarJogo: (jogo: Jogo) => void;
  onAtualizarJogadores: (jogadores: Jogador[]) => void;
  onSalvarRascunhoAgora: () => void;
  onSalvarFoto: (foto: FotoArmazenada) => Promise<void>;
  onRemoverFoto: (fotoId: string) => Promise<void>;
  onIniciarPartida: () => void;
  onAbrirSalaAoVivo: () => void;
  onVoltarInicio: () => void;
}

export function ConfiguracaoScreen({
  jogo,
  jogadores,
  avatares,
  bancoPerguntas,
  fotosUrls,
  rascunhoSalvoEm,
  onAtualizarJogo,
  onAtualizarJogadores,
  onSalvarRascunhoAgora,
  onSalvarFoto,
  onRemoverFoto,
  onIniciarPartida,
  onAbrirSalaAoVivo,
  onVoltarInicio,
}: ConfiguracaoScreenProps) {
  const [aba, setAba] = useState<AbaConfig>('pessoas');

  // Estado do formulário de Pessoa
  const [editandoPessoaId, setEditandoPessoaId] = useState<string | null>(null);
  const [nomePessoa, setNomePessoa] = useState('');
  const [avatarIdSelecionado, setAvatarIdSelecionado] = useState(
    avatares[0]?.id ?? 'tio-do-bigode'
  );
  const [fotoIdPendente, setFotoIdPendente] = useState<string | undefined>(undefined);
  const [erroFoto, setErroFoto] = useState<string | null>(null);
  const [imagemParaRecorte, setImagemParaRecorte] = useState<ImagemCarregada | null>(null);
  const [salvandoFoto, setSalvandoFoto] = useState(false);
  const [avisoPessoa, setAvisoPessoa] = useState<string | null>(null);
  const inputFotoRef = useRef<HTMLInputElement | null>(null);

  // Estado da aba Perguntas
  const [mostrandoBanco, setMostrandoBanco] = useState(false);
  const [filtroCategoria, setFiltroCategoria] = useState<FiltroCategoria>('Todas');
  const [perguntaEditando, setPerguntaEditando] = useState<Pergunta | null>(null);

  // Estado da aba Preparar Partida
  const [novoJogadorNome, setNovoJogadorNome] = useState('');

  const avataresPorId = useMemo(
    () => new Map(avatares.map((a) => [a.id, a])),
    [avatares]
  );
  const pessoasPorId = useMemo(
    () => new Map(jogo.pessoas.map((p) => [p.id, p])),
    [jogo.pessoas]
  );

  const perguntasStatus = useMemo(() => {
    return jogo.perguntas.map((p) => ({
      pergunta: p,
      validacao: validarPergunta(p, jogo.pessoas),
    }));
  }, [jogo.perguntas, jogo.pessoas]);

  const totalValidas = perguntasStatus.filter((item) => item.validacao.valida).length;
  const totalIncompletas = perguntasStatus.length - totalValidas;

  const distribuicao = useMemo(
    () => calcularDistribuicaoPartida(jogo.perguntas, jogo.pessoas, jogadores),
    [jogo.perguntas, jogo.pessoas, jogadores]
  );

  const limparFormPessoa = () => {
    setEditandoPessoaId(null);
    setNomePessoa('');
    setAvatarIdSelecionado(avatares[0]?.id ?? 'tio-do-bigode');
    setFotoIdPendente(undefined);
    setErroFoto(null);
  };

  const handleSelecionarArquivoFoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErroFoto(null);
    const arquivo = e.target.files?.[0];
    e.target.value = '';
    if (!arquivo) return;

    try {
      const carregada = await carregarImagemParaRecorte(arquivo);
      setImagemParaRecorte(carregada);
    } catch (err) {
      setErroFoto(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar esta imagem. Você pode seguir só com a figurinha.'
      );
    }
  };

  const handleConfirmarRecorte = async (ajuste: AjusteRecorte) => {
    if (!imagemParaRecorte) return;
    setSalvandoFoto(true);
    try {
      const foto = await gerarFotoComprimida(imagemParaRecorte, ajuste);
      await onSalvarFoto(foto);

      // Se estava editando uma pessoa já salva, vincula imediatamente também
      if (editandoPessoaId) {
        const fotoAntiga = pessoasPorId.get(editandoPessoaId)?.fotoId;
        onAtualizarJogo({
          ...jogo,
          pessoas: jogo.pessoas.map((p) =>
            p.id === editandoPessoaId ? { ...p, fotoId: foto.id } : p
          ),
        });
        if (fotoAntiga && fotoAntiga !== foto.id) {
          await onRemoverFoto(fotoAntiga);
        }
      }

      setFotoIdPendente(foto.id);
      setImagemParaRecorte(null);
    } catch (err) {
      setErroFoto(
        err instanceof Error ? err.message : 'Erro ao salvar a foto no dispositivo.'
      );
      setImagemParaRecorte(null);
    } finally {
      setSalvandoFoto(false);
    }
  };

  const handleRemoverFotoPessoa = async () => {
    if (!fotoIdPendente) return;
    const idParaRemover = fotoIdPendente;
    setFotoIdPendente(undefined);
    if (editandoPessoaId) {
      onAtualizarJogo({
        ...jogo,
        pessoas: jogo.pessoas.map((p) =>
          p.id === editandoPessoaId ? { ...p, fotoId: undefined } : p
        ),
      });
    }
    await onRemoverFoto(idParaRemover);
  };

  const handleSalvarPessoa = (e: React.FormEvent) => {
    e.preventDefault();
    const nomeLimpo = nomePessoa.trim();
    if (!nomeLimpo) {
      setAvisoPessoa('Digite um nome ou apelido para esta pessoa.');
      return;
    }
    setAvisoPessoa(null);

    if (editandoPessoaId) {
      onAtualizarJogo({
        ...jogo,
        pessoas: jogo.pessoas.map((p) =>
          p.id === editandoPessoaId
            ? {
                ...p,
                nome: nomeLimpo,
                avatarId: avatarIdSelecionado,
                fotoId: fotoIdPendente,
              }
            : p
        ),
      });
    } else {
      const nova: Pessoa = {
        id: gerarId('pessoa'),
        nome: nomeLimpo,
        avatarId: avatarIdSelecionado,
        fotoId: fotoIdPendente,
      };
      onAtualizarJogo({
        ...jogo,
        pessoas: [...jogo.pessoas, nova],
      });
    }
    limparFormPessoa();
  };

  const handleEditarPessoa = (pessoa: Pessoa) => {
    setEditandoPessoaId(pessoa.id);
    setNomePessoa(pessoa.nome);
    setAvatarIdSelecionado(pessoa.avatarId);
    setFotoIdPendente(pessoa.fotoId);
    setErroFoto(null);
    setAvisoPessoa(null);
  };

  const handleExcluirPessoa = async (pessoa: Pessoa) => {
    const novasPessoas = jogo.pessoas.filter((p) => p.id !== pessoa.id);
    const novasPerguntas = removerPessoaDePerguntas(jogo.perguntas, pessoa.id);
    onAtualizarJogo({
      ...jogo,
      pessoas: novasPessoas,
      perguntas: novasPerguntas,
    });
    if (pessoa.fotoId) {
      await onRemoverFoto(pessoa.fotoId);
    }
    if (editandoPessoaId === pessoa.id) {
      limparFormPessoa();
    }
  };

  const handleCarregarExemploFamilia = () => {
    const iniciais: Pessoa[] = [
      { id: gerarId('pessoa'), nome: 'Tio Beto', avatarId: 'tio-do-bigode' },
      { id: gerarId('pessoa'), nome: 'Tia Márcia', avatarId: 'tia-dos-bobes' },
      { id: gerarId('pessoa'), nome: 'Vó Nena', avatarId: 'vo-estrela' },
      { id: gerarId('pessoa'), nome: 'Primo Léo', avatarId: 'primo-do-bone' },
    ];
    onAtualizarJogo({
      ...jogo,
      pessoas: [...jogo.pessoas, ...iniciais],
    });
  };

  const handleAbrirNovaPergunta = () => {
    setPerguntaEditando({
      id: gerarId('perg'),
      texto: '',
      categoria: 'Natal',
      alternativas: [],
      alternativaCorretaId: '',
    });
  };

  const handleAdicionarDoBanco = (item: PerguntaBanco, abrirEditor: boolean) => {
    const nova: Pergunta = {
      id: gerarId('perg'),
      origemBancoId: item.id,
      texto: item.texto,
      categoria: item.categoria,
      alternativas: [],
      alternativaCorretaId: '',
    };

    if (abrirEditor) {
      setPerguntaEditando(nova);
    } else {
      onAtualizarJogo({
        ...jogo,
        perguntas: [...jogo.perguntas, nova],
      });
    }
  };

  const handleSalvarPerguntaEditada = (salva: Pergunta) => {
    const existe = jogo.perguntas.some((p) => p.id === salva.id);
    const atualizadas = existe
      ? jogo.perguntas.map((p) => (p.id === salva.id ? salva : p))
      : [...jogo.perguntas, salva];

    onAtualizarJogo({
      ...jogo,
      perguntas: atualizadas,
    });
    setPerguntaEditando(null);
  };

  const moverPergunta = (index: number, direcao: -1 | 1) => {
    const alvo = index + direcao;
    if (alvo < 0 || alvo >= jogo.perguntas.length) return;
    const copia = [...jogo.perguntas];
    const [movida] = copia.splice(index, 1);
    copia.splice(alvo, 0, movida);
    onAtualizarJogo({ ...jogo, perguntas: copia });
  };

  const removerPergunta = (perguntaId: string) => {
    onAtualizarJogo({
      ...jogo,
      perguntas: jogo.perguntas.filter((p) => p.id !== perguntaId),
    });
  };

  const handleAdicionarJogador = (e: React.FormEvent) => {
    e.preventDefault();
    const nome = novoJogadorNome.trim();
    if (!nome) return;
    onAtualizarJogadores([...jogadores, { id: gerarId('jog'), nome }]);
    setNovoJogadorNome('');
  };

  const bancoFiltrado = useMemo(() => {
    if (filtroCategoria === 'Todas') return bancoPerguntas;
    return bancoPerguntas.filter((q) => q.categoria === filtroCategoria);
  }, [bancoPerguntas, filtroCategoria]);

  const idsBancoJaUsados = useMemo(
    () => new Set(jogo.perguntas.map((p) => p.origemBancoId).filter(Boolean)),
    [jogo.perguntas]
  );

  return (
    <div className="mx-auto max-w-3xl px-4 py-5 pb-16 space-y-5">
      {/* Cabeçalho da configuração */}
      <header className="party-card bg-white p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onVoltarInicio}
            className="party-btn bg-[#F3E8FF] px-3.5 py-2 text-sm text-[#3B0764]"
          >
            <ArrowLeft className="w-4 h-4" /> Início
          </button>

          <div className="flex items-center gap-2">
            {rascunhoSalvoEm && (
              <span className="text-xs font-extrabold text-[#047857] bg-[#D1FAE5] border-2 border-[#3B0764] rounded-full px-3 py-1">
                Rascunho salvo no aparelho
              </span>
            )}
            <button
              type="button"
              onClick={onSalvarRascunhoAgora}
              className="party-btn bg-[#FFF3A1] px-3.5 py-2 text-sm text-[#2E0249]"
            >
              <Save className="w-4 h-4" /> Salvar rascunho
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="nome-sessao-input"
            className="block text-xs font-black uppercase tracking-wide text-[#5B21B6] mb-1"
          >
            Nome da sessão
          </label>
          <input
            id="nome-sessao-input"
            type="text"
            value={jogo.titulo}
            onChange={(e) => onAtualizarJogo({ ...jogo, titulo: e.target.value })}
            placeholder="Ex.: Ceia da família Moreno"
            className="w-full rounded-xl border-3 border-[#3B0764] bg-[#FFFDF7] px-3.5 py-2.5 font-display text-xl font-bold text-[#2E0249]"
          />
        </div>

        {/* Navegação entre as 3 etapas */}
        <nav aria-label="Etapas da configuração" className="grid grid-cols-3 gap-2 pt-1">
          <button
            type="button"
            onClick={() => setAba('pessoas')}
            aria-current={aba === 'pessoas' ? 'page' : undefined}
            className={`party-btn px-2 py-2.5 text-xs sm:text-sm flex-col sm:flex-row ${
              aba === 'pessoas' ? 'bg-[#FFD60A] text-[#2E0249]' : 'bg-white text-[#5B21B6]'
            }`}
          >
            <span>1. Pessoas</span>
            <span className="rounded-full bg-[#3B0764] text-white px-2 py-0.5 text-xs">
              {jogo.pessoas.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setAba('perguntas')}
            aria-current={aba === 'perguntas' ? 'page' : undefined}
            className={`party-btn px-2 py-2.5 text-xs sm:text-sm flex-col sm:flex-row ${
              aba === 'perguntas' ? 'bg-[#FF4FA3] text-white' : 'bg-white text-[#5B21B6]'
            }`}
          >
            <span>2. Perguntas</span>
            <span
              className={`rounded-full px-2 py-0.5 text-xs ${
                totalIncompletas > 0
                  ? 'bg-[#FFD60A] text-[#2E0249]'
                  : 'bg-[#3B0764] text-white'
              }`}
            >
              {totalValidas}/{jogo.perguntas.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setAba('partida')}
            aria-current={aba === 'partida' ? 'page' : undefined}
            className={`party-btn px-2 py-2.5 text-xs sm:text-sm flex-col sm:flex-row ${
              aba === 'partida' ? 'bg-[#2EE6D6] text-[#2E0249]' : 'bg-white text-[#5B21B6]'
            }`}
          >
            <span>3. Jogar</span>
            <span className="rounded-full bg-[#3B0764] text-white px-2 py-0.5 text-xs">
              {jogadores.length}
            </span>
          </button>
        </nav>
      </header>

      {/* ABA 1: PESSOAS DA FAMÍLIA */}
      {aba === 'pessoas' && (
        <section className="space-y-5" aria-label="Pessoas da família">
          <form onSubmit={handleSalvarPessoa} className="party-card bg-white p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-bold text-[#3B0764]">
                {editandoPessoaId ? 'Editar pessoa' : 'Cadastrar pessoa da família'}
              </h2>
              {jogo.pessoas.length === 0 && !editandoPessoaId && (
                <button
                  type="button"
                  onClick={handleCarregarExemploFamilia}
                  className="party-btn bg-[#F3E8FF] px-3 py-1.5 text-xs text-[#3B0764]"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Preencher 4 exemplos
                </button>
              )}
            </div>

            <p className="text-sm font-bold text-[#5B21B6]">
              Cadastre quem pode aparecer como resposta nas perguntas. A mesma pessoa pode aparecer em várias perguntas!
            </p>

            <div>
              <label
                htmlFor="pessoa-nome"
                className="block text-sm font-extrabold text-[#3B0764] mb-1"
              >
                Nome ou apelido
              </label>
              <input
                id="pessoa-nome"
                type="text"
                value={nomePessoa}
                onChange={(e) => setNomePessoa(e.target.value)}
                placeholder="Ex.: Tio Beto, Tia Márcia, Vó Nena..."
                className="w-full rounded-xl border-3 border-[#3B0764] bg-[#FFFDF7] px-3.5 py-2.5 text-base font-extrabold text-[#2E0249]"
              />
            </div>

            <div>
              <span className="block text-sm font-extrabold text-[#3B0764] mb-2">
                Escolha uma figurinha na galeria (16 avatares)
              </span>
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                {avatares.map((av) => {
                  const ativo = avatarIdSelecionado === av.id;
                  return (
                    <button
                      key={av.id}
                      type="button"
                      onClick={() => setAvatarIdSelecionado(av.id)}
                      aria-pressed={ativo}
                      title={av.nome}
                      className={`rounded-2xl border-2 p-1.5 flex flex-col items-center text-center cursor-pointer transition ${
                        ativo
                          ? 'border-[#3B0764] bg-[#FFD60A] shadow-[0_3px_0_#3B0764]'
                          : 'border-[#E9D5FF] bg-[#FFFDF7] hover:border-[#7C3AED]'
                      }`}
                    >
                      <AvatarSticker
                        avatar={av}
                        sizeClass="w-12 h-12"
                        animacao={ativo ? 'selected' : 'none'}
                      />
                      <span className="mt-1 text-[10px] leading-tight font-extrabold text-[#2E0249] line-clamp-2">
                        {av.nome}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Upload de foto engraçada opcional */}
            <div className="rounded-2xl border-2 border-[#3B0764] bg-[#FFF9EB] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-extrabold text-sm text-[#3B0764]">
                    Foto engraçada autorizada (opcional)
                  </div>
                  <div className="text-xs font-bold text-[#5B21B6]">
                    Aparece na revelação da rodada. Sem foto, ampliamos a figurinha escolhida!
                  </div>
                </div>

                <input
                  ref={inputFotoRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleSelecionarArquivoFoto}
                  className="hidden"
                />

                {!fotoIdPendente && (
                  <button
                    type="button"
                    onClick={() => inputFotoRef.current?.click()}
                    className="party-btn bg-[#D4FCF8] px-3.5 py-2 text-sm text-[#2E0249]"
                  >
                    <Camera className="w-4 h-4" /> Enviar foto
                  </button>
                )}
              </div>

              {erroFoto && (
                <div
                  role="alert"
                  className="rounded-xl border-2 border-[#3B0764] bg-[#FFD8EB] px-3 py-2 text-xs sm:text-sm font-bold text-[#2E0249]"
                >
                  {erroFoto}
                </div>
              )}

              {fotoIdPendente && fotosUrls[fotoIdPendente] && (
                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <img
                    src={fotosUrls[fotoIdPendente]}
                    alt="Prévia da foto recortada"
                    className="w-24 h-24 rounded-2xl border-3 border-[#3B0764] object-cover shadow-[0_3px_0_#3B0764]"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => inputFotoRef.current?.click()}
                      className="party-btn bg-white px-3.5 py-2 text-xs sm:text-sm text-[#3B0764]"
                    >
                      <Camera className="w-4 h-4" /> Trocar foto
                    </button>
                    <button
                      type="button"
                      onClick={handleRemoverFotoPessoa}
                      className="party-btn bg-[#FFD8EB] px-3.5 py-2 text-xs sm:text-sm text-[#2E0249]"
                    >
                      <Trash2 className="w-4 h-4" /> Remover foto
                    </button>
                  </div>
                </div>
              )}
            </div>

            {avisoPessoa && (
              <div
                role="alert"
                className="rounded-xl border-2 border-[#3B0764] bg-[#FFD8EB] px-3 py-2 text-sm font-bold text-[#2E0249]"
              >
                {avisoPessoa}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2">
              {editandoPessoaId && (
                <button
                  type="button"
                  onClick={limparFormPessoa}
                  className="party-btn bg-white px-4 py-2.5 text-sm text-[#3B0764]"
                >
                  Cancelar edição
                </button>
              )}
              <button
                type="submit"
                className="party-btn bg-[#FFD60A] px-5 py-3 text-base text-[#2E0249]"
              >
                <UserPlus className="w-5 h-5" />
                {editandoPessoaId ? 'Salvar alterações' : 'Adicionar pessoa'}
              </button>
            </div>
          </form>

          {/* Lista de pessoas cadastradas */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-[#3B0764]">
                Pessoas cadastradas ({jogo.pessoas.length})
              </h3>
              {jogo.pessoas.length >= 2 && (
                <button
                  type="button"
                  onClick={() => setAba('perguntas')}
                  className="party-btn bg-[#FF4FA3] px-4 py-2 text-sm text-white"
                >
                  Ir para Perguntas →
                </button>
              )}
            </div>

            {jogo.pessoas.length === 0 ? (
              <div className="party-card-sm bg-white p-6 text-center text-sm font-bold text-[#5B21B6]">
                Nenhuma pessoa cadastrada ainda. Adicione pelo menos 2 pessoas para montar as perguntas.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {jogo.pessoas.map((pessoa) => {
                  const avatar = avataresPorId.get(pessoa.avatarId);
                  const fotoUrl = pessoa.fotoId ? fotosUrls[pessoa.fotoId] : undefined;
                  return (
                    <div
                      key={pessoa.id}
                      className="party-card-sm bg-white p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative shrink-0">
                          <AvatarSticker avatar={avatar} sizeClass="w-14 h-14" />
                          {fotoUrl && (
                            <img
                              src={fotoUrl}
                              alt={`Foto de ${pessoa.nome}`}
                              className="w-7 h-7 rounded-full border-2 border-[#3B0764] object-cover absolute -bottom-1 -right-1 bg-white"
                            />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-extrabold text-base text-[#2E0249] truncate">
                            {pessoa.nome}
                          </div>
                          <div className="text-xs font-bold text-[#5B21B6] truncate">
                            {avatar?.nome} {fotoUrl ? '• Com foto' : '• Só figurinha'}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleEditarPessoa(pessoa)}
                          aria-label={`Editar ${pessoa.nome}`}
                          className="party-btn bg-[#FFF3A1] p-2 text-[#3B0764]"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExcluirPessoa(pessoa)}
                          aria-label={`Remover ${pessoa.nome}`}
                          className="party-btn bg-[#FFD8EB] p-2 text-[#2E0249]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* ABA 2: PERGUNTAS E BANCO */}
      {aba === 'perguntas' && (
        <section className="space-y-5" aria-label="Perguntas do jogo">
          <div className="party-card bg-white p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#3B0764]">
                  Perguntas da partida
                </h2>
                <p className="text-sm font-bold text-[#5B21B6]">
                  Sugerimos 8 a 12 perguntas para uma rodada em família.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setMostrandoBanco((v) => !v)}
                  className="party-btn bg-[#D4FCF8] px-4 py-2.5 text-sm text-[#2E0249]"
                >
                  <BookOpen className="w-4 h-4" />
                  {mostrandoBanco ? 'Fechar banco (28)' : 'Banco de 28 perguntas'}
                </button>
                <button
                  type="button"
                  onClick={handleAbrirNovaPergunta}
                  className="party-btn bg-[#FFD60A] px-4 py-2.5 text-sm text-[#2E0249]"
                >
                  <Plus className="w-4 h-4" /> Escrever pergunta
                </button>
              </div>
            </div>

            {totalIncompletas > 0 && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-xl border-2 border-[#3B0764] bg-[#FFF3A1] px-3.5 py-2.5 text-sm font-bold text-[#2E0249]"
              >
                <AlertTriangle className="w-4 h-4 shrink-0" />
                Você tem {totalIncompletas} pergunta(s) incompleta(s). Configure as alternativas e o gabarito para que entrem na partida!
              </div>
            )}
          </div>

          {/* Drawer do Banco de 28 Perguntas */}
          {mostrandoBanco && (
            <div className="party-card card-turquesa p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-xl font-bold text-[#2E0249]">
                  Banco de 28 perguntas (sem gabarito pronto)
                </h3>
                <button
                  type="button"
                  onClick={() => setMostrandoBanco(false)}
                  aria-label="Fechar banco de perguntas"
                  className="party-btn bg-white p-2 text-[#3B0764]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {(['Todas', 'Natal', 'Réveillon', 'Histórias da família'] as FiltroCategoria[]).map(
                  (cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setFiltroCategoria(cat)}
                      className={`party-btn px-3 py-1.5 text-xs sm:text-sm ${
                        filtroCategoria === cat
                          ? 'bg-[#3B0764] text-white'
                          : 'bg-white text-[#3B0764]'
                      }`}
                    >
                      {cat}
                    </button>
                  )
                )}
              </div>

              <div className="max-h-96 overflow-y-auto space-y-2.5 pr-1">
                {bancoFiltrado.map((item) => {
                  const jaNoJogo = idsBancoJaUsados.has(item.id);
                  return (
                    <div
                      key={item.id}
                      className="party-card-sm bg-white p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <span className="inline-block rounded-full border border-[#3B0764] bg-[#F3E8FF] px-2.5 py-0.5 text-[11px] font-extrabold text-[#3B0764]">
                          {item.categoria}
                        </span>
                        <p className="text-sm font-extrabold text-[#2E0249]">{item.texto}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleAdicionarDoBanco(item, false)}
                          className="party-btn bg-[#FFF3A1] px-3 py-2 text-xs text-[#2E0249]"
                        >
                          {jaNoJogo ? '+ Outra vez' : '+ Rascunho'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAdicionarDoBanco(item, true)}
                          className="party-btn bg-[#FF4FA3] px-3 py-2 text-xs text-white"
                        >
                          Escolher & editar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Lista de perguntas adicionadas */}
          {perguntasStatus.length === 0 ? (
            <div className="party-card-sm bg-white p-6 text-center space-y-3">
              <p className="font-bold text-[#5B21B6]">
                Nenhuma pergunta no jogo ainda. Escolha do banco de 28 perguntas ou escreva uma nova!
              </p>
              <button
                type="button"
                onClick={() => setMostrandoBanco(true)}
                className="party-btn bg-[#2EE6D6] px-4 py-2.5 text-sm text-[#2E0249]"
              >
                <BookOpen className="w-4 h-4" /> Abrir banco de perguntas
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {perguntasStatus.map(({ pergunta, validacao }, idx) => (
                <div
                  key={pergunta.id}
                  className={`party-card-sm p-4 space-y-3 ${
                    validacao.valida ? 'bg-white' : 'bg-[#FFF3A1]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[#3B0764] text-white px-2.5 py-0.5 text-xs font-black">
                        #{idx + 1}
                      </span>
                      <span className="rounded-full border border-[#3B0764] bg-[#F3E8FF] px-2.5 py-0.5 text-xs font-extrabold text-[#3B0764]">
                        {pergunta.categoria}
                      </span>
                      {validacao.valida ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#3B0764] bg-[#D4FCF8] px-2.5 py-0.5 text-xs font-extrabold text-[#065F46]">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Pronta
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#3B0764] bg-[#FFD8EB] px-2.5 py-0.5 text-xs font-extrabold text-[#9D174D]">
                          <AlertTriangle className="w-3.5 h-3.5" /> Incompleta
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => moverPergunta(idx, -1)}
                        disabled={idx === 0}
                        aria-label="Mover pergunta para cima"
                        className="party-btn bg-white p-1.5 text-[#3B0764]"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moverPergunta(idx, 1)}
                        disabled={idx === perguntasStatus.length - 1}
                        aria-label="Mover pergunta para baixo"
                        className="party-btn bg-white p-1.5 text-[#3B0764]"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPerguntaEditando(pergunta)}
                        className="party-btn bg-[#D4FCF8] px-3 py-1.5 text-xs text-[#2E0249]"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => removerPergunta(pergunta.id)}
                        aria-label="Remover pergunta"
                        className="party-btn bg-[#FFD8EB] p-1.5 text-[#2E0249]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <p className="font-display text-lg font-bold text-[#2E0249]">
                    {pergunta.texto}
                  </p>

                  {pergunta.alternativas.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {pergunta.alternativas.map((alt) => {
                        const pessoa = pessoasPorId.get(alt.pessoaId);
                        if (!pessoa) return null;
                        const av = avataresPorId.get(alt.avatarIdOpcional ?? pessoa.avatarId);
                        const correta = alt.id === pergunta.alternativaCorretaId;
                        return (
                          <div
                            key={alt.id}
                            className={`inline-flex items-center gap-1.5 rounded-xl border-2 border-[#3B0764] px-2.5 py-1 text-xs font-extrabold ${
                              correta ? 'bg-[#D4FCF8]' : 'bg-[#FFFDF7]'
                            }`}
                          >
                            <AvatarSticker avatar={av} sizeClass="w-6 h-6" />
                            <span>{pessoa.nome}</span>
                            {correta && <span className="text-[#047857]">✓ Correta</span>}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {!validacao.valida && (
                    <p className="text-xs font-extrabold text-[#9D174D]">
                      Pendente: {validacao.erros.join(' • ')}
                    </p>
                  )}
                </div>
              ))}

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setAba('partida')}
                  className="party-btn bg-[#2EE6D6] px-5 py-3 text-base text-[#2E0249]"
                >
                  Preparar partida →
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* ABA 3: PREPARAR PARTIDA */}
      {aba === 'partida' && (
        <section className="space-y-5" aria-label="Preparar partida">
          {/* Opção 1: Sala ao vivo com QR Code (cada um no seu celular) */}
          <div className="party-card card-turquesa p-4 sm:p-6 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#3B0764] bg-white px-3 py-0.5 text-xs font-black uppercase text-[#3B0764] mb-1.5">
                  <QrCode className="w-3.5 h-3.5" /> Modo multi-celular
                </div>
                <h2 className="font-display text-2xl font-bold text-[#2E0249]">
                  Abrir sala ao vivo com QR Code
                </h2>
                <p className="text-sm font-bold text-[#3B0764] mt-1">
                  Cada familiar entra pelo QR Code com seu nome, responde no próprio celular ao mesmo tempo e acompanha o placar ao vivo!
                </p>
              </div>
              <button
                type="button"
                disabled={totalValidas < 1}
                onClick={onAbrirSalaAoVivo}
                className="party-btn bg-[#FFD60A] px-6 py-4 text-base text-[#2E0249] shrink-0"
              >
                <QrCode className="w-5 h-5" /> Abrir sala ao vivo
              </button>
            </div>
            {totalValidas < 1 && (
              <p className="text-xs font-extrabold text-[#9D174D]">
                Configure pelo menos 1 pergunta completa na aba “2. Perguntas” para abrir a sala.
              </p>
            )}
          </div>

          <div className="party-card bg-white p-4 sm:p-6 space-y-4">
            <h2 className="font-display text-2xl font-bold text-[#3B0764]">
              Ou jogar passando este aparelho
            </h2>
            <p className="text-sm font-bold text-[#5B21B6]">
              Quem vai segurar o celular e dar os palpites na rodada? Esta lista é independente das pessoas das respostas.
            </p>

            <form onSubmit={handleAdicionarJogador} className="flex gap-2">
              <input
                type="text"
                value={novoJogadorNome}
                onChange={(e) => setNovoJogadorNome(e.target.value)}
                placeholder="Ex.: Ana, Carlos, Equipe Sofá..."
                aria-label="Nome do jogador ou equipe"
                className="flex-1 rounded-xl border-3 border-[#3B0764] bg-[#FFFDF7] px-3.5 py-2.5 text-base font-extrabold text-[#2E0249]"
              />
              <button
                type="submit"
                className="party-btn bg-[#FFD60A] px-4 py-2.5 text-sm sm:text-base text-[#2E0249]"
              >
                <Plus className="w-5 h-5" /> Adicionar
              </button>
            </form>

            {jogadores.length === 0 ? (
              <p className="text-sm font-bold text-[#5B21B6]">
                Nenhum jogador adicionado ainda.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {jogadores.map((j, idx) => (
                  <div
                    key={j.id}
                    className="party-card-sm card-lilas px-3.5 py-2 inline-flex items-center gap-2"
                  >
                    <Users className="w-4 h-4 text-[#3B0764]" />
                    <span className="font-extrabold text-sm text-[#2E0249]">
                      {idx + 1}. {j.nome}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onAtualizarJogadores(jogadores.filter((item) => item.id !== j.id))
                      }
                      aria-label={`Remover jogador ${j.nome}`}
                      className="rounded-full p-0.5 hover:bg-white/70 cursor-pointer"
                    >
                      <X className="w-4 h-4 text-[#3B0764]" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="party-card card-amarelo p-4 sm:p-6 space-y-3">
            <h3 className="font-display text-xl font-bold text-[#2E0249]">
              Distribuição da partida
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
              <div className="party-card-sm bg-white p-3">
                <div className="text-2xl font-black text-[#3B0764]">
                  {distribuicao.totalValidas}
                </div>
                <div className="text-xs font-bold text-[#5B21B6]">Perguntas prontas</div>
              </div>
              <div className="party-card-sm bg-white p-3">
                <div className="text-2xl font-black text-[#3B0764]">
                  {distribuicao.totalJogadores}
                </div>
                <div className="text-xs font-bold text-[#5B21B6]">Jogadores</div>
              </div>
              <div className="party-card-sm bg-white p-3">
                <div className="text-2xl font-black text-[#047857]">
                  {distribuicao.perguntasPorJogador}
                </div>
                <div className="text-xs font-bold text-[#5B21B6]">Por jogador</div>
              </div>
              <div className="party-card-sm bg-white p-3">
                <div className="text-2xl font-black text-[#BE185D]">
                  {distribuicao.perguntasReserva}
                </div>
                <div className="text-xs font-bold text-[#5B21B6]">De reserva</div>
              </div>
            </div>

            {distribuicao.podeIniciar ? (
              <p className="text-sm font-extrabold text-[#2E0249]">
                Entram {distribuicao.perguntasEmJogo} perguntas no jogo ({distribuicao.perguntasPorJogador}{' '}
                para cada jogador, sem repetição)
                {distribuicao.perguntasReserva > 0
                  ? ` e ${distribuicao.perguntasReserva} fica(m) de reserva para desempate.`
                  : '.'}
              </p>
            ) : (
              <div
                role="alert"
                className="rounded-xl border-2 border-[#3B0764] bg-[#FFD8EB] p-3 text-sm font-extrabold text-[#2E0249]"
              >
                {distribuicao.motivoBloqueio}
              </div>
            )}

            {totalIncompletas > 0 && (
              <p className="text-xs font-extrabold text-[#9D174D]">
                Observação: {totalIncompletas} pergunta(s) incompleta(s) serão ignoradas se você iniciar agora.
              </p>
            )}

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                disabled={!distribuicao.podeIniciar}
                onClick={onIniciarPartida}
                className="party-btn bg-[#FF4FA3] px-7 py-4 text-lg text-white w-full sm:w-auto"
              >
                <Play className="w-5 h-5" /> Começar partida
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Modais */}
      {imagemParaRecorte && (
        <FotoCropModal
          imagem={imagemParaRecorte}
          salvando={salvandoFoto}
          onSalvar={handleConfirmarRecorte}
          onCancelar={() => setImagemParaRecorte(null)}
        />
      )}

      {perguntaEditando && (
        <PerguntaEditorModal
          perguntaInicial={perguntaEditando}
          pessoas={jogo.pessoas}
          avatares={avatares}
          onSalvar={handleSalvarPerguntaEditada}
          onCancelar={() => setPerguntaEditando(null)}
        />
      )}
    </div>
  );
}
