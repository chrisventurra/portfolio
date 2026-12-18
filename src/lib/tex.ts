/**
 * A small LaTeX → MathML converter for the equations in data/projects.ts.
 *
 * Browsers draw MathML natively (Chrome/Edge 109+, Safari, Firefox), so
 * equations are real typeset math with no extra library. Only the subset
 * of LaTeX the portfolio uses is supported:
 *
 *   x^2  x_i  x_{f,i}  \frac{a}{b}  \sqrt{x}  \dot{x}  \sum_i
 *   \alpha … \omega, \Delta \Theta …   \cdot \times \approx \le \ge \pm
 *   \text{per step}  \mathrm{MAE}  \operatorname{atan2}  \cos \sin \max
 *   \left( … \right)   spacing: \, \; \quad \qquad "\ "   ^\circ (degree)
 *
 * Write one equation (or a few, separated by \qquad) per string.
 */

const GREEK: Record<string, string> = {
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', zeta: 'ζ', eta: 'η',
  theta: 'θ', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ',
  sigma: 'σ', tau: 'τ', phi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
  Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ',
  Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
};
const OPS: Record<string, string> = {
  cdot: '·', times: '×', approx: '≈', le: '≤', leq: '≤', ge: '≥', geq: '≥', pm: '±',
  ne: '≠', to: '→', infty: '∞', circ: '°', top: 'T', partial: '∂', sum: '∑',
};
const SPACES: Record<string, string> = { ',': '0.17em', ';': '0.28em', ' ': '0.25em', quad: '1em', qquad: '2em' };
const NAMED = ['cos', 'sin', 'tan', 'max', 'min', 'arg', 'log', 'ln', 'exp'];

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const mrow = (items: string[]) => (items.length === 1 ? items[0] : `<mrow>${items.join('')}</mrow>`);

class Parser {
  i = 0;
  constructor(private s: string) {}

  private peek() {
    return this.s[this.i];
  }

  /** Reads "{...}" raw (for \text) and returns the inside. */
  private rawGroup(): string {
    this.skipWs();
    if (this.peek() !== '{') return this.s[this.i++] ?? '';
    let depth = 0;
    const start = ++this.i;
    for (; this.i < this.s.length; this.i++) {
      const c = this.s[this.i];
      if (c === '{') depth++;
      else if (c === '}') {
        if (depth === 0) break;
        depth--;
      }
    }
    return this.s.slice(start, this.i++);
  }

  private skipWs() {
    while (this.peek() === ' ') this.i++;
  }

  private command(): string {
    let name = '';
    if (/[a-zA-Z]/.test(this.s[this.i])) {
      while (/[a-zA-Z]/.test(this.s[this.i] ?? '')) name += this.s[this.i++];
    } else {
      name = this.s[this.i++];
    }
    return name;
  }

  /** One argument: a {group} or a single atom. */
  private arg(): string {
    this.skipWs();
    if (this.peek() === '{') {
      this.i++;
      const items = this.list(['}']);
      this.i++;
      return mrow(items);
    }
    return this.atom() ?? '';
  }

  /** Parses items until `end` (or the end of input). */
  list(ends: string[] = []): string[] {
    const out: string[] = [];
    while (this.i < this.s.length && !ends.some((e) => this.s.startsWith(e, this.i))) {
      const c = this.peek();
      if (c === ' ') {
        this.i++;
        continue;
      }
      if (c === '^' || c === '_') {
        // scripts attach to the previous item (or an empty one)
        const base = out.pop() ?? '<mrow></mrow>';
        let sub = '';
        let sup = '';
        while (this.peek() === '^' || this.peek() === '_') {
          const k = this.s[this.i++];
          const a = this.arg();
          if (k === '^') sup = a;
          else sub = a;
        }
        const limits = base.includes('data-limits');
        const b = base.replace(' data-limits', '');
        if (limits) out.push(sub && sup ? `<munderover>${b}${sub}${sup}</munderover>` : sub ? `<munder>${b}${sub}</munder>` : `<mover>${b}${sup}</mover>`);
        else out.push(sub && sup ? `<msubsup>${b}${sub}${sup}</msubsup>` : sub ? `<msub>${b}${sub}</msub>` : `<msup>${b}${sup}</msup>`);
        continue;
      }
      const a = this.atom();
      if (a !== null) out.push(a);
    }
    return out;
  }

