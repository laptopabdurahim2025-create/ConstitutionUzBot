import { DatabaseSync } from 'node:sqlite';

export class EndpointError extends Error {
  constructor(description, parameters = {}) {
    super(description);
    this.name = 'EndpointError';
    this.description = description;
    this.parameters = parameters;
  }
}

export class BotApiError extends Error {
  constructor(code, description, method = '', parameters = {}) {
    super(description);
    this.name = 'BotApiError';
    this.code = code;
    this.description = description;
    this.method = method;
    this.parameters = parameters;
  }
}

export class InputFile {
  constructor(bytes, filename, opts = {}) {
    this.bytes = bytes;
    this.filename = filename;
    this.type = opts.type;
  }
}

export const mockApiCalls = [];
export function resetMockApiCalls() {
  mockApiCalls.length = 0;
}

export const api = new Proxy(
  {},
  {
    get(_target, method) {
      return async (params = {}) => {
        mockApiCalls.push({ method: String(method), params });
        return { message_id: mockApiCalls.length, ok: true };
      };
    },
  },
);

export const fetch = globalThis.fetch;

// ---------------- SQLite Schema & Query Builder Shim ----------------
let sqlite = new DatabaseSync(':memory:');
const registeredTables = [];

function colDef(sqlType, colName, opts = {}) {
  const col = {
    _isCol: true,
    sqlType,
    name: colName,
    mode: opts.mode || null,
    isPk: false,
    autoInc: false,
    isNotNull: false,
    isUnique: false,
    hasDefault: false,
    defaultVal: undefined,
    tableName: '',
    propName: '',
    primaryKey(pkOpts = {}) {
      this.isPk = true;
      this.autoInc = Boolean(pkOpts.autoIncrement);
      return this;
    },
    notNull() {
      this.isNotNull = true;
      return this;
    },
    unique() {
      this.isUnique = true;
      return this;
    },
    default(val) {
      this.hasDefault = true;
      this.defaultVal = val;
      return this;
    },
    deprecated() {
      return this;
    },
  };
  return col;
}

export const text = (name, opts) => colDef('TEXT', name, opts);
export const integer = (name, opts) => colDef('INTEGER', name, opts);
export const real = (name, opts) => colDef('REAL', name, opts);
export const float = real;
export const numeric = (name, opts) => colDef('NUMERIC', name, opts);
export const blob = (name, opts) => colDef('BLOB', name, opts);
export const boolean = (name) => colDef('INTEGER', name, { mode: 'boolean' });
export const json = (name) => colDef('TEXT', name, { mode: 'json' });

export const sql = (strings, ...values) => ({
  _isSql: true,
  strings,
  values,
});
sql.raw = (rawStr) => ({ _isSql: true, strings: [rawStr], values: [], raw: true });

const idxBuilder = (unique) => (name) => ({
  _isIndex: true,
  name,
  unique,
  cols: [],
  on(...cols) {
    this.cols = cols;
    return this;
  },
  where() {
    return this;
  },
});
export const index = idxBuilder(false);
export const uniqueIndex = idxBuilder(true);
export const unique = idxBuilder(true);
export const check = () => ({ _isCheck: true });

export function table(tableName, columns, extras) {
  const tbl = {
    _isTable: true,
    _name: tableName,
    _columns: columns,
    _propToCol: {},
    _colToProp: {},
    _extras: [],
  };
  for (const [prop, col] of Object.entries(columns)) {
    if (!col.name) col.name = prop;
    col.tableName = tableName;
    col.propName = prop;
    tbl._propToCol[prop] = col;
    tbl._colToProp[col.name] = prop;
    tbl[prop] = col;
  }
  if (typeof extras === 'function') {
    const ex = extras(tbl);
    if (ex && typeof ex === 'object') {
      tbl._extras = Object.values(ex);
    }
  }
  registeredTables.push(tbl);
  return tbl;
}

function encodeVal(col, val) {
  if (val === undefined) return undefined;
  if (val === null) return null;
  if (col?.mode === 'boolean') return val ? 1 : 0;
  if (col?.mode === 'json') return JSON.stringify(val);
  if (col?.mode === 'timestamp') return val instanceof Date ? Math.floor(val.getTime() / 1000) : Number(val);
  if (col?.mode === 'timestamp_ms') return val instanceof Date ? val.getTime() : Number(val);
  return val;
}

