/* Common Word UnicodeMath expressions. This parser shares the XML importer's
   Unicode and TeX escaping rules. No raw TeX commands are passed through. */
(function () {
  "use strict";
  const group = value => "{" + value + "}";
  const error = message => { throw new Error(message); };
  const pairs = new Map(Object.entries({"(":")","[":"]","{":"}","⟨":"⟩","〈":"〉","⌊":"⌋","⌈":"⌉","〖":"〗"}));
  const ends = new Set([...pairs.values(),"┤"]);
  const openers = new Set([...pairs.keys(),"|","‖","."]);
  const closers = new Set([...pairs.values(),"|","‖","."]);
  const lower = new Set(["_","┬"]), higher = new Set(["^","┴"]);
  const slash = new Set(["/","⁄","¦"]);
  const signs = new Set(Array.from("+-−±∓"));
  const breaks = new Set(Array.from(" +-−±∓,=;:!<>≪≫≡≈≠≤≥∼≃≅∝∴∵*×÷⋅·∗∈∉∋∩∪⊂⊃⊆⊇∧∨∣∥⊥∤⊢⊤⊣⊨→←↔⇒⇐⇔↦▒@&"));
  const marks = new Map(Object.entries({
    "\u0300":"grave","\u0301":"acute","\u0302":"hat","\u0303":"tilde","\u0304":"bar","\u0305":"overline",
    "\u0306":"breve","\u0307":"dot","\u0308":"ddot","\u030c":"check","\u0332":"underline","\u20d7":"vec",
    "\u20d6":"overleftarrow","\u20e1":"overleftrightarrow","\u20db":"dddot","\u20dc":"ddddot"
  }));
  const prefixes = new Map(Object.entries({
    "¯":"overline","▁":"underline","▭":"boxed","⟡":"phantom","⏟":"underbrace","⏞":"overbrace",
    "\\vec":"vec","\\dot":"dot","\\ddot":"ddot","\\bar":"bar","\\hat":"hat","\\tilde":"tilde",
    "\\overline":"overline","\\underline":"underline","\\underbrace":"underbrace","\\overbrace":"overbrace",
    "\\bold":"mathbf","\\script":"mathcal","\\double":"mathbb","\\fraktur":"mathfrak"
  }));
  const matrices = new Map(Object.entries({
    "■":"matrix","█":"aligned","\\matrix":"matrix","\\pmatrix":"pmatrix","\\bmatrix":"bmatrix","\\vmatrix":"vmatrix",
    "\\eqarray":"aligned","\\cases":"cases"
  }));
  const aliases = new Map(Object.entries({
    "\\sqrt":"√","\\cbrt":"∛","\\qdrt":"∜","\\sum":"∑","\\prod":"∏","\\int":"∫","\\iint":"∬","\\iiint":"∭",
    "\\oint":"∮","\\of":"▒","\\above":"┴","\\below":"┬","\\infinity":"∞","\\le":"≤","\\ge":"≥","\\ne":"≠",
    "\\ldiv":"¦","\\to":"→","\\rightarrow":"→","\\leftarrow":"←","\\pm":"±","\\mp":"∓","\\times":"×","\\div":"÷",
    "\\bbR":"ℝ","\\bbC":"ℂ","\\bbN":"ℕ","\\bbQ":"ℚ","\\bbZ":"ℤ","\\cdot":"⋅","\\dots":"…"
  }));
  const allowed = new Set(("alpha beta gamma delta epsilon varepsilon zeta eta theta vartheta iota kappa lambda mu nu xi pi varpi rho varrho sigma varsigma tau upsilon phi varphi chi psi omega Gamma Delta Theta Lambda Xi Pi Sigma Upsilon Phi Psi Omega infty emptyset forall exists partial nabla approx sim equiv neq geq leq subset subseteq supset supseteq in notin cdots ldots vdots ddots wedge vee cap cup Rightarrow Leftarrow Leftrightarrow leftrightarrow sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh coth exp ln log lg lim min max sup inf det dim gcd hom ker arg deg Pr liminf limsup").split(" "));
  const sub = Array.from("₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓᵦᵧᵨᵩᵪ");
  const sup = Array.from("⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖʳˢᵗᵘᵛʷˣʸᶻᴬᴮᴰᴱᴳᴴᴵᴶᴷᴸᴹᴺᴼᴾᴿᵀᵁⱽᵂᵅᵝᵞᵟᶿᵠᵡ");
  function lex(source) {
    const result = [];
    const chars = Array.from(source);
    for (let i=0; i<chars.length; i++) {
      let c = chars[i];
      if (c==='"') {
        let s = "";
        while (++i<chars.length && chars[i]!=='"') {
          if (chars[i]==="\\" && chars[i+1]==='"') i++;
          s += chars[i];
        }
        if (i===chars.length) error("文字的双引号没有闭合");
        result.push('"'+s); continue;
      }
      if (c==="\\") {
        if (!chars[i+1]) error("末尾的反斜杠缺少对应符号");
        if (/[a-zA-Z]/.test(chars[i+1])) {
          while (i+1<chars.length && /[a-zA-Z]/.test(chars[i+1])) c += chars[++i];
          if (chars[i+1]===" ") i++;
        } else c += chars[++i];
        result.push(aliases.get(c) || c);
        continue;
      }
      if (sub.includes(c) || sup.includes(c)) {
        const map = sub.includes(c) ? sub : sup;
        let s = c;
        while (map.includes(chars[i+1])) s += chars[++i];
        result.push(map===sub?"_":"^","(",...Array.from(s.normalize("NFKC")),")");
        continue;
      }
      if (/[A-Za-z]/.test(c)) {
        while (i+1<chars.length && /[A-Za-z]/.test(chars[i+1])) c+=chars[++i];
      } else if (/\d/.test(c)) {
        while (i+1<chars.length && /\d/.test(chars[i+1])) c+=chars[++i];
        if (chars[i+1]==="." && /\d/.test(chars[i+2])) {
          c+=chars[++i];
          while (i+1<chars.length && /\d/.test(chars[i+1])) c+=chars[++i];
        }
      } else if (/[\t \r\n]/.test(c)) {
        while (i+1<chars.length && /[\t \r\n]/.test(chars[i+1])) i++;
        c=" ";
      }
      result.push(c);
    }
    return result;
  }
  function toTex(value) {
    const input = String(value || "").trim();
    if (!input) error("请输入 Word 线性公式");
    if (input.length > 32000) error("公式太长，请按行拆开后再转换");
    const {combine:join, textToken:plain, unicodeToken:token, delimit:fence} = window.MathImport;
    const list = lex(input);
    let i = 0, depth = 0;
    const peek = () => list[i], read = () => list[i++];
    const skip = () => { if (peek()===" ") i++; };
    const node = (tex,arg=tex) => ({tex,arg});
    const guard = () => { if (++depth > 60) error("公式的括号或嵌套层级过多"); };
    const expect = c => { if (peek()!==c) error("缺少匹配的 “"+c+"”"); i++; };
    function series(stops=[]) {
      let parts = [];
      while (i<list.length && !stops.includes(peek())) {
        const c = peek();
        if (ends.has(c)) error("请检查 “"+c+"” 前的括号");
        if (slash.has(c)) error("分数线前缺少分子");
        if (breaks.has(c) || /^\s$/u.test(c)) {
          i++;
          if ((c==="&" || c==="@") && !stops.includes(c)) error("矩阵和多行公式请使用 ■(a&b@c&d) 或 █(a=b@c=d)");
          parts.push(c===" " || c==="▒" ? " " : token(c));
          continue;
        }
        let item = product(stops);
        let fractions = 0;
        while (slash.has(peek()) || (peek()===" " && slash.has(list[i+1]))) {
          if (++fractions>50) error("连分数嵌套过深，请拆分公式");
          skip();
          const division = read();
          skip();
          const sign = signs.has(peek()) ? token(read()) : "";
          skip();
          const denominator = product(stops);
          item = node((division==="¦"?"\\genfrac{}{}{0pt}{}":"\\frac")+group(item.arg)+group(join([sign,denominator.arg])));
        }
        parts.push(item.tex);
      }
      return join(parts).trim();
    }
    function product(stops) {
      const parts = [];
      while (i<list.length && !stops.includes(peek()) && !ends.has(peek()) &&
             !breaks.has(peek()) && !slash.has(peek()) && !/^\s$/u.test(peek())) {
        parts.push(power());
      }
      if (!parts.length) error("缺少分母、根式内容或运算对象");
      return parts.length===1 ? parts[0] : node(join(parts.map(p=>p.tex)));
    }
    function power() {
      let item = primary(), count = 0;
      const seen = new Set();
      while (lower.has(peek()) || higher.has(peek()) || marks.has(peek())) {
        if (++count>32) error("同一项的上下标或重音符号过多");
        const c = read();
        if (marks.has(c)) { item = node("\\"+marks.get(c)+group(item.arg)); continue; }
        const key = lower.has(c)?"_":"^";
        skip();
        const sign = signs.has(peek()) ? token(read()) : "";
        skip();
        const script = join([sign,primary().arg]);
        if (!script) error("上下标内容不能为空");
        if ((c==="┬" || c==="┴") && !/^\\(?:lim(?:inf|sup)?|min|max|sup|inf|sum|prod|i+nt|underbrace|overbrace)\b/.test(item.tex))
          item = node((c==="┬"?"\\underset":"\\overset")+group(script)+group(item.tex));
        else {
          if (seen.has(key)) { item=node(group(item.tex)); seen.clear(); }
          item = node(item.tex + key + group(script)); seen.add(key);
        }
      }
      return item;
    }
    function primary() {
      guard();
      const c = read();
      if (!c || ends.has(c) || slash.has(c) || lower.has(c) || higher.has(c) || marks.has(c) || breaks.has(c))
        error("上下标、根号或运算符后需要数字、字母或带括号的表达式");
      let item;
      if (c[0]==='"') item=node(plain(c.slice(1)));
      else if (pairs.has(c)) {
        const end = pairs.get(c), body = series([end]);
        expect(end);
        const tex = c==="〖" ? group(body) : fence(c,body,end);
        item = node(tex, c==="(" || c==="〖" ? body : tex);
      } else if (c==="├") {
        const left = openers.has(peek()) ? read() : "";
        const body = series(["┤"]); expect("┤");
        const right = closers.has(peek()) ? read() : "";
        item=node(fence(left,body,right));
      } else if (matrices.has(c)) {
        skip(); expect("(");
        const rows=[];
        let count=0;
        do {
          if (rows.length) expect("@");
          const cells=[];
          do {
            if (cells.length) expect("&");
            if (++count > 2500) error("矩阵过大，请先拆分");
            cells.push(series(["&","@",")"]));
          } while (peek()==="&");
          rows.push(cells.join(" & "));
        } while (peek()==="@");
        expect(")");
        const env = matrices.get(c);
        item=node("\\begin"+group(env)+rows.join(" \\\\ ")+"\\end"+group(env));
      } else if (c==="√" || c==="∛" || c==="∜") {
        skip();
        let degree = c==="∛"?"3":c==="∜"?"4":"", radicand;
        if (peek()==="(") {
          read(); radicand=series(["&",")"]);
          if (peek()==="&") { i++; degree=radicand; radicand=series([")"]); }
          expect(")");
        } else radicand=primary().arg;
        if (!radicand) error("根号中缺少表达式");
        item=node("\\sqrt" + (degree?"["+degree+"]":"") + group(radicand));
      } else if (prefixes.has(c)) {
        skip(); item=node("\\" + prefixes.get(c) + group(primary().arg));
      } else if (c[0]==="\\") {
        if (allowed.has(c.slice(1))) item=node(c);
        else if (c.length===2 && !/[A-Za-z]/.test(c[1])) item=node(c[1]==="/" ? "/" : token(c[1]));
        else error("Word 线性输入暂不支持 "+c.slice(0,30)+"，可尝试切换为 LaTeX 输入");
      } else item=node(token(c));
      depth--;
      return item;
    }
    const result=series();
    if (!result) error("没有可转换的公式");
    return result;
  }
  window.LinearInput = Object.freeze({toTex});
}());