  private atom(): string | null {
    const c = this.s[this.i];
    if (c === undefined) return null;
    if (c === '{') {
      this.i++;
      const items = this.list(['}']);
      this.i++;
      return mrow(items);
    }
    if (c === '}') {
      this.i++;
      return null;
    }
    if (/[0-9.]/.test(c)) {
      let n = '';
      while (/[0-9.]/.test(this.s[this.i] ?? '')) n += this.s[this.i++];
      return `<mn>${n}</mn>`;
    }
    if (/[a-zA-Z]/.test(c)) {
      this.i++;
      return `<mi>${c}</mi>`;
    }
    if (c === '\\') {
      this.i++;
      const name = this.command();
      if (name in SPACES) return `<mspace width="${SPACES[name]}"></mspace>`;
      if (name === '!') return '';
      if (name in GREEK) {
        const ch = GREEK[name];
        return name[0] === name[0].toUpperCase() ? `<mi mathvariant="normal">${ch}</mi>` : `<mi>${ch}</mi>`;
      }
      if (name === 'circ') return '<mo lspace="0" rspace="0">°</mo>';
      if (name === 'top') return '<mi mathvariant="normal">T</mi>';
      if (name === 'sum') return '<mo data-limits largeop="true" movablelimits="false">∑</mo>';
      if (name in OPS) return `<mo>${OPS[name]}</mo>`;
      if (NAMED.includes(name)) {
        this.skipWs();
        const tight = this.peek() === '(' || this.s.startsWith('\\left', this.i);
        return `<mspace width="0.17em"></mspace><mi>${name}</mi>${tight ? '' : '<mspace width="0.17em"></mspace>'}`;
      }
      if (name === 'int') return '<mo largeop="true">∫</mo>';
      if (name === 'lVert' || name === 'rVert') return '<mo fence="true" stretchy="false" lspace="0.05em" rspace="0.05em">‖</mo>';
      if (name === '\\') return '';
      if (name === 'begin') return this.environment();
      if (name === 'frac' || name === 'dfrac') {
        const a = this.arg();
        const b = this.arg();
        return `<mfrac>${a}${b}</mfrac>`;
      }
      if (name === 'sqrt') return `<msqrt>${this.arg()}</msqrt>`;
      if (name === 'dot' || name === 'hat' || name === 'bar') {
        const mark = { dot: '˙', hat: 'ˆ', bar: '¯' }[name];
        return `<mover accent="true">${this.arg()}<mo>${mark}</mo></mover>`;
      }
      if (name === 'text') {
        const t = esc(this.rawGroup()).replace(/^ | $/g, '\u00a0');
        return `<mtext>${t}</mtext>`;
      }
      if (name === 'mathrm' || name === 'mathsf') {
        const t = esc(this.rawGroup());
        return t.length === 1 ? `<mi mathvariant="normal">${t}</mi>` : `<mi>${t}</mi>`;
      }
      if (name === 'operatorname') {
        const t = esc(this.rawGroup()).replace(/\\[,;]/g, '\u2009'); // arg\,min → arg min
        // with a subscript it takes limits underneath, like \arg\min
        this.skipWs();
        const lim = this.peek() === '_' ? ' data-limits' : '';
        return `<mi${lim}>${t}</mi>`;
      }
      if (name === 'left') {
        this.skipWs();
        const open = this.leftRight();
        const inner = this.list(['\\right']);
        if (this.s.startsWith('\\right', this.i)) this.i += 6;
        this.skipWs();
        const close = this.leftRight();
        // grow only around tall content; otherwise behave like a plain bracket
        const tall = /<(mfrac|msqrt|mtable|munder)/.test(inner.join(''));
        const fence = (x: string) =>
          x ? (tall ? `<mo fence="true" stretchy="true" lspace="0.05em" rspace="0.05em">${x}</mo>` : `<mo stretchy="false">${x}</mo>`) : '';
        return `<mrow>${fence(open)}${inner.join('')}${fence(close)}</mrow>`;
      }
      return `<mi>${esc(name)}</mi>`;
    }
    this.i++;
    if (c === '-') return '<mo>−</mo>';
    if (c === '*') return '<mo>∗</mo>';
    if (c === "'") return '<mo>′</mo>';
    if (c === '|') return '<mo fence="true" stretchy="false" lspace="0.05em" rspace="0.05em">|</mo>';
    if ('()[]'.includes(c)) return `<mo stretchy="false">${c}</mo>`;
    return `<mo>${esc(c)}</mo>`;
  }

  /** \begin{bmatrix|pmatrix|matrix|cases} … \end{…}: & between cells, \\\\ between rows. */
  private environment(): string {
    const env = this.rawGroup();
    const rows: string[][] = [[]];
    for (;;) {
      const cell = this.list(['&', '\\\\', '\\end']);
      rows[rows.length - 1].push(mrow(cell));
      if (this.s.startsWith('&', this.i)) {
        this.i += 1;
      } else if (this.s.startsWith('\\\\', this.i)) {
        this.i += 2;
        rows.push([]);
      } else {
        if (this.s.startsWith('\\end', this.i)) {
          this.i += 4;
          this.rawGroup();
        }
        break;
      }
    }
    const left = env === 'cases';
    const cellStyle = left ? ' style="text-align:left;padding:0.2em 1.2em 0.2em 0"' : ' style="padding:0.15em 0.5em"';
    const table = `<mtable>${rows
      .filter((r) => r.some((c) => c !== '<mrow></mrow>'))
      .map((r) => `<mtr>${r.map((c) => `<mtd${cellStyle}>${c}</mtd>`).join('')}</mtr>`)
      .join('')}</mtable>`;
    const fences: Record<string, [string, string]> = { bmatrix: ['[', ']'], pmatrix: ['(', ')'], vmatrix: ['|', '|'], cases: ['{', ''] };
    const [o, c] = fences[env] ?? ['', ''];
    const f = (x: string) => (x ? `<mo fence="true" stretchy="true" symmetric="true" lspace="0.05em" rspace="0.05em">${x}</mo>` : '');
    return `<mrow>${f(o)}${table}${f(c)}</mrow>`;
  }

  private leftRight(): string {
    const c = this.s[this.i++];
    if (c === '\\') {
      const n = this.command();
      return n === '{' ? '{' : n === '}' ? '}' : n === '|' ? '‖' : '';
    }
    return c === '.' ? '' : esc(c);
  }
}

/** One LaTeX equation → a block <math> element (as an HTML string). */
export function texToMathML(tex: string): string {
  const body = new Parser(tex).list();
  const alt = esc(tex).replace(/"/g, '&quot;');
  return `<math display="block" alttext="${alt}"><mrow>${body.join('')}</mrow></math>`;
}
