/**
 * Reads the text of a Setu QCR PDF in the browser (no library): the report is the only place a
 * quote's coverage wording is kept. It handles what Chromium's PDF writer produces - Flate streams,
 * ToUnicode maps and Form XObjects - not PDFs in general.
 */
export interface PdfLine {
  y: number;
  /** [x, text], left to right */
  c: [number, string][];
}

type Matrix = number[];
interface Obj {
  dict: string;
  a?: number;
  b?: number;
}
interface Font {
  map: Record<number, string>;
  wide: boolean;
}

const IDENTITY = [1, 0, 0, 1, 0, 0];
const mul = (a: Matrix, b: Matrix): Matrix => [
  a[0] * b[0] + a[1] * b[2],
  a[0] * b[1] + a[1] * b[3],
  a[2] * b[0] + a[3] * b[2],
  a[2] * b[1] + a[3] * b[3],
  a[4] * b[0] + a[5] * b[2] + b[4],
  a[4] * b[1] + a[5] * b[3] + b[5],
];

export async function pdfLines(bytes: Uint8Array): Promise<PdfLine[]> {
  const latin = new TextDecoder('latin1');
  const source = latin.decode(bytes);
  const objs: Record<string, Obj> = {};
  const header = /(\d+) 0 obj\b/g;
  let m: RegExpExecArray | null;
  while ((m = header.exec(source))) {
    const start = m.index + m[0].length;
    const stream = source.indexOf('stream', start);
    const end = source.indexOf('endobj', start);
    if (stream !== -1 && stream < end) {
      let a = stream + 6;
      if (source[a] === '\r') a++;
      if (source[a] === '\n') a++;
      const dict = source.slice(start, stream);
      const length = dict.match(/\/Length (\d+)(?! 0 R)/);
      const b = length ? a + Number(length[1]) : source.indexOf('endstream', a);
      objs[m[1]] = { dict, a, b };
      header.lastIndex = b;
    } else objs[m[1]] = { dict: source.slice(start, end) };
  }

  const inflate = async (o: Obj) => {
    const raw = bytes.slice(o.a, o.b);
    if (!/FlateDecode/.test(o.dict)) return latin.decode(raw);
    const stream = new Blob([raw])
      .stream()
      .pipeThrough(new DecompressionStream('deflate'));
    return latin.decode(await new Response(stream).arrayBuffer());
  };

  const fontCache: Record<string, Font> = {};
  const toUnicode = async (ref: string): Promise<Font> => {
    if (fontCache[ref]) return fontCache[ref];
    const text = await inflate(objs[ref]);
    const map: Record<number, string> = {};
    const chars = (h: string) =>
      (h.match(/.{4}/g) ?? [])
        .map((x) => String.fromCharCode(parseInt(x, 16)))
        .join('');
    for (const block of text.match(/beginbfchar[\s\S]*?endbfchar/g) ?? [])
      for (const p of block.matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g))
        map[parseInt(p[1], 16)] = chars(p[2]);
    for (const block of text.match(/beginbfrange[\s\S]*?endbfrange/g) ?? [])
      for (const p of block.matchAll(
        /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g,
      )) {
        const low = parseInt(p[1], 16);
        const to = parseInt(p[3], 16);
        for (let c = low; c <= parseInt(p[2], 16); c++)
          map[c] = String.fromCharCode(to + c - low);
      }
    const space =
      text.match(/begincodespacerange[\s\S]*?endcodespacerange/)?.[0] ?? '';
    return (fontCache[ref] = {
      map,
      wide: /<[0-9A-Fa-f]{4}>\s*<[0-9A-Fa-f]{4}>/.test(space),
    });
  };

  /** the value of a dictionary key that is itself a dictionary, inline or by reference */
  const dictAt = (str: string, key: string): string | null => {
    const i = str.indexOf(key);
    if (i < 0) return null;
    let j = i + key.length;
    while (/\s/.test(str[j])) j++;
    if (str[j] !== '<') {
      const ref = str.slice(j).match(/^(\d+) 0 R/);
      return ref ? objs[ref[1]].dict : null;
    }
    let depth = 0;
    let k = j;
    for (; k < str.length; k++) {
      if (str[k] === '<' && str[k + 1] === '<') {
        depth++;
        k++;
      } else if (str[k] === '>' && str[k + 1] === '>') {
        depth--;
        k++;
        if (!depth) break;
      }
    }
    return str.slice(j, k + 1);
  };

  type Item = [number, number, number, string];
  const run = async (
    content: string,
    resources: string | null,
    base: Matrix,
    out: Item[],
    depth: number,
  ) => {
    const fonts: Record<string, Font> = {};
    const xobjects: Record<string, string> = {};
    const fontDict = resources && dictAt(resources, '/Font');
    if (fontDict)
      for (const f of fontDict.matchAll(/\/(\w+) (\d+) 0 R/g)) {
        const ref = objs[f[2]]?.dict.match(/\/ToUnicode (\d+) 0 R/);
        if (ref) fonts[f[1]] = await toUnicode(ref[1]);
      }
    const xDict = resources && dictAt(resources, '/XObject');
    if (xDict)
      for (const f of xDict.matchAll(/\/(\w+) (\d+) 0 R/g))
        xobjects[f[1]] = f[2];

    let ctm = base;
    const stack: Matrix[] = [];
    let tm = IDENTITY;
    let line = IDENTITY;
    let font: Font | undefined;
    let size = 0;
    let args: string[] = [];
    const tokens =
      content.match(
        /\[[^\]]*\]|<<|>>|<[0-9A-Fa-f\s]*>|\((?:\\.|[^\\)])*\)|\/[^\s[\]<>()/]+|[^\s[\]<>()/]+/g,
      ) ?? [];
    const decode = (h: string) => {
      const x = h.replace(/[<>\s]/g, '');
      const width = font?.wide ? 4 : 2;
      let text = '';
      for (let i = 0; i < x.length; i += width)
        text += font?.map[parseInt(x.substring(i, i + width), 16)] ?? '';
      return text;
    };
    const show = (text: string) => {
      const p = mul(tm, ctm);
      if (text)
        out.push([p[4], p[5], Math.abs(size * Math.hypot(p[2], p[3])), text]);
    };
    for (const t of tokens) {
      if (/^[-+.\d]/.test(t) || '/<[('.includes(t[0])) {
        args.push(t);
        continue;
      }
      const n = args.map(Number);
      if (t === 'q') stack.push(ctm);
      else if (t === 'Q') ctm = stack.pop() ?? base;
      else if (t === 'cm') ctm = mul(n, ctm);
      else if (t === 'BT') {
        tm = IDENTITY;
        line = tm;
      } else if (t === 'Tf') {
        font = fonts[args[0].slice(1)];
        size = n[1];
      } else if (t === 'Tm') {
        tm = n;
        line = n;
      } else if (t === 'Td' || t === 'TD') {
        line = mul([1, 0, 0, 1, n[0], n[1]], line);
        tm = line;
      } else if (t === 'Tj') show(decode(args[0]));
      else if (t === 'TJ')
        show((args[0].match(/<[0-9A-Fa-f\s]*>/g) ?? []).map(decode).join(''));
      else if (t === 'Do' && depth < 4) {
        const id = xobjects[args[0].slice(1)];
        const o = id ? objs[id] : undefined;
        if (o && /\/Subtype \/Form/.test(o.dict)) {
          const matrix = o.dict.match(/\/Matrix \[([^\]]+)\]/);
          await run(
            await inflate(o),
            dictAt(o.dict, '/Resources') ?? resources,
            matrix ? mul(matrix[1].trim().split(/\s+/).map(Number), ctm) : ctm,
            out,
            depth + 1,
          );
        }
      }
      args = [];
    }
  };

  const root = source.match(/\/Root (\d+) 0 R/)?.[1];
  const pagesRef = root && objs[root].dict.match(/\/Pages (\d+) 0 R/)?.[1];
  if (!pagesRef) return [];
  const pages: string[] = [];
  const walk = (id: string) => {
    const d = objs[id].dict;
    const kids = d.match(/\/Kids \[([^\]]*)\]/);
    if (kids) for (const k of kids[1].matchAll(/(\d+) 0 R/g)) walk(k[1]);
    else pages.push(d);
  };
  walk(pagesRef);

  const all: PdfLine[] = [];
  let offset = 0;
  for (const page of pages) {
    const single = page.match(/\/Contents (\d+) 0 R/);
    const many = page.match(/\/Contents \[([^\]]*)\]/)?.[1] ?? '';
    const ids = single
      ? [single[1]]
      : [...many.matchAll(/(\d+) 0 R/g)].map((x) => x[1]);
    let content = '';
    for (const id of ids) content += `${await inflate(objs[id])}\n`;
    const items: Item[] = [];
    await run(content, dictAt(page, '/Resources'), IDENTITY, items, 0);
    items.sort((a, b) => b[1] - a[1] || a[0] - b[0]);
    const lines: { y: number; items: Item[] }[] = [];
    for (const item of items) {
      let line = lines.find((l) => Math.abs(l.y - item[1]) < 3);
      if (!line) lines.push((line = { y: item[1], items: [] }));
      line.items.push(item);
    }
    for (const line of lines) {
      line.items.sort((a, b) => a[0] - b[0]);
      // glyph runs that touch are one cell
      const cells: { x: number; end: number; text: string }[] = [];
      for (const [x, , sz, text] of line.items) {
        const last = cells[cells.length - 1];
        const end = x + text.length * sz * 0.45;
        if (last && x - last.end < sz * 1.2) {
          last.text += text;
          last.end = end;
        } else cells.push({ x, end, text });
      }
      // later pages sit below earlier ones, so y keeps falling down the document
      all.push({
        y: Math.round(line.y) - offset,
        c: cells.map((c) => [Math.round(c.x), c.text]),
      });
    }
    offset += 100000;
  }
  return all;
}
