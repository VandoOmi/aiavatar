const { createClient } = require("@libsql/client");

async function check(path) {
  const c = createClient({ url: path });
  const r = await c.execute("SELECT name FROM sqlite_master WHERE type='table'");
  console.log(path, "->", r.rows.map(r => r.name));
}

check("file:prisma/dev.db").then(() => check("file:dev.db")).catch(e => console.error(e));
