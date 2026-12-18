// Convert the *edited* array source to both HTML table and plain clipboard formats.
(() => {
  'use strict';

  // Drop presentation commands without discarding their arguments or the
  // grouping in expressions like \frac{a}{b}, N_{G1} and x^{n+1}.
  function readable(source) {
    const stack = [];
    let text = '';
    const tokens = /\\(?:text|textrm|textbf|textit|textsf|texttt|mbox|mathrm|mathbf|mathit|mathsf|mathtt|mathnormal|boldsymbol|bm)\s*\{|\\(?:[a-zA-Z]+|[\s\S])|[{}~]|[^\\{}~]+/g;
    for (const [t] of source.matchAll(tokens)) {
      if (t.endsWith('{') && t !== '\\{') {
        stack.push(t === '{');
        if (t === '{') text += t;
      } else if (t === '}') {
        if (stack.pop()) text += t;
      } else if (/^\\[&%$#_{}]$/.test(t)) text += t[1];
      else if (/^(?:~|\\(?:quad|qquad|enspace|thinspace|[,;: ]))$/.test(t)) text += ' ';
      else if (t !== '\\!') text += t;
    }
    return text.replace(/[\s\u0000-\u001f]+/g,' ').trim()
      .replace(/([_^])\s*\{([A-Za-z0-9 ]+)\}/g, (_, marker, body) => {
        const id = body.replace(/ /g, '');
        return marker + (id.length === 1 ? id : '{' + id + '}');
      });
  }

  function parse(source, columns) {
    const rows = [], environments = [];
    let row = [], cell = '', depth = 0;
    const finish = () => {
      row.push(cell.trim());
      while (row.length < columns) row.push('');
      rows.push(row);
      row = [];
      cell = '';
    };
    // Consume escaped characters atomically. Row and column separators
    // inside braces or nested matrices belong to the current cell.
    const tokens = /\\(begin|end)\s*\{([a-zA-Z*]+)\}|\\\\\*?(?:\s*\[[^\]]{0,32}\])?|\\(?:[a-zA-Z]+|[\s\S])|%[^\r\n]*|[{}&]|[^\\%{}&]+|\\/g;
    for (const [t, op, env] of source.matchAll(tokens)) {
      if (t[0] === '%') continue;
      if (op === 'begin') environments.push(env);
      if (op === 'end' && environments.pop() !== env) return null;
      if (t === '{') depth++;
      if (t === '}' && --depth < 0) return null;
      if (!depth && !environments.length) {
        if (t === '&') {
          if (row.length + 1 >= columns) return null;
          row.push(cell.trim());
          cell = '';
          continue;
        }
        if (t.startsWith('\\\\') || t === '\\cr' || t === '\\tabularnewline') {
          finish();
          continue;
        }
        if (t === '\\hline' || t === '\\hdashline') continue;
      }
      cell += t;
    }
    if (depth || environments.length) return null;
    if (row.length || cell.trim()) finish();
    return rows.length ? rows : null;
  }

  const entities = {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'};
  const escape = s => s.replace(/[&<>"']/g, c => entities[c]);
  function read(tex) {
    if (typeof tex !== 'string' || tex.length > 14000) return null;
    const match = tex.trim().match(/^\\begin\s*\{array\}\s*(?:\[[tbc]\]\s*)?\{([clr|:\s]+)\}([\s\S]*)\\end\s*\{array\}$/);
    if (!match) return null;
    const align = match[1].replace(/[^clr]/g, '');
    if (align.length < 2 || align.length > 64) return null;
    const raw = parse(match[2], align.length);
    if (!raw) return null;
    const output = format(raw.map(row => row.map(readable)));
    return output && {...output, raw, align};
  }

  function format(values) {
    if (!Array.isArray(values) || !Array.isArray(values[0]) || !values[0].length) return null;
    const columns = values[0].length;
    if (columns * values.length > 16384 ||
        values.some(row => !Array.isArray(row) || row.length !== columns)) return null;
    const cells = values.map(row => row.map(s => String(s ?? '').replace(/[\t\r\n]+/g,' ')));
    const tsv = cells.map(row => row.join('\t')).join('\r\n');
    const style = 'border:1px solid #c3d1d6;padding:5px 10px;mso-number-format:"\\@";';
    const html = '<table style="border-collapse:collapse"><tbody>' +
      cells.map(row => '<tr>' + row.map(s => "<td style='" + style + "'>" +
        escape(s) + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
    return {cells, tsv, html};
  }

  window.TableExport = {read, format};
})();