function decodeRow(tbl, row) {
  if (!row || !tbl) return row;
  const out = {};
  for (const [colName, rawVal] of Object.entries(row)) {
    const prop = tbl._colToProp[colName] || colName;
    const col = tbl._propToCol[prop];
    if (rawVal === null || rawVal === undefined) {
      out[prop] = rawVal;
    } else if (col?.mode === 'boolean') {
      out[prop] = Boolean(rawVal);
    } else if (col?.mode === 'json') {
      try {
        out[prop] = typeof rawVal === 'string' ? JSON.parse(rawVal) : rawVal;
      } catch {
        out[prop] = rawVal;
      }
    } else if (col?.mode === 'timestamp') {
      out[prop] = new Date(Number(rawVal) * 1000);
    } else if (col?.mode === 'timestamp_ms') {
      out[prop] = new Date(Number(rawVal));
    } else {
      out[prop] = rawVal;
    }
  }
  return out;
}

function compileSqlFragment(frag, params) {
  if (frag === undefined || frag === null) return 'NULL';
  if (frag._isCol) return `"${frag.name}"`;
  if (frag._isSql) {
    let out = '';
    for (let i = 0; i < frag.strings.length; i++) {
      out += frag.strings[i];
      if (i < frag.values.length) {
        out += compileSqlFragment(frag.values[i], params);
      }
    }
    return out;
  }
  if (frag._isExpr) {
    return frag.compile(params);
  }
  params.push(frag instanceof Date ? Math.floor(frag.getTime() / 1000) : typeof frag === 'boolean' ? (frag ? 1 : 0) : frag);
  return '?';
}

const makeExpr = (compile) => ({ _isExpr: true, compile });

export const eq = (col, val) =>
  makeExpr((params) => {
    params.push(encodeVal(col, val));
    return `"${col.name}" = ?`;
  });
export const ne = (col, val) =>
  makeExpr((params) => {
    params.push(encodeVal(col, val));
    return `"${col.name}" != ?`;
  });
export const gt = (col, val) =>
  makeExpr((params) => {
    params.push(encodeVal(col, val));
    return `"${col.name}" > ?`;
  });
export const gte = (col, val) =>
  makeExpr((params) => {
    params.push(encodeVal(col, val));
    return `"${col.name}" >= ?`;
  });
export const lt = (col, val) =>
  makeExpr((params) => {
    params.push(encodeVal(col, val));
    return `"${col.name}" < ?`;
  });
export const lte = (col, val) =>
  makeExpr((params) => {
    params.push(encodeVal(col, val));
    return `"${col.name}" <= ?`;
  });
export const like = (col, val) =>
  makeExpr((params) => {
    params.push(val);
    return `"${col.name}" LIKE ?`;
  });
export const isNull = (col) => makeExpr(() => `"${col.name}" IS NULL`);
export const isNotNull = (col) => makeExpr(() => `"${col.name}" IS NOT NULL`);
export const inArray = (col, arr) =>
  makeExpr((params) => {
    if (!arr || arr.length === 0) return '0 = 1';
    const qs = arr.map((v) => {
      params.push(encodeVal(col, v));
      return '?';
    });
    return `"${col.name}" IN (${qs.join(', ')})`;
  });
export const and = (...exprs) =>
  makeExpr((params) => {
    const valid = exprs.filter(Boolean);
    if (valid.length === 0) return '1 = 1';
    return `(${valid.map((e) => compileSqlFragment(e, params)).join(' AND ')})`;
  });
export const or = (...exprs) =>
  makeExpr((params) => {
    const valid = exprs.filter(Boolean);
    if (valid.length === 0) return '0 = 1';
    return `(${valid.map((e) => compileSqlFragment(e, params)).join(' OR ')})`;
  });
export const asc = (col) => ({ _isOrder: true, sql: `"${col.name}" ASC` });
export const desc = (col) => ({ _isOrder: true, sql: `"${col.name}" DESC` });

