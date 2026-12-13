/* Presentation MathML and Office Math XML → LaTeX. No HTML insertion,
   external entity loading, or evaluation of embedded annotations. */
(function () {
  "use strict";
  const fail = msg => { throw new Error(msg); };
  const elements = node => node ? Array.from(node.childNodes || []).filter(n => n.nodeType === 1) : [];
  const name = node => (node && node.localName) || "";
  const text = node => (node && node.textContent || "").trim();
  const attr = (node, key, fallback = "") => {
    if (node) for (const a of Array.from(node.attributes || [])) {
      if (a.localName === key) return a.value;
    }
    return fallback;
  };
  const child = (node, tag) => elements(node).find(n => name(n) === tag);
  const sub = (node, tag) => omml(child(node, tag));
  const group = v => "{" + v + "}";
  const command = (cmd, ...args) => "\\" + cmd + args.map(group).join("");
  const join = parts => {
    let s = "", word = false;
    for (const token of parts) {
      if (!token) continue;
      if (word && /^[a-zA-Z]/.test(token)) s += " ";
      s += token;
      word = /\\[a-zA-Z]+$/.test(token);
    }
    return s;
  };
  const rowEnv = (type, rows) => "\\begin{" + type + "}" + rows.join(" \\\\ ") + "\\end{" + type + "}";
  const symbols = new Map();
  const entities = new Map(Object.entries({
    nbsp:"\u00a0", ThinSpace:"\u2009", NegativeThinSpace:"\u200b", VeryThinSpace:"\u200a", InvisibleTimes:"\u2062",
    it:"\u2062", af:"\u2061", ApplyFunction:"\u2061", InvisibleComma:"\u2063", minus:"−", plus:"+", equals:"=",
    divide:"÷", sdot:"⋅", infin:"∞", int:"∫", ne:"≠", le:"≤", ge:"≥", rarr:"→", larr:"←", harr:"↔",
    part:"∂", pi:"π", isin:"∈", UnderBrace:"⏟", OverBrace:"⏞", phiv:"φ", epsiv:"ϵ", epsi:"ε", thetav:"ϑ",
    lang:"⟨", rang:"⟩", vert:"|", Vert:"‖", Prime:"″", hellip:"…", middot:"·", radic:"√", plusmn:"±",
    lowbar:"_", lbrace:"{",rbrace:"}", lpar:"(",rpar:")", comma:",",colon:":",DifferentialD:"ⅆ",ExponentialE:"ⅇ"
  }));
  const register = (glyphs, names) => {
    const chars = Array.from(glyphs), words = names.split(" ");
    if (chars.length !== words.length) fail("公式符号表不完整");
    chars.forEach((c, i) => {
      symbols.set(c, "\\" + words[i]);
      if (!entities.has(words[i])) entities.set(words[i], c);
    });
  };
  register("αβγδϵζηθικλμνξπρστυϕχψω", "alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi pi rho sigma tau upsilon phi chi psi omega");
  register("εϑϖϱςφϰΓΔΘΛΞΠΣΥΦΨΩ", "varepsilon vartheta varpi varrho varsigma varphi varkappa Gamma Delta Theta Lambda Xi Pi Sigma Upsilon Phi Psi Omega");
  register("±∓×÷⋅∗∘∙⊗⊕⊖⊙⊘⊞⊟⋆⋄∧∨∩∪⊎⊓⊔∖", "pm mp times div cdot ast circ bullet otimes oplus ominus odot oslash boxplus boxminus star diamond wedge vee cap cup uplus sqcap sqcup setminus");
  register("≤≥≪≫≠≈≡≅≃∼∝≐≺≻≼≽⊂⊃⊆⊇⊊⊋∈∉∋∣∤∥⊥⊢⊣⊨", "leq geq ll gg neq approx equiv cong simeq sim propto doteq prec succ preceq succeq subset supset subseteq supseteq subsetneq supsetneq in notin ni mid nmid parallel perp vdash dashv models");
  register("←→↔⇐⇒⇔↑↓↕⇑⇓⇕↦↗↘↙↖⟶⟵⟷⟹⟸⟺", "leftarrow to leftrightarrow Leftarrow Rightarrow Leftrightarrow uparrow downarrow updownarrow Uparrow Downarrow Updownarrow mapsto nearrow searrow swarrow nwarrow longrightarrow longleftarrow longleftrightarrow Longrightarrow Longleftarrow Longleftrightarrow");
  register("∫∬∭∮∑∏∐⋃⋂⋁⋀⨁⨂⨀", "int iint iiint oint sum prod coprod bigcup bigcap bigvee bigwedge bigoplus bigotimes bigodot");
  register("∞∂∇∀∃∄¬∅∠△□∴∵ℏℓℜℑ℘ℵ⊤…⋯⋮⋱⌈⌉⌊⌋⟨⟩‖", "infty partial nabla forall exists nexists neg emptyset angle triangle square therefore because hbar ell Re Im wp aleph top ldots cdots vdots ddots lceil rceil lfloor rfloor langle rangle Vert");
  entities.set("epsilon","ε");
  entities.set("phi","φ");
  const direct = new Map(Object.entries({
    "−":"-", "–":"-", "⁄":"/", "∕":"/", "∶":":", "≔":":=", "：":":", "·":"\\cdot", "•":"\\bullet", "∼":"\\sim",
    "°":"{}^{\\circ}", "′":"'", "″":"''", "‴":"'''", "≤":"\\leq", "≥":"\\geq", "∝":"\\propto", "〈":"\\langle","〉":"\\rangle",
    "√":"\\surd", "ⅆ":"\\mathrm{d}", "ⅇ":"\\mathrm{e}", "ⅈ":"\\mathrm{i}",
    "ℝ":"\\mathbb{R}", "ℂ":"\\mathbb{C}", "ℕ":"\\mathbb{N}", "ℤ":"\\mathbb{Z}", "ℚ":"\\mathbb{Q}", "ℙ":"\\mathbb{P}", "ℍ":"\\mathbb{H}",
    "ο":"o","Α":"A","Β":"B","Ε":"E","Ζ":"Z","Η":"H","Ι":"I","Κ":"K","Μ":"M","Ν":"N","Ο":"O","Ρ":"P","Τ":"T","Χ":"X",
    "\u00a0":"~","\u2002":"\\;","\u2003":"\\quad","\u2005":"\\:","\u2009":"\\,","\u200a":"\\,",
    "\u200b":"","\u2060":"","\u2061":"","\u2062":"","\u2063":"","\u2064":"+","\ufeff":"",
    "\\":"\\backslash", "{":"\\{", "}":"\\}", "^":"\\wedge", "_":"\\_", "~":"\\sim",
    "&":"\\&", "%":"\\%", "$":"\\$", "#":"\\#"
  }));
  const functions = new Set(("sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh coth exp ln log lg lim min max sup inf det dim gcd hom ker arg deg Pr liminf limsup").split(" "));
  const supers = Array.from("⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿⁱ");
  const subs = Array.from("₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎");
  const digit = "0123456789+-=()ni";
  function symbol(c) {
    if (direct.has(c)) return direct.get(c);
    if (symbols.has(c)) return symbols.get(c);
    const code = c.codePointAt(0);
    if (code >= 0x1d400 && code <= 0x1d7ff) {
      const s = c.normalize("NFKC");
      if (s !== c) {
        const style = code < 0x1d6a4
          ? ["mathbf","","boldsymbol","mathcal","mathcal","mathfrak","mathbb","mathfrak","mathsf","mathsf","mathsf","mathsf","mathtt"][Math.floor((code - 0x1d400)/52)]
          : code < 0x1d7ce ? "" : ["mathbf","mathbb","mathsf","mathsf","mathtt"][Math.floor((code-0x1d7ce)/10)];
        return style ? command(style,symbol(s)) : symbol(s);
      }
    }
    return c;
  }
  function tokens(raw) {
    raw = raw.replace(/[ \t\r\n]+/g," ").replace(/^ | $/g,"");
    if (functions.has(raw)) return "\\" + raw;
    const letters = Array.from(raw), output = [];
    for (let i = 0; i < letters.length; i++) {
      const c = letters[i];
      const script = supers.includes(c) ? supers : subs.includes(c) ? subs : undefined;
      if (!script) { output.push(symbol(c)); continue; }
      let content = digit[script.indexOf(c)];
      while (i+1 < letters.length && script.includes(letters[i+1])) content += digit[script.indexOf(letters[++i])];
      output.push((script===supers?"^":"_") + group(content));
    }
    return join(output);
  }
  function plain(raw) {
    return command("text", raw.replace(/[\n\t\r ]+/g," ").replace(/[\\{}%$#&_~^]/g, c => ({
      "\\":"\\textbackslash{}", "~":"\\textasciitilde{}", "^":"\\textasciicircum{}"
    })[c] || "\\" + c));
  }
  const variants = new Map(Object.entries({
    "normal":"mathrm","bold":"mathbf","italic":"mathit","bold-italic":"boldsymbol","double-struck":"mathbb",
    "fraktur":"mathfrak","bold-fraktur":"mathfrak","script":"mathcal","bold-script":"mathcal","monospace":"mathtt",
    "sans-serif":"mathsf","bold-sans-serif":"mathsf","sans-serif-italic":"mathsf","sans-serif-bold-italic":"mathsf"
  }));
  function styled(base, variant) {
    if (!base || !variants.has(variant) || (variant === "normal" && !/^[a-zA-Z]+$/.test(base))) return base;
    return command(variants.get(variant),base);
  }
  function scripts(base, lower, upper) {
    if (!lower && !upper) return base;
    // Preserve limits on operators and braces, but group compound bases.
    if (!/^(?:[a-zA-Z0-9]|\\[a-zA-Z]+)$/.test(base) && !/^\\(?:underbrace|overbrace|mathop|operatorname\*?)\{/.test(base)) base = group(base);
    return base + (lower ? "_" + group(lower) : "") + (upper ? "^" + group(upper) : "");
  }
  const upperAccents = new Map([
    ["^","hat"], ["ˆ","hat"], ["\u0302","hat"], ["~","tilde"], ["˜","tilde"], ["\u0303","tilde"],
    ["\u0305","overline"], ["\u0304","bar"], ["¯","bar"], ["‾","overline"], ["―","overline"], ["_","overline"], ["‒","overline"],
    ["→","vec"], ["\u20d7","vec"], ["←","overleftarrow"], ["↔","overleftrightarrow"], ["˙","dot"], ["⋅","dot"], [".","dot"],
    ["\u0307","dot"], ["¨","ddot"], ["..","ddot"], ["\u0308","ddot"], ["\u20db","dddot"], ["\u20dc","ddddot"], ["ˇ","check"], ["\u030c","check"],
    ["˘","breve"], ["\u0306","breve"], ["´","acute"], ["\u0301","acute"], ["\u0300","grave"], ["⏞","overbrace"], ["︷","overbrace"]
  ]);
  function decorator(base, ch, top, stretch) {
    const calc = top ? upperAccents.get(ch)
      : ch === "⏟" || ch === "︸" ? "underbrace"
      : ["_","―","¯","‾","\u0332"].includes(ch) ? "underline" : "";
    if (!calc) return "";
    const wider = stretch && ({hat:"widehat",tilde:"widetilde",vec:"overrightarrow"})[calc];
    return command(wider || calc, base);
  }
  function limit(base, lower, upper) {
    if (/^\\(?:underbrace|overbrace|sum|prod|coprod|lim(?:inf|sup)?|max|min|sup|inf|big\w+|i+nt|oint|det|Pr|operatorname\*?)(?:$|\{)/.test(base))
      return scripts(base,lower,upper);
    if (lower) base = command("underset",lower,base);
    if (upper) base = command("overset",upper,base);
    return base;
  }
  const delimiters = new Map(Object.entries({
    "":".",".":".","(":"(",")":")","[":"[","]":"]","{":"\\{","}":"\\}","|":"|","‖":"\\Vert","∥":"\\Vert",
    "⟨":"\\langle","⟩":"\\rangle","〈":"\\langle","〉":"\\rangle","<":"\\langle",">":"\\rangle",
    "⌊":"\\lfloor","⌋":"\\rfloor","⌈":"\\lceil","⌉":"\\rceil","/":"/","\\":"\\backslash"
  }));
  const environments = new Map([["()","pmatrix"],["[]","bmatrix"],["{}","Bmatrix"],["||","vmatrix"],["‖‖","Vmatrix"],["{","cases"]]);
  function fence(open, content, close) {
    const env = environments.get(open+close);
    if (env && open.length===1 && content.startsWith("\\begin{matrix}") && content.endsWith("\\end{matrix}") &&
        content.indexOf("\\end{matrix}")===content.length-12)
      return "\\begin{"+env+"}"+content.slice(14,-12)+"\\end{"+env+"}";
    if (open==="(" && close===")" && content.startsWith("\\genfrac{}{}{0pt}{}"))
      return content.replace("\\genfrac{}{}{0pt}{}","\\binom");
    return delimiters.has(open) && delimiters.has(close)
      ? join(["\\left"+delimiters.get(open), content,"\\right"+delimiters.get(close)])
      : join([tokens(open),content,tokens(close)]);
  }
  function mrow(kids) {
    const a = kids[0], b = kids[kids.length-1];
    if (kids.length===2 && name(a)==="mo" && text(a)==="{" && name(b)==="mtable") return fence("{",mathml(b),"");
    if (kids.length >= 2 && ((name(a)==="mo" && name(b)==="mo") ||
        (attr(a,"data-mjx-texclass")==="OPEN" && attr(b,"data-mjx-texclass")==="CLOSE")) &&
        delimiters.has(text(a)) && delimiters.has(text(b)) &&
        (attr(a,"data-mjx-texclass")==="OPEN" || attr(a,"fence")==="true" ||
        (["(","[","{","⟨","〈","⌊","⌈","|","‖"].includes(text(a)) && [")","]","}","⟩","〉","⌋","⌉","|","‖",""].includes(text(b)))) &&
        attr(a,"stretchy")!=="false" && attr(b,"stretchy")!=="false") {
      return fence(text(a), join(kids.slice(1,-1).map(mathml)), text(b));
    }
    return join(kids.map(mathml));
  }
  function mathml(node) {
    const k = elements(node), kind = name(node);
    const at = i => mathml(k[i]), all = () => mrow(k);
    const count = n => { if (k.length !== n) fail("MathML 中的 " + kind + " 需要 " + n + " 个子元素"); };
    switch (kind) {
      case "": case "none": case "maligngroup": case "malignmark": case "annotation": case "annotation-xml": return "";
      case "math": case "mrow": case "mtd": case "mpadded": case "merror": return all();
      case "semantics": case "maction": return at(0);
      case "mstyle": return styled(all(),attr(node,"mathvariant"));
      case "mi": case "mn": case "mo": {
        const value = tokens(node.textContent);
        return styled(value,attr(node,"mathvariant"));
      }
      case "mtext": case "ms": return plain(node.textContent);
      case "mfrac": {
        count(2);
        if (/^0(?:\.0+)?(?:pt|px|em|ex|%)?$/.test(attr(node,"linethickness")))
          return "\\genfrac{}{}{0pt}{}" + group(at(0)) + group(at(1));
        return command("frac",at(0),at(1));
      }
      case "msqrt": return command("sqrt",all());
      case "mroot": count(2); return "\\sqrt[" + at(1) + "]" + group(at(0));
      case "msup": count(2); return scripts(at(0),"",at(1));
      case "msub": count(2); return scripts(at(0),at(1),"");
      case "msubsup": count(3); return scripts(at(0),at(1),at(2));
      case "mmultiscripts": {
        const pres = [], post = [];
        let list = post;
        for (let i=1; i<k.length; i++) {
          if (name(k[i])==="mprescripts") { list=pres; continue; }
          list.push([at(i),at(++i)]);
        }
        const pairs = values => values.map(([lo,hi]) => scripts("",lo,hi)).join("");
        return pairs(pres.reverse()) + scripts(at(0), ...post.shift() || []) + pairs(post);
      }
      case "mover": case "munder": {
        count(2);
        const high = kind==="mover", base = at(0);
        const decorated = decorator(base,text(k[1]),high,attr(k[1],"stretchy")==="true");
        return decorated || (high ? limit(base,"",at(1)) : limit(base,at(1),""));
      }
      case "munderover": count(3); return limit(at(0),at(1),at(2));
      case "munderbrace": case "moverbrace": {
        const high = kind==="moverbrace";
        return scripts(command(high?"overbrace":"underbrace",at(0)),high?"":at(1),high?at(1):"");
      }
      case "mfenced": {
        const marks = Array.from(attr(node,"separators",",").replace(/\s/g,""));
        const parts = k.map((item, i)=> join([i ? tokens(marks[Math.min(i-1,marks.length-1)] || "") : "",mathml(item)]));
        return fence(attr(node,"open","("),join(parts),attr(node,"close",")"));
      }
      case "mtable": return rowEnv(/\bright\s+left\b/.test(attr(node,"columnalign")) ? "aligned" : "matrix",k.map(mathml));
      case "mtr": case "mlabeledtr": return k.slice(kind==="mlabeledtr"?1:0).map(mathml).join(" & ");
      case "mphantom": return command("phantom",all());
      case "menclose": {
        const n = attr(node,"notation");
        return command(n==="bottom"?"underline":n==="top"?"overline":n==="radical"?"sqrt":"boxed",all());
      }
      case "mspace": {
        const width = attr(node,"width"), value = parseFloat(width);
        if (!width || value===0) return "";
        if (width==="thinmathspace" || width==="0.167em") return "\\,";
        if (width==="thickmathspace" || width==="0.278em") return "\\;";
        if (width==="mediummathspace" || width==="0.222em") return "\\:";
        if (width==="negativethinmathspace" || width==="-0.167em") return "\\!";
        if (width==="1em") return "\\quad";
        if (width==="2em") return "\\qquad";
        if (/^-?(?:\d+(?:\.\d+)?|\.\d+)(?:em|ex|pt|mu|px)$/.test(width) && Math.abs(value) < 50)
          return "\\hspace{" + width + "}";
        return "\\,";
      }
      default: fail("暂不支持 MathML 元素 " + kind.slice(0,50) + "，请改用显示型 MathML 或 LaTeX");
    }
  }
  function omml(node) {
    const kind = name(node), k = elements(node);
    const prop = child(node, kind+"Pr");
    const get = (key,fallback="") => attr(child(prop,key),"val",fallback);
    const enabled = key => !!child(prop,key) && !["0","off","false"].includes(get(key));
    const one = tag => sub(node,tag);
    const base = () => one("e");
    const collect = tag => k.filter(el=>name(el)===tag).map(omml);
    switch (kind) {
      case "": case "ctrlPr": case "argPr": case "oMathParaPr": case "rPr": case "brk": case "proofErr": case "bookmarkStart": case "bookmarkEnd": return "";
      case "oMathPara": {
        const lines = collect("oMath");
        return lines.length > 1 ? rowEnv("aligned",lines) : join(lines);
      }
      case "oMath": case "e": case "num": case "den": case "sub": case "sup": case "deg": case "lim": case "fName":
      case "ins": case "smartTag": return join(k.map(omml));
      case "r": {
        const raw = k.filter(item=>name(item)==="t").map(item=>item.textContent).join("");
        if (child(prop,"nor")) return plain(raw);
        const v = tokens(raw);
        const style = get("sty"), alphabet = get("scr");
        if (alphabet==="double-struck") return command("mathbb",v);
        if (alphabet==="fraktur") return command("mathfrak",v);
        if (alphabet==="script") return command("mathcal",v);
        if (style==="b" || style==="bi") return command(style==="bi"?"boldsymbol":"mathbf",v);
        if (style==="p") return styled(v,"normal");
        return v || (raw.length > 0 && /^\s+$/.test(raw) ? "\\," : "");
      }
      case "t": return tokens(node.textContent);
      case "f": {
        const n = one("num"), d = one("den");
        return get("type")==="noBar" ? "\\genfrac{}{}{0pt}{}" + group(n) + group(d) : command("frac",n,d);
      }
      case "rad": {
        const degree = enabled("degHide")?"":one("deg");
        return "\\sqrt" + (degree?"["+degree+"]":"") + group(base());
      }
      case "sSup": return scripts(base(),"",one("sup"));
      case "sSub": return scripts(base(),one("sub"),"");
      case "sSubSup": return scripts(base(),one("sub"),one("sup"));
      case "sPre": return scripts("",one("sub"),one("sup")) + base();
      case "limLow": return limit(base(),one("lim"),"");
      case "limUpp": return limit(base(),"",one("lim"));
      case "nary": {
        const op = tokens(get("chr","∫"));
        const s = scripts(op,enabled("subHide")?"":one("sub"),enabled("supHide")?"":one("sup"));
        return join([s,base()]);
      }
      case "d": {
        const sep = tokens(get("sepChr","|")), parts = collect("e");
        return fence(get("begChr","("),join(parts.flatMap((s,i) => i ? [sep,s] : [s])),get("endChr",")"));
      }
      case "func": return join([one("fName"),base()]);
      case "m": {
        const columns = elements(child(prop,"mcs"));
        const alignments = columns.map(c=>attr(child(child(c,"mcPr"),"mcJc"),"val"));
        return rowEnv(alignments[0]==="right" && alignments[1]==="left" ? "aligned" : "matrix",collect("mr"));
      }
      case "mr": return collect("e").join(" & ");
      case "eqArr": return rowEnv("gathered",collect("e"));
      case "groupChr": {
        const ch = get("chr"), top = get("pos",ch==="⏞"?"top":"bot")==="top", v = base();
        return decorator(v,ch,top,true) || command(top?"overbrace":"underbrace",v);
      }
      case "bar": return command(get("pos")==="top"?"overline":"underline",base());
      case "acc": {
        const ch = get("chr","\u0302"), v = base();
        return decorator(v,ch,true,false) || command("overset",tokens(ch),v);
      }
      case "box": return group(base());
      case "borderBox": return command("boxed",base());
      case "phant": return command("phantom",base());
      default: fail("暂不支持 Word 公式元素 " + kind.slice(0,50) + "，请改用 MathML 或 LaTeX");
    }
  }
  function toTex(xmlString) {
    let src = String(xmlString || "").trim();
    if (src.length > 512*1024) fail("公式 XML 太长，请单独粘贴一个公式");
    src = src.replace(/^<\?xml\s+[^?]*\?>/i,"").trim();
    if (!src.startsWith("<")) fail("请粘贴以 <math> 或 <m:oMath> 开头的公式 XML");
    if (/<!\s*(?:DOCTYPE|ENTITY)\b|<\?/i.test(src)) fail("请删除 XML 中的文档类型、实体声明或处理指令");
    // Resolve only known, constant mathematical entities. Unknown entities
    // are rejected by the XML parser along with other malformed markup.
    src = src.replace(/&([A-Za-z][a-zA-Z0-9]{1,30});/g, (entity,id) =>
      entities.has(id) ? "&#"+entities.get(id).codePointAt(0)+";" : entity);
    const wrapped = '<formula xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" ' +
      'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:mml="http://www.w3.org/1998/Math/MathML">' + src + "</formula>";
    let doc;
    try { doc = new DOMParser().parseFromString(wrapped,"application/xml"); }
    catch (_) { fail("XML 解析失败，请检查标签是否配对、命名空间和特殊字符是否正确"); }
    if (doc.getElementsByTagName("parsererror").length || name(doc.documentElement)!=="formula")
      fail("XML 解析失败，请检查标签是否配对、命名空间和特殊字符是否正确");
    const roots = elements(doc.documentElement);
    if (roots.length!==1 || Array.from(doc.documentElement.childNodes).some(n=>n.nodeType===3 && text(n)))
      fail("一次请粘贴一段完整的公式 XML");
    const root = roots[0], top = name(root);
    let count = 0;
    function check(node,depth) {
      if (depth > 96 || ++count > 18000) fail("公式层级或长度超出限制，请拆分后转换");
      for (const n of elements(node)) check(n,depth+1);
    }
    check(root,0);
    let value;
    if (top==="math" || /^m(?:row|frac|sup|sub|subsup|sqrt|root|under|over|underover|table|fenced|style|multiscripts|underbrace|overbrace|i|n|o|text)$/.test(top))
      value = mathml(root);
    else if (top==="oMath" || top==="oMathPara") value = omml(root);
    else fail("未找到公式，请粘贴 <math>、<m:oMath> 或 <m:oMathPara> 元素");
    if (!value.trim()) fail("没有读到公式内容，请检查输入的 XML");
    return value.trim();
  }
  // Share the character dictionary with the linear-input parser. None of
  // these functions return user-provided control sequences unescaped.
  window.MathImport = Object.freeze({toTex, unicodeToken:tokens, textToken:plain, delimit:fence, combine:join});
}());
