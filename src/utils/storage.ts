import type { FotoArmazenada, Jogador, Jogo, Partida } from '../types/game';

const DB_NAME = 'quem-e-da-familia-db';
const DB_VERSION = 1;

const STORE_RASCUNHO = 'rascunho';
const STORE_PARTIDA = 'partida';
const STORE_FOTOS = 'fotos';

export interface RascunhoSalvo {
  id: 'atual';
  jogo: Jogo;
  jogadores: Jogador[];
  atualizadoEm: number;
}

function abrirBanco(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB indisponível neste navegador.'));
      return;
    }

    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_RASCUNHO)) {
        db.createObjectStore(STORE_RASCUNHO, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_PARTIDA)) {
        db.createObjectStore(STORE_PARTIDA, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_FOTOS)) {
        db.createObjectStore(STORE_FOTOS, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Erro ao abrir IndexedDB.'));
  });
}

async function comStore<T>(
  storeName: string,
  mode: IDBTransactionMode,
  operacao: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await abrirBanco();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const req = operacao(store);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Erro na operação do banco local.'));
    tx.oncomplete = () => db.close();
    tx.onerror = () => db.close();
  });
}

export async function salvarRascunho(jogo: Jogo, jogadores: Jogador[]): Promise<void> {
  const registro: RascunhoSalvo = {
    id: 'atual',
    jogo: { ...jogo, atualizadoEm: Date.now() },
    jogadores,
    atualizadoEm: Date.now(),
  };
  await comStore(STORE_RASCUNHO, 'readwrite', (store) => store.put(registro));
}

export async function carregarRascunho(): Promise<RascunhoSalvo | null> {
  try {
    const res = await comStore<RascunhoSalvo | undefined>(STORE_RASCUNHO, 'readonly', (store) =>
      store.get('atual')
    );
    return res ?? null;
  } catch {
    return null;
  }
}

export async function limparRascunho(): Promise<void> {
  try {
    await comStore(STORE_RASCUNHO, 'readwrite', (store) => store.delete('atual'));
  } catch {
    // ignora se não existir
  }
}

export async function salvarPartida(partida: Partida): Promise<void> {
  const registro = {
    ...partida,
    chaveFixa: 'atual',
  };
  await comStore(STORE_PARTIDA, 'readwrite', (store) =>
    store.put({ ...registro, id: 'partida-atual' })
  );
}

export async function carregarPartidaAtual(): Promise<Partida | null> {
  try {
    const res = await comStore<Partida | undefined>(STORE_PARTIDA, 'readonly', (store) =>
      store.get('partida-atual')
    );
    return res ?? null;
  } catch {
    return null;
  }
}

export async function limparPartidaAtual(): Promise<void> {
  try {
    await comStore(STORE_PARTIDA, 'readwrite', (store) => store.delete('partida-atual'));
  } catch {
    // ignora
  }
}

export async function salvarFoto(foto: FotoArmazenada): Promise<void> {
  await comStore(STORE_FOTOS, 'readwrite', (store) => store.put(foto));
}

export async function carregarFoto(fotoId: string): Promise<FotoArmazenada | null> {
  try {
    const res = await comStore<FotoArmazenada | undefined>(STORE_FOTOS, 'readonly', (store) =>
      store.get(fotoId)
    );
    return res ?? null;
  } catch {
    return null;
  }
}

export async function carregarTodasFotos(): Promise<Record<string, string>> {
  try {
    const db = await abrirBanco();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_FOTOS, 'readonly');
      const store = tx.objectStore(STORE_FOTOS);
      const req = store.getAll();
      req.onsuccess = () => {
        const lista = (req.result as FotoArmazenada[]) || [];
        const urls: Record<string, string> = {};
        for (const item of lista) {
          if (item?.blob) {
            urls[item.id] = URL.createObjectURL(item.blob);
          }
        }
        resolve(urls);
      };
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
    });
  } catch {
    return {};
  }
}

function blobParaDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export async function carregarFotosComoDataUrls(): Promise<Record<string, string>> {
  try {
    const db = await abrirBanco();
    const lista = await new Promise<FotoArmazenada[]>((resolve, reject) => {
      const tx = db.transaction(STORE_FOTOS, 'readonly');
      const store = tx.objectStore(STORE_FOTOS);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as FotoArmazenada[]) || []);
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
    });
    const out: Record<string, string> = {};
    for (const item of lista) {
      if (item?.blob) {
        out[item.id] = await blobParaDataUrl(item.blob);
      }
    }
    return out;
  } catch {
    return {};
  }
}

export async function removerFotoArmazenada(fotoId: string): Promise<void> {
  try {
    await comStore(STORE_FOTOS, 'readwrite', (store) => store.delete(fotoId));
  } catch {
    // ignora
  }
}
