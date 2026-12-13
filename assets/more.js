/* Presentation MathML → AsciiMath / readable Unicode. No network or HTML parsing. */
(() => {
  'use strict';
  const pair = (keys, values) => Object.fromEntries(Array.from(keys, (c, i) => [c, values[i]]));
  const names = {
    ...pair('αβγδεζηθικλμνξοπρστυφχψω', 'alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi o pi rho sigma tau upsilon varphi chi psi omega'.split(' ')),
    ...pair('ΓΔΘΛΞΠΣΦΨΩ', 'Gamma Delta Theta Lambda Xi Pi Sigma Phi Psi Omega'.split(' ')),
    'ϕ':'phi','ϵ':'epsilon','ɛ':'varepsilon','ϑ':'vartheta','ϖ':'pi','ς':'sigma',
    'ℕ':'NN','ℝ':'RR','ℚ':'QQ','ℂ':'CC','ℤ':'ZZ','ℵ':'aleph','∅':'O/','∞':'oo',
    '∑':'sum','∏':'prod','∫':'int','∮':'oint','∬':'int int','∭':'int int int',
    '∂':'del','∇':'grad','−':'-','±':'+-','∓':'-+','×':'xx','÷':'-:','⋅':'*','·':'*',
    '∗':'**','⋆':'***','/':'//','⁄':'//','∕':'//','∘':'@','⊕':'o+','⊗':'ox','⊙':'o.',
    '∧':'^^','⋀':'^^^','∨':'vv','⋁':'vvv','∩':'nn','⋂':'nnn','∪':'uu','⋃':'uuu',
    '∈':'in','∉':'!in','⊂':'sub','⊃':'sup','⊆':'sube','⊇':'supe','∖':'setminus','∣':':|:',
    '≠':'!=','≤':'<=','≥':'>=','≡':'-=','≅':'~=','≈':'~~','∼':'~','∝':'prop',
    '≺':'-<','≻':'>-','⪯':'-<=','⪰':'>-=','¬':'not','⇒':'=>','⇔':'<=>','⇐':'lArr',
    '∀':'AA','∃':'EE','⊥':'_|_','⊤':'TT','⊢':'|--','⊨':'|==','∴':':.','∵':":'",
    '↑':'uarr','↓':'darr','→':'->','←':'larr','↔':'harr','↦':'|->','↣':'>->','↠':'->>',
    '⟶':'->','⟹':'=>','⟺':'<=>','⟨':'(:','⟩':':)','⌊':'|__','⌋':'__|','⌈':'|~','⌉':'~|',
    '…':'...','⋯':'cdots','⋮':'vdots','⋱':'ddots','∠':'/_','′':"'",'″':"''",'‴':"'''",
    '□':'square','⋄':'diamond','△':'/_\\','⋉':'|><','⋊':'><|','⋈':'|><|'
  };
  const sub = pair('0123456789+-−=()aehijklmnoprstuvxβγρφχ', '₀₁₂₃₄₅₆₇₈₉₊₋₋₌₍₎ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓᵦᵧᵨᵩᵪ');
  const sup = pair('0123456789+-−=()abcdefghijklmnoprstuvwxyzABDEGHIJKLMNOPRTUVWαβγδθφχ',
                   '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁻⁼⁽⁾ᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖʳˢᵗᵘᵛʷˣʸᶻᴬᴮᴰᴱᴳᴴᴵᴶᴷᴸᴹᴺᴼᴾᴿᵀᵁⱽᵂᵅᵝᵞᵟᶿᵠᵡ');
  const accents = {
    '^':['hat','\u0302'],'ˆ':['hat','\u0302'],'~':['tilde','\u0303'],'˜':['tilde','\u0303'],
    '¯':['bar','\u0304'],'―':['bar','\u0305'],'‾':['bar','\u0305'],'→':['vec','\u20d7'],
    '˙':['dot','\u0307'],'.':['dot','\u0307'],'¨':['ddot','\u0308'],'..':['ddot','\u0308'],
    '⏜':['overarc','\u0311']
  };
  const membership = pair('CNQRZ', 'ℂℕℚℝℤ');
  const styles = {bold:'bb','bold-italic':'bb', 'double-struck':'bbb', 'sans-serif':'sf', script:'cc', fraktur:'fr', monospace:'tt'};
  const has = (obj,key) => Object.prototype.hasOwnProperty.call(obj, key);
  const tag = e => e?.localName || '';
  const children = e => Array.from(e.childNodes).filter(n => n.nodeType === 1);
  const content = e => e?.textContent.trim() || '';
  const bare = e => {
    while (/^(mstyle|mrow|mpadded|math)$/.test(tag(e))) {
      const c = children(e);
      if (c.length !== 1) break;
      e = c[0];
    }
    return e;
  };
  const atom = e => /^(mi|mo|mn)$/.test(tag(bare(e)));
  const quote = s => '"' + s.replace(/"/g, '″') + '"';
  const isOpen = s => /^(?:[({[⟨⌊⌈]|\(:|\{:|norm\()$/.test(s);
  const isClose = s => /^(?:[)}\]⟩⌋⌉]|:\)|:\})(?:$|[_^])/.test(s);
  const isOp = s => /^(?:[+\-−=×÷∓±≡≠<>≤≥≈∼≅∝∪∩∧∨∈∉⊂⊃⊆⊇⋅·∗∕⊕⊗⊙~∣→←↔⇒⇐⇔↦]|<=|>=|!=|-=|~=|~~|=>|<=>|->|\|->|[+]-|-\+|xx|\*{1,3}|-:|prop|sube?|supe?|!?in|uu|nn|\^\^|vv|ox|o\+|harr|larr|lArr)$/.test(s);
  const largeOp = s => /^(?:[∑∏∫∬∭∮⋀⋁⋂⋃]|lim|min|max|log|sin|cos|tan|sec|cot|csc|arcsin|arccos|arctan|ln|exp|det|gcd)/.test(s);

  function convert(xml, ascii) {
    if (typeof xml !== 'string' || xml.length > 1000000 || /<!\s*(?:ENTITY|DOCTYPE)/i.test(xml))
      throw new Error('请使用不含文档声明的单个 MathML 公式');
    const root = new DOMParser().parseFromString(xml, 'application/xml').documentElement;
    if (tag(root) !== 'math' || root.getElementsByTagName('parsererror').length)
      throw new Error('无法解析 MathML 公式');

    function symbol(e) {
      const s = content(e).replace(/[\u2061\u2062\u200b]/g,'').replace(/\u2063/g,',').replace(/\u2064/g,'+');
      if (!s) return '';
      const v = e.getAttribute('mathvariant');
      if (v === 'double-struck' && has(membership,s)) return ascii ? s+s : membership[s];
      if (!ascii) return s;
      if (s === '‖') {
        if (e.getAttribute('data-mjx-texclass') === 'OPEN') return 'norm(';
        if (e.getAttribute('data-mjx-texclass') === 'CLOSE') return ')';
      }
      const t = has(names,s) ? names[s] : s;
      if (has(styles,v)) return styles[v] + '(' + t + ')';
      return t;
    }

    function row(nodes) {
      if (nodes.length === 3 && tag(nodes[1]) === 'mtable' &&
          tag(nodes[0]) === 'mo' && tag(nodes[2]) === 'mo')
        return matrix(nodes[1], symbol(nodes[0]), symbol(nodes[2]));
      if (nodes.length === 3 && tag(nodes[1]) === 'mfrac' && nodes[1].getAttribute('linethickness') === '0'
          && content(nodes[0]) === '(' && content(nodes[2]) === ')') {
        const [a,b] = children(nodes[1]).map(write);
        return ascii ? '((' + a + '), (' + b + '))' : 'C(' + a + ', ' + b + ')';
      }
      let out = '', last = '', needGap = false, unary = false;
      for (const node of nodes) {
        const e = bare(node);
        if (tag(e) === 'mspace' || tag(e) === 'mo' && /^\u00a0+$/.test(e.textContent)) {
          const width = tag(e) === 'mo' ? e.textContent.length / 2 : parseFloat(e.getAttribute('width'));
          if (width >= 1 && ascii) {
            out += width >= 2 ? ' qquad' : ' quad';
            last = '';
          } else if (width >= 1) {
            out += width >= 2 ? '  ' : ' ';
            last = '';
          }
          if (width > 0) needGap = ascii || width < 1;
          continue;
        }
        const t = write(node);
        if (!t) continue;
        const prefix = /^[+\-−±∓]$/.test(t) && (!last || isOp(last) || isOpen(last) || /[,;]$/.test(last));
        const punct = /^[,;:!.]$/.test(t);
        const gap = needGap || (last && !isOpen(last) && !isClose(t) && !unary && !punct &&
          (isOp(t) || isOp(last) || /[,;]$/.test(last) || largeOp(last) ||
           (ascii ? !isOpen(t) && !/^(?:'|!)/.test(t) :
             (last.length > 1 && last.includes('/') && t !== '/') ||
             (t.length > 1 && t.includes('/') && last !== '/') ||
             (/^(?:bar|ul|hat|tilde|dot|ddot|vec|C)\(/.test(t)) ||
             (/^\[[^\]]/.test(t) && last.endsWith(']')) ||
             (/^[∑∏∫∬∭∮√]/.test(t) && /[\p{L}\d]$/u.test(last)))));
        out += (gap && out ? ' ' : '') + t;
        last = t;
        needGap = false;
        unary = prefix;
      }
      return out;
    }
    function matrix(table, left='', right='') {
      const rows = children(table).map(r => children(r).map(c => write(c) || (ascii ? '""' : ' ')));
      if (ascii) return (left || '{:') + rows.map(r => '(' + r.join(', ') + ')').join(', ') + (right || ':}');
      if (left === '{' && !right) return '{ ' + rows.map(r => r.join(', ').replace(/,\s*,/g,',')).join(' ; ') + ' }';
      if (!left && !right && table.getAttribute('displaystyle') === 'true')
        return rows.map(r => r.join(' ').trim()).join('\n');
      return (left || '[') + rows.map(r => '[' + r.join(', ') + ']').join(', ') + (right || ']');
    }
    function part(e,role) {
      const t = write(e);
      if (atom(e) || !t) return t;
      const k = tag(bare(e));
      if (role === 'fraction' && /^(msub|msup|msubsup|mroot|msqrt|mover|munder)$/.test(k)) return t;
      if (role === 'base' && /^(mover|munder|mroot|msqrt|mfenced|mtable)$/.test(k)) return t;
      if (role === 'base' && tag(e)==='mrow' && e.getAttribute('data-mjx-texclass')==='INNER') return t;
      return '(' + t + ')';
    }
    function script(e,up) {
      if (!e) return '';
      const t = write(e);
      if (up && /^[′″‴']+$/.test(t)) return t;
      if (!ascii) {
        if (up && t === '∘') return '°';
        const glyphs = up ? sup : sub;
        const chars = Array.from(t.replace(/\s+/g,''));
        if (chars.every(c => has(glyphs,c))) return chars.map(c => glyphs[c]).join('');
      }
      return (up ? '^' : '_') + (atom(e) ? t : '(' + t + ')');
    }
    function limits(e,c) {
      const k = tag(e), above = k === 'mover';
      if (above || k === 'munder') {
        const mark = content(c[1]), base = bare(c[0]);
        if (mark === '⏟' || mark === '⏞') {
          const t = write(c[0]);
          if (ascii) return (above ? 'obrace(' : 'ubrace(') + t + ')';
          return (/^\(.+\)$/.test(t) || atom(c[0]) ? t : '(' + t + ')') + mark;
        }
        if (tag(base) === k && /^[⏟⏞]$/.test(content(children(base)[1]))) {
          const t = write(c[0]), label = write(c[1]);
          return t + (ascii ? (above ? '^(' : '_(') + label + ')' : '[' + label + ']');
        }
        const acc = above ? (has(accents,mark) && accents[mark]) :
          (/^[―¯_̲]$/.test(mark) ? ['ul','\u0332'] : null);
        if (acc && c[1].getAttribute('accent') !== 'false' && !largeOp(content(c[0]))) {
          const t = write(c[0]);
          return !ascii && Array.from(t).length === 1 ? t + acc[1] : acc[0] + '(' + t + ')';
        }
        if (ascii && !largeOp(content(c[0])))
          return (above ? 'overset(' : 'underset(') + write(c[1]) + ')(' + write(c[0]) + ')';
      }
      const onlyUp = k === 'msup' || above;
      return part(c[0],'base') + (onlyUp ? '' : script(c[1],false)) + script(onlyUp ? c[1] : c[2],true);
    }
    function write(e) {
      if (!e) return '';
      const c = children(e);
      switch (tag(e)) {
        case 'mn': case 'mo': case 'mi': return symbol(e);
        case 'mtext': case 'ms': return ascii ? quote(e.textContent.replace(/\u00A0/g,' ')) : e.textContent.replace(/\u00A0/g,' ');
        case 'mfrac':
          if (e.getAttribute('linethickness') === '0')
            return ascii ? 'stackrel(' + write(c[0]) + ')(' + write(c[1]) + ')' : '[' + c.map(write).join(' ; ') + ']';
          return part(c[0],'fraction') + '/' + part(c[1],'fraction');
        case 'msqrt': return (ascii ? 'sqrt(' : '√(') + row(c) + ')';
        case 'mroot': {
          const n = write(c[1]), body = '(' + write(c[0]) + ')';
          if (ascii) return 'root(' + n + ')' + body;
          const index = script(c[1],true);
          return (n === '2' ? '√' : n === '3' ? '∛' : n === '4' ? '∜' : index.startsWith('^') ? '√['+ n +']' : index+'√') + body;
        }
        case 'msup': case 'msub': case 'msubsup':
        case 'munder': case 'mover': case 'munderover': return limits(e,c);
        case 'mfenced': {
          const left = e.hasAttribute('open') ? e.getAttribute('open') : '(';
          const right = e.hasAttribute('close') ? e.getAttribute('close') : ')';
          if (tag(c[0])==='mtable') return matrix(c[0],left,right);
          const sep = e.hasAttribute('separators') ? e.getAttribute('separators') : ',';
          return left + c.map(write).join((sep[0] || '') + ' ') + right;
        }
        case 'mtable': return matrix(e);
        case 'menclose': return ascii && /diagonalstrike/.test(e.getAttribute('notation')) ? 'cancel(' + row(c) + ')' : row(c);
        case 'semantics': return write(c[0]);
        case 'annotation': case 'annotation-xml': case 'mphantom': case 'mspace': case 'none': return '';
        case 'merror': throw new Error('输入中含有无法解析的公式');
        default: return c.length ? row(c) : '';
      }
    }
    return write(root).trim();
  }
  window.MoreFormats = Object.freeze({ascii: xml => convert(xml,true), text: xml => convert(xml,false)});
})();