export function initTestDatabase(schemaTables) {
  sqlite = new DatabaseSync(':memory:');
  const tablesList = schemaTables ? Object.values(schemaTables).filter((x) => x?._isTable) : registeredTables;

  for (const tbl of tablesList) {
    const colLines = [];
    for (const col of Object.values(tbl._columns)) {
      let line = `"${col.name}" ${col.sqlType}`;
      if (col.isPk) {
        line += ' PRIMARY KEY';
        if (col.autoInc) line += ' AUTOINCREMENT';
      }
      if (col.isNotNull && !col.isPk) line += ' NOT NULL';
      if (col.isUnique) line += ' UNIQUE';
      if (col.hasDefault) {
        if (col.defaultVal?._isSql) {
          line += ` DEFAULT ${col.defaultVal.strings.join('')}`;
        } else {
          const v = encodeVal(col, col.defaultVal);
          line += ` DEFAULT ${typeof v === 'string' ? `'${v.replace(/'/g, "''")}'` : v}`;
        }
      }
      colLines.push(line);
    }
    sqlite.exec(`CREATE TABLE IF NOT EXISTS "${tbl._name}" (${colLines.join(', ')});`);

    for (const ex of tbl._extras) {
      if (ex?._isIndex) {
        const colsSql = ex.cols.map((c) => `"${c.name}"`).join(', ');
        sqlite.exec(
          `CREATE ${ex.unique ? 'UNIQUE ' : ''}INDEX IF NOT EXISTS "${ex.name}" ON "${tbl._name}" (${colsSql});`,
        );
      }
    }
  }
}

