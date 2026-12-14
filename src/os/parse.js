// Splits a command line into pipelines: words (with 'single' and "double"
// quotes, backslash escapes, ~ and $HOME-style variables), `|` pipes, `>` and
// `>>` redirection, and `;` or `&&` between commands.

// Returns { pipelines: [{ cmds: [[word…]…], out: { file, append } | null }], error }.
// A word is { v, glob } where glob marks an unquoted * or ?.
export function parse(line, env = {}) {
  const pipelines = [];
  let cmds = [[]], out = null, pendingOut = null;
  let word = null, glob = false;
  let i = 0;

  const endWord = () => {
    if (word === null) return;
    const w = { v: word, glob };
    if (pendingOut) { out = { file: w.v, append: pendingOut === '>>' }; pendingOut = null; }
    else cmds[cmds.length - 1].push(w);
    word = null; glob = false;
  };
  const endPipeline = () => {
    endWord();
    if (pendingOut) return 'syntax error near `' + pendingOut + "'";
    const used = cmds.filter(c => c.length);
    if (used.length !== cmds.length && (used.length || out)) return "syntax error near `|'";
    if (used.length) pipelines.push({ cmds: used, out });
    cmds = [[]]; out = null;
    return null;
  };
  const variable = () => {
    const m = /^\$([A-Za-z_]+|\?)/.exec(line.slice(i));
    if (!m) return false;
    word = (word ?? '') + (env[m[1].toUpperCase()] ?? '');
    i += m[0].length;
    return true;
  };

  while (i < line.length) {
    const c = line[i];
    if (c === ' ' || c === '\t') { endWord(); i++; continue; }
    if (c === '|' && line[i + 1] !== '|') {
      endWord();
      if (pendingOut) return { pipelines, error: "syntax error near `|'" };
      cmds.push([]); i++; continue;
    }
    if (c === ';' || (c === '&' && line[i + 1] === '&') || (c === '|' && line[i + 1] === '|')) {
      const e = endPipeline();
      if (e) return { pipelines, error: e };
      i += c === ';' ? 1 : 2; continue;
    }
    if (c === '>') {
      endWord();
      if (pendingOut) return { pipelines, error: "syntax error near `>'" };
      pendingOut = line[i + 1] === '>' ? '>>' : '>';
      i += pendingOut.length; continue;
    }
    if (c === "'") {
      const j = line.indexOf("'", i + 1);
      if (j < 0) return { pipelines, error: 'unmatched quote' };
      word = (word ?? '') + line.slice(i + 1, j);
      i = j + 1; continue;
    }
    if (c === '"') {
      word = word ?? '';
      i++;
      while (i < line.length && line[i] !== '"') {
        if (line[i] === '\\' && (line[i + 1] === '"' || line[i + 1] === '\\')) { word += line[i + 1]; i += 2; }
        else if (line[i] === '$' && variable()) continue;
        else word += line[i++];
      }
      if (i >= line.length) return { pipelines, error: 'unmatched quote' };
      i++; continue;
    }
    if (c === '\\' && i + 1 < line.length) { word = (word ?? '') + line[i + 1]; i += 2; continue; }
    if (c === '$' && variable()) continue;
    if (c === '~' && word === null && (i + 1 === line.length || /[\s/|;>]/.test(line[i + 1]))) {
      word = env.HOME ?? '~'; i++; continue;
    }
    if (c === '*' || c === '?') glob = true;
    word = (word ?? '') + c;
    i++;
  }
  const e = endPipeline();
  return e ? { pipelines, error: e } : { pipelines, error: null };
}
