/**
 * Чтение контейнера Compound File Binary (MS-CFB): «файловая система внутри файла»,
 * в которой Outlook хранит .msg. Только чтение, без зависимостей.
 */
export interface Storage {
  streams: Record<string, Uint8Array>;
  storages: Record<string, Storage>;
}

const SIGNATURE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
const MAX_REGULAR = 0xfffffffa; // всё, что больше, — служебные метки (конец цепочки, свободно)

export function isCfb(buf: ArrayBuffer): boolean {
  const b = new Uint8Array(buf, 0, Math.min(8, buf.byteLength));
  return SIGNATURE.every((x, i) => b[i] === x);
}

export function readCfb(buf: ArrayBuffer): Storage {
  const view = new DataView(buf);
  const bytes = new Uint8Array(buf);
  const sectorSize = 1 << view.getUint16(30, true);
  const miniSize = 1 << view.getUint16(32, true);
  const miniCutoff = view.getUint32(56, true);
  const perSector = sectorSize / 4;
  const maxSectors = Math.ceil(buf.byteLength / sectorSize);

  const offset = (sector: number) => (sector + 1) * sectorSize;
  const u32 = (sector: number, i: number) => {
    const at = offset(sector) + i * 4;
    if (at + 4 > buf.byteLength) throw new Error('damaged file');
    return view.getUint32(at, true);
  };

  // Список секторов FAT: 109 в заголовке, остальные в цепочке DIFAT
  const fatSectors: number[] = [];
  for (let i = 0; i < 109; i++) {
    const s = view.getUint32(76 + i * 4, true);
    if (s < MAX_REGULAR) fatSectors.push(s);
  }
  let difat = view.getUint32(68, true);
  for (let n = 0; difat < MAX_REGULAR && n < maxSectors; n++) {
    for (let i = 0; i < perSector - 1; i++) {
      const s = u32(difat, i);
      if (s < MAX_REGULAR) fatSectors.push(s);
    }
    difat = u32(difat, perSector - 1);
  }
  const nextSector = (s: number) => {
    const fat = fatSectors[Math.floor(s / perSector)];
    if (fat === undefined) throw new Error('damaged file');
    return u32(fat, s % perSector);
  };

  const chain = (start: number, next: (s: number) => number, limit: number): number[] => {
    const out: number[] = [];
    for (let s = start; s < MAX_REGULAR; s = next(s)) {
      if (out.length > limit) throw new Error('damaged file'); // зацикленная цепочка
      out.push(s);
    }
    return out;
  };
  const join = (source: Uint8Array, starts: number[], size: number, length: number): Uint8Array => {
    const out = new Uint8Array(Math.min(length, starts.length * size));
    starts.forEach((at, i) => {
      const room = out.length - i * size;
      if (room > 0) out.set(source.subarray(at, at + Math.min(size, room)), i * size);
    });
    return out;
  };
  const readRegular = (start: number, length = Infinity) =>
    join(bytes, chain(start, nextSector, maxSectors).map(offset), sectorSize, length);

  const dir = readRegular(view.getUint32(48, true));
  const dirView = new DataView(dir.buffer);
  const entryCount = Math.floor(dir.length / 128);
  const field = (id: number, at: number) => dirView.getUint32(id * 128 + at, true);

  const miniFat = readRegular(view.getUint32(60, true));
  const miniFatView = new DataView(miniFat.buffer);
  const miniStream = readRegular(field(0, 116), field(0, 120));
  const nextMini = (s: number) => {
    if (s * 4 + 4 > miniFat.length) throw new Error('damaged file');
    return miniFatView.getUint32(s * 4, true);
  };

  const readStream = (id: number): Uint8Array => {
    const start = field(id, 116);
    const length = field(id, 120);
    if (!length) return new Uint8Array(0);
    if (length >= miniCutoff) return readRegular(start, length);
    const sectors = chain(start, nextMini, miniFat.length / 4);
    return join(miniStream, sectors.map(s => s * miniSize), miniSize, length);
  };

  const seen: Record<number, boolean> = {};
  const readStorage = (id: number): Storage => {
    const result: Storage = { streams: {}, storages: {} };
    const queue = [field(id, 76)];
    while (queue.length) {
      const child = queue.pop()!;
      if (child >= entryCount || seen[child]) continue;
      seen[child] = true;
      const nameLength = Math.max(0, Math.min(64, dirView.getUint16(child * 128 + 64, true)) - 2);
      const name = new TextDecoder('utf-16le').decode(dir.subarray(child * 128, child * 128 + nameLength));
      const type = dir[child * 128 + 66];
      if (type === 1) result.storages[name] = readStorage(child);
      if (type === 2) result.streams[name] = readStream(child);
      queue.push(field(child, 68), field(child, 72));
    }
    return result;
  };
  return readStorage(0);
}