export const db = {
  select(projection = null) {
    const state = { projection, tbl: null, wheres: [], orders: [], lim: null, off: null };
    const builder = {
      from(tbl) {
        state.tbl = tbl;
        return builder;
      },
      where(...conds) {
        state.wheres.push(...conds.filter(Boolean));
        return builder;
      },
      orderBy(...ords) {
        state.orders.push(...ords.filter(Boolean));
        return builder;
      },
      limit(n) {
        state.lim = n;
        return builder;
      },
      offset(n) {
        state.off = n;
        return builder;
      },
      _build() {
        const params = [];
        let projSql = '*';
        if (state.projection) {
          projSql = Object.entries(state.projection)
            .map(([alias, col]) => `"${col.name}" AS "${alias}"`)
            .join(', ');
        }
        let q = `SELECT ${projSql} FROM "${state.tbl._name}"`;
        if (state.wheres.length) {
          q += ` WHERE ${state.wheres.map((w) => compileSqlFragment(w, params)).join(' AND ')}`;
        }
        if (state.orders.length) {
          q += ` ORDER BY ${state.orders.map((o) => (o._isOrder ? o.sql : compileSqlFragment(o, params))).join(', ')}`;
        }
        if (state.lim !== null) q += ` LIMIT ${Number(state.lim)}`;
        if (state.off !== null) q += ` OFFSET ${Number(state.off)}`;
        return { q, params };
      },
      async all() {
        const { q, params } = builder._build();
        const rows = sqlite.prepare(q).all(...params);
        if (state.projection) return rows;
        return rows.map((r) => decodeRow(state.tbl, r));
      },
      async get() {
        const { q, params } = builder._build();
        const row = sqlite.prepare(q).get(...params);
        if (!row) return null;
        if (state.projection) return row;
        return decodeRow(state.tbl, row);
      },
      then(resolve, reject) {
        return builder.all().then(resolve, reject);
      },
    };
    return builder;
  },

  async $count(tbl, whereExpr = null) {
    const params = [];
    let q = `SELECT COUNT(*) AS cnt FROM "${tbl._name}"`;
    if (whereExpr) q += ` WHERE ${compileSqlFragment(whereExpr, params)}`;
    const row = sqlite.prepare(q).get(...params);
    return Number(row?.cnt ?? 0);
  },

  insert(tbl) {
    const state = { rows: [], conflict: null, returningCols: null };
    const builder = {
      values(vals) {
        state.rows = Array.isArray(vals) ? vals : [vals];
        return builder;
      },
      onConflictDoNothing() {
        state.conflict = { mode: 'nothing' };
        return builder;
      },
      onConflictDoUpdate(cfg) {
        state.conflict = { mode: 'update', ...cfg };
        return builder;
      },
      returning(cols = true) {
        state.returningCols = cols;
        return builder;
      },
      async run() {
        const returned = [];
        let rowsAffected = 0;
        let lastInsertRowid = 0;

        for (const rowObj of state.rows) {
          const cols = [];
          const placeholders = [];
          const params = [];
          for (const [prop, val] of Object.entries(rowObj)) {
            const col = tbl._propToCol[prop];
            if (!col || val === undefined) continue;
            cols.push(`"${col.name}"`);
            placeholders.push('?');
            params.push(encodeVal(col, val));
          }

          let sqlStr = `INSERT INTO "${tbl._name}" (${cols.join(', ')}) VALUES (${placeholders.join(', ')})`;
          if (state.conflict?.mode === 'nothing') {
            sqlStr += ' ON CONFLICT DO NOTHING';
          } else if (state.conflict?.mode === 'update') {
            const targetCols = Array.isArray(state.conflict.target)
              ? state.conflict.target
              : [state.conflict.target];
            const targetNames = targetCols.map((c) => `"${c.name}"`).join(', ');
            const setParts = Object.entries(state.conflict.set).map(([p, v]) => {
              const col = tbl._propToCol[p];
              if (v?._isSql) {
                return `"${col.name}" = ${compileSqlFragment(v, params)}`;
              }
              params.push(encodeVal(col, v));
              return `"${col.name}" = ?`;
            });
            sqlStr += ` ON CONFLICT (${targetNames}) DO UPDATE SET ${setParts.join(', ')}`;
          }

          if (state.returningCols) {
            sqlStr += ' RETURNING *';
            const row = sqlite.prepare(sqlStr).get(...params);
            if (row) returned.push(decodeRow(tbl, row));
          } else {
            const res = sqlite.prepare(sqlStr).run(...params);
            rowsAffected += Number(res.changes || 0);
            lastInsertRowid = Number(res.lastInsertRowid || 0);
          }
        }

        if (state.returningCols) return returned;
        return { rowsAffected, lastInsertRowid, rows: [] };
      },
      then(resolve, reject) {
        return builder.run().then(resolve, reject);
      },
    };
    return builder;
  },

  update(tbl) {
    const state = { setObj: {}, wheres: [], returningCols: null };
    const builder = {
      set(obj) {
        state.setObj = obj;
        return builder;
      },
      where(...conds) {
        state.wheres.push(...conds.filter(Boolean));
        return builder;
      },
      returning(cols = true) {
        state.returningCols = cols;
        return builder;
      },
      async run() {
        const params = [];
        const sets = [];
        for (const [prop, val] of Object.entries(state.setObj)) {
          const col = tbl._propToCol[prop];
          if (!col || val === undefined) continue;
          if (val?._isSql) {
            sets.push(`"${col.name}" = ${compileSqlFragment(val, params)}`);
          } else {
            params.push(encodeVal(col, val));
            sets.push(`"${col.name}" = ?`);
          }
        }
        let sqlStr = `UPDATE "${tbl._name}" SET ${sets.join(', ')}`;
        if (state.wheres.length) {
          sqlStr += ` WHERE ${state.wheres.map((w) => compileSqlFragment(w, params)).join(' AND ')}`;
        }
        if (state.returningCols) {
          sqlStr += ' RETURNING *';
          const rows = sqlite.prepare(sqlStr).all(...params);
          return rows.map((r) => decodeRow(tbl, r));
        }
        const res = sqlite.prepare(sqlStr).run(...params);
        return { rowsAffected: Number(res.changes || 0), lastInsertRowid: 0, rows: [] };
      },
      then(resolve, reject) {
        return builder.run().then(resolve, reject);
      },
    };
    return builder;
  },

  delete(tbl) {
    const state = { wheres: [] };
    const builder = {
      where(...conds) {
        state.wheres.push(...conds.filter(Boolean));
        return builder;
      },
      async run() {
        const params = [];
        let sqlStr = `DELETE FROM "${tbl._name}"`;
        if (state.wheres.length) {
          sqlStr += ` WHERE ${state.wheres.map((w) => compileSqlFragment(w, params)).join(' AND ')}`;
        }
        const res = sqlite.prepare(sqlStr).run(...params);
        return { rowsAffected: Number(res.changes || 0), lastInsertRowid: 0, rows: [] };
      },
      then(resolve, reject) {
        return builder.run().then(resolve, reject);
      },
    };
    return builder;
  },

  async all(sqlFrag) {
    const params = [];
    const q = typeof sqlFrag === 'string' ? sqlFrag : compileSqlFragment(sqlFrag, params);
    return sqlite.prepare(q).all(...params);
  },

  async get(sqlFrag) {
    const params = [];
    const q = typeof sqlFrag === 'string' ? sqlFrag : compileSqlFragment(sqlFrag, params);
    return sqlite.prepare(q).get(...params) ?? null;
  },

  async run(sqlFrag) {
    const params = [];
    const q = typeof sqlFrag === 'string' ? sqlFrag : compileSqlFragment(sqlFrag, params);
    const res = sqlite.prepare(q).run(...params);
    return { rowsAffected: Number(res.changes || 0), lastInsertRowid: Number(res.lastInsertRowid || 0), rows: [] };
  },
};
